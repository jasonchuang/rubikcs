package io.github.jasonchuang.grafika

import android.util.Log
import android.view.Surface
import androidx.annotation.OptIn
import androidx.camera.compose.CameraXViewfinder
import androidx.camera.core.CameraEffect
import androidx.camera.core.CameraSelector
import androidx.camera.core.MirrorMode
import androidx.camera.core.Preview
import androidx.camera.core.SurfaceRequest
import androidx.camera.core.UseCaseGroup
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.lifecycle.awaitInstance
import androidx.camera.media3.effect.Media3Effect
import androidx.camera.video.FallbackStrategy
import androidx.camera.video.FileOutputOptions
import androidx.camera.video.Quality
import androidx.camera.video.QualitySelector
import androidx.camera.video.Recorder
import androidx.camera.video.Recording
import androidx.camera.video.VideoCapture
import androidx.camera.video.VideoRecordEvent
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.media3.common.util.UnstableApi
import java.io.File
import kotlinx.coroutines.awaitCancellation

@Composable
fun FilterCameraScreen() = WithCamera { FilterCamera() }

@OptIn(UnstableApi::class)
@Composable
private fun FilterCamera() {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    val filter = remember { PixelFilter() }
    var look by remember { mutableStateOf(Look.None) }
    var compare by remember { mutableStateOf(false) }
    var split by remember { mutableFloatStateOf(0.5f) }
    var front by remember { mutableStateOf(false) }
    var hasBoth by remember { mutableStateOf(false) }
    var request by remember { mutableStateOf<SurfaceRequest?>(null) }
    var video by remember { mutableStateOf<VideoCapture<Recorder>?>(null) }
    var recording by remember { mutableStateOf<Recording?>(null) }
    var message by remember { mutableStateOf("選一種濾鏡看看。") }

    filter.look = look
    filter.split = if (compare) split else 0f

    LaunchedEffect(front) {
        val provider = ProcessCameraProvider.awaitInstance(context)
        val executor = context.mainExecutor
        val hasBack = provider.hasCamera(CameraSelector.DEFAULT_BACK_CAMERA)
        val hasFront = provider.hasCamera(CameraSelector.DEFAULT_FRONT_CAMERA)
        if (!hasBack && !hasFront) {
            message = "這支手機找不到相機。"
            return@LaunchedEffect
        }
        hasBoth = hasBack && hasFront
        val useFront = (front && hasFront) || !hasBack
        val selector =
            if (useFront) CameraSelector.DEFAULT_FRONT_CAMERA else CameraSelector.DEFAULT_BACK_CAMERA
        filter.sensorRotation =
            provider.getCameraInfo(selector).getSensorRotationDegrees(Surface.ROTATION_0)
        filter.mirrored = useFront

        val preview = Preview.Builder().build().apply { setSurfaceProvider { request = it } }
        val recorder = Recorder.Builder().setQualitySelector(
            QualitySelector.from(Quality.HD, FallbackStrategy.higherQualityOrLowerThan(Quality.HD))
        ).build()
        val capture = VideoCapture.Builder(recorder)
            .setMirrorMode(MirrorMode.MIRROR_MODE_ON_FRONT_ONLY) // 錄到的和看到的方向一致
            .build()

        // 重點在這行：同一個特效同時給預覽和錄影
        val effect = Media3Effect(context, CameraEffect.PREVIEW or CameraEffect.VIDEO_CAPTURE, executor) {
            Log.e("Grafika", "濾鏡出錯", it)
            message = "濾鏡出錯了，請返回再試一次。"
        }
        effect.setEffects(listOf(filter))
        try {
            provider.unbindAll()
            provider.bindToLifecycle(
                owner,
                selector,
                UseCaseGroup.Builder().addUseCase(preview).addUseCase(capture).addEffect(effect).build(),
            )
            video = capture
            awaitCancellation()
        } catch (e: IllegalArgumentException) {
            Log.e("Grafika", "相機無法啟動", e)
            message = "這支手機的相機不支援邊看邊錄。"
        } finally {
            recording?.stop()
            video = null
            request = null
            provider.unbind(preview, capture)
            effect.close()
        }
    }

    Box(
        Modifier.fillMaxWidth().aspectRatio(3f / 4f).clip(RoundedCornerShape(16.dp)).background(Color.Black)
    ) {
        request?.let {
            CameraXViewfinder(it, Modifier.fillMaxSize(), contentScale = ContentScale.Fit)
        }
    }

    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Look.entries.forEach { FilterChip(look == it, { look = it }, { Text(it.title) }) }
    }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Switch(compare, { compare = it })
        Text("左右對照（左邊是原圖）")
    }
    if (compare) LabeledSlider("分界", split, 0.05f..0.95f) { split = it }

    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        val current = recording
        Button(
            enabled = video != null,
            onClick = {
                if (current != null) {
                    current.stop()
                } else {
                    val file = Movies.newFile(context, "濾鏡")
                    recording = video!!.output
                        .prepareRecording(context, FileOutputOptions.Builder(file).build())
                        .start(context.mainExecutor) { event ->
                            when (event) {
                                is VideoRecordEvent.Status -> message =
                                    "錄影中 ${event.recordingStats.recordedDurationNanos / 1_000_000_000} 秒"
                                is VideoRecordEvent.Finalize -> {
                                    recording = null
                                    message = finishMessage(event, file)
                                }
                            }
                        }
                }
            },
        ) { Text(if (current != null) "停止並存檔" else "開始錄影") }
        if (hasBoth) OutlinedButton({ front = !front }, enabled = current == null) { Text("換鏡頭") }
    }
    Text(message)
}

private fun finishMessage(event: VideoRecordEvent.Finalize, file: File): String {
    // 離開畫面或切到別的 App 時會中斷，但已經錄到的部分還是能用
    val usable = !event.hasError() || event.error == VideoRecordEvent.Finalize.ERROR_SOURCE_INACTIVE
    if (usable && file.length() > 0) return "已存到「我的影片」。"
    Log.e("Grafika", "錄影失敗 ${event.error}", event.cause)
    file.delete()
    return "這次沒有錄成功，請再試一次。"
}
