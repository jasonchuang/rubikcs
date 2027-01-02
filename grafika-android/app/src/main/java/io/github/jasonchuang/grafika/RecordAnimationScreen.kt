package io.github.jasonchuang.grafika

import android.graphics.RuntimeShader
import android.os.Build
import android.util.Log
import androidx.annotation.RequiresApi
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Button
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.asAndroidBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import java.util.Locale
import kotlin.math.abs
import kotlin.math.cos
import kotlin.math.sin
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.NonCancellable
import kotlinx.coroutines.withContext

private const val W = 1280
private const val H = 720

@Composable
fun RecordAnimationScreen() {
    val context = LocalContext.current
    val layer = rememberGraphicsLayer() // 看不見的畫布
    val background = remember { if (Build.VERSION.SDK_INT >= 33) Ripple() else null }
    var timeNs by remember { mutableLongStateOf(0L) }
    var fps by remember { mutableIntStateOf(0) }
    var recording by remember { mutableStateOf(false) }
    var saving by remember { mutableStateOf(false) }
    var message by remember { mutableStateOf("按下開始，錄幾秒再停。") }

    LaunchedEffect(Unit) {
        val start = withFrameNanos { it }
        var count = 0
        var second = start
        while (true) withFrameNanos {
            timeNs = it - start
            count++
            if (it - second >= 1_000_000_000) {
                fps = count
                count = 0
                second = it
            }
        }
    }

    LaunchedEffect(recording) {
        if (!recording) return@LaunchedEffect
        val file = Movies.newFile(context, "動畫")
        val frames = mutableListOf<EncodedFrame>()
        var encoder: SurfaceEncoder? = null
        try {
            val enc = withContext(Dispatchers.Default) {
                SurfaceEncoder(W, H, 6_000_000) { synchronized(frames) { frames += it } }
                    .also { encoder = it }
            }
            var next = 0L
            // 畫面每更新一次就會收到通知；太快就跳過，讓影片維持每秒 30 格左右
            snapshotFlow { timeNs }.collect { now ->
                if (now < next) return@collect
                next = now + 30_000_000
                val picture = layer.toImageBitmap().asAndroidBitmap() // 同一張畫布，變成一張圖片
                withContext(Dispatchers.Default) {
                    val canvas = enc.surface.lockHardwareCanvas()
                    try {
                        canvas.drawBitmap(picture, 0f, 0f, null)
                    } finally {
                        enc.surface.unlockCanvasAndPost(canvas)
                    }
                }
                picture.recycle()
            }
        } catch (e: IllegalStateException) {
            // 取消（按停止）也會走到這裡，要分開處理
            if (e is kotlin.coroutines.cancellation.CancellationException) throw e
            Log.e("Grafika", "錄製動畫失敗", e)
            recording = false
        } finally {
            // 按停止或離開這頁，都要把檔案收好
            withContext(NonCancellable + Dispatchers.Default) {
                encoder?.finish()
                val format = encoder?.format
                val done = synchronized(frames) { frames.toList() }
                val saved = format != null && done.size > 1 &&
                    runCatching { writeMp4(file, format, done) }.isSuccess
                encoder?.release()
                if (!saved) file.delete()
                val length = if (saved) (done.last().timeUs - done.first().timeUs) / 1_000_000f else 0f
                message =
                    if (saved) String.format(Locale.US, "已存到「我的影片」：%.1f 秒，共 %d 格。", length, done.size)
                    else "這次沒有錄成功，請再試一次。"
                saving = false
            }
        }
    }

    Canvas(Modifier.fillMaxWidth().aspectRatio(W / H.toFloat()).clip(RoundedCornerShape(16.dp))) {
        val seconds = timeNs / 1_000_000_000f
        layer.record(size = IntSize(W, H)) { drawScene(seconds, background) } // 畫法只寫在這裡
        scale(size.width / W, size.height / H, Offset.Zero) { drawLayer(layer) }
    }
    Text("螢幕每秒 $fps 格" + if (recording) "，正在錄影" else "")
    Button(
        enabled = !saving,
        onClick = {
            if (recording) {
                saving = true
                message = "存檔中…"
            }
            recording = !recording
        },
    ) { Text(if (recording) "停止並存檔" else "開始錄影") }
    Text(message)
}

private fun DrawScope.drawScene(t: Float, ripple: Ripple?) {
    if (ripple != null && Build.VERSION.SDK_INT >= 33) {
        drawRect(ripple.brush(t))
    } else {
        drawRect(Brush.linearGradient(listOf(Color(0xFF1A237E), Color(0xFF006064))))
    }
    // 轉動的三角形
    val middle = Offset(W / 2f, H / 2f)
    rotate(t * 60f, middle) {
        val path = Path().apply {
            for (i in 0..2) {
                val a = i * 2.0944f - 1.5708f
                val p = middle + Offset(cos(a), sin(a)) * 190f
                if (i == 0) moveTo(p.x, p.y) else lineTo(p.x, p.y)
            }
            close()
        }
        drawPath(path, Color(0xFFFF7A59))
    }
    // 碰到邊就彈回來的方塊
    val box = 110f
    fun bounce(speed: Float, room: Float): Float = room - abs((t * speed) % (2 * room) - room)
    drawRoundRect(
        Color.White,
        Offset(bounce(330f, W - box), bounce(250f, H - box)),
        Size(box, box),
        CornerRadius(18f),
    )
}

/** AGSL：像試算表的公式一樣，每個點用自己的位置算出顏色，不用三角形。 */
@RequiresApi(33)
private class Ripple {
    private val shader = RuntimeShader(
        """
        uniform float2 size;
        uniform float time;
        half4 main(float2 p) {
            float2 c = (p - size * 0.5) / size.y;
            float wave = 0.5 + 0.5 * sin(length(c) * 22.0 - time * 4.0);
            half3 deep = half3(0.07, 0.11, 0.32);
            half3 bright = half3(0.05, 0.45, 0.60);
            return half4(mix(deep, bright, half(wave * (1.0 - 0.5 * length(c)))), 1.0);
        }
        """
    )

    fun brush(t: Float): ShaderBrush {
        shader.setFloatUniform("size", W.toFloat(), H.toFloat())
        shader.setFloatUniform("time", t)
        return ShaderBrush(shader)
    }
}
