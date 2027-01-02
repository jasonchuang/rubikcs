package io.github.jasonchuang.grafika

import android.util.Log
import android.util.Size
import androidx.camera.compose.CameraXViewfinder
import androidx.camera.core.Preview
import androidx.camera.core.SurfaceRequest
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.lifecycle.awaitInstance
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LocalLifecycleOwner
import java.util.Locale
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.awaitCancellation
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/** 只記住最近 [keepUs] 的影片。 */
class RecentFrames(private val keepUs: Long) {
    private val frames = ArrayDeque<EncodedFrame>()

    @Synchronized
    fun add(frame: EncodedFrame) {
        frames.addLast(frame)
        // 影片只能從完整的一格（key）開始播。下一個完整格也已經超過 7 秒，前面這一段才能丟
        while (true) {
            val nextKey = frames.withIndex().firstOrNull { (i, f) -> i > 0 && f.isKey } ?: return
            if (frame.timeUs - nextKey.value.timeUs < keepUs) return
            repeat(nextKey.index) { frames.removeFirst() }
        }
    }

    @Synchronized fun clear() = frames.clear()

    @Synchronized fun snapshot(): List<EncodedFrame> = frames.dropWhile { !it.isKey }

    @Synchronized
    fun seconds(): Float =
        if (frames.isEmpty()) 0f else (frames.last().timeUs - frames.first().timeUs) / 1_000_000f
}

private const val KEEP_SECONDS = 7

@Composable
fun RewindScreen() = WithCamera { Rewind() }

@Composable
private fun Rewind() {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val scope = rememberCoroutineScope()
    val recent = remember { RecentFrames(KEEP_SECONDS * 1_000_000L) }
    var encoder by remember { mutableStateOf<SurfaceEncoder?>(null) }
    var rotation by remember { mutableStateOf(0) }
    var request by remember { mutableStateOf<SurfaceRequest?>(null) }
    var seconds by remember { mutableFloatStateOf(0f) }
    var saving by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("對著東西拍，看到精彩的再按。") }

    LaunchedEffect(Unit) {
        val provider = ProcessCameraProvider.awaitInstance(context)
        val selector = provider.anyCamera()
        if (selector == null) {
            message = "這支手機找不到相機。"
            return@LaunchedEffect
        }
        val hd = ResolutionSelector.Builder().setResolutionStrategy(
            ResolutionStrategy(Size(1280, 720), ResolutionStrategy.FALLBACK_RULE_CLOSEST_LOWER_THEN_HIGHER)
        ).build()
        // 第一份給眼睛看
        val screen = Preview.Builder().setResolutionSelector(hd).build()
            .apply { setSurfaceProvider { request = it } }
        // 第二份直接送進編碼器，不經過 OpenGL
        val toEncoder = Preview.Builder().setResolutionSelector(hd).build()
        toEncoder.setSurfaceProvider { req ->
            recent.clear()
            val size = req.resolution
            val new = SurfaceEncoder(size.width, size.height, 6_000_000, recent::add)
            encoder = new
            req.setTransformationInfoListener(context.mainExecutor) { rotation = it.rotationDegrees }
            // 相機用完這個編碼器（例如切到背景）才會呼叫，這時才能關
            req.provideSurface(new.surface, context.mainExecutor) {
                if (encoder === new) encoder = null
                new.release()
                Log.i("Grafika", "編碼器關閉，原因 ${it.resultCode}")
            }
            Log.i("Grafika", "編碼器 ${size.width}x${size.height} 已接上相機")
        }
        try {
            provider.unbindAll()
            provider.bindToLifecycle(owner, selector, screen, toEncoder)
            awaitCancellation()
        } catch (e: IllegalArgumentException) {
            Log.e("Grafika", "相機無法啟動", e)
            message = "這支手機的相機不能同時送出兩份畫面。"
        } finally {
            provider.unbind(screen, toEncoder)
        }
    }
    LaunchedEffect(Unit) {
        while (true) {
            seconds = recent.seconds()
            delay(200)
        }
    }

    Box(
        Modifier.fillMaxWidth().aspectRatio(3f / 4f).clip(RoundedCornerShape(16.dp)).background(Color.Black)
    ) {
        request?.let { CameraXViewfinder(it, Modifier.fillMaxSize()) }
    }
    LinearProgressIndicator({ (seconds / KEEP_SECONDS).coerceAtMost(1f) }, Modifier.fillMaxWidth())
    Text(String.format(Locale.US, "記憶體裡有 %.1f 秒", seconds))
    Button(
        enabled = seconds > 1f && !saving,
        onClick = {
            val format = encoder?.format ?: return@Button
            val frames = recent.snapshot()
            if (frames.isEmpty()) return@Button
            saving = true
            scope.launch {
                val file = Movies.newFile(context, "回溯")
                val result = withContext(Dispatchers.IO) {
                    runCatching { writeMp4(file, format, frames, rotation) }
                }
                message = if (result.isSuccess) {
                    val length = (frames.last().timeUs - frames.first().timeUs) / 1_000_000f
                    String.format(Locale.US, "剛才的 %.1f 秒已存到「我的影片」。", length)
                } else {
                    Log.e("Grafika", "存檔失敗", result.exceptionOrNull())
                    file.delete()
                    "存檔失敗，請再試一次。"
                }
                saving = false
            }
        },
    ) { Text("把剛才的存下來") }
    Text(message)
}
