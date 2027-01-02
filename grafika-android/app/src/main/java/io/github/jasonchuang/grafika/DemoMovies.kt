package io.github.jasonchuang.grafika

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.Effect
import androidx.media3.common.MediaItem
import androidx.media3.common.MimeTypes
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.CanvasOverlay
import androidx.media3.effect.OverlayEffect
import androidx.media3.transformer.Composition
import androidx.media3.transformer.EditedMediaItem
import androidx.media3.transformer.Effects
import androidx.media3.transformer.ExportException
import androidx.media3.transformer.ExportResult
import androidx.media3.transformer.Transformer
import java.io.File
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlin.math.abs
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext

/** 產生 Grafika 原版的兩支示範影片，畫面內容照原版。 */
object DemoMovies {
    suspend fun eightRects(context: Context): File =
        make(context, "eight-rects", 320, 240, 2_030) { canvas, seconds ->
            // 一個方格依序走過 8 個位置：第一輪每秒 8 步，第二輪 16 步，之後 30 步
            val step = when {
                seconds < 1f -> (seconds * 8).toInt()
                seconds < 1.5f -> 8 + ((seconds - 1f) * 16).toInt()
                else -> 16 + ((seconds - 1.5f) * 30).toInt()
            } % 8
            val col = if (step < 4) step else 7 - step
            val top = if (step < 4) 0f else 120f
            canvas.drawColor(Color.rgb(0, 136, 0))
            canvas.drawRect(col * 80f, top, col * 80f + 80f, top + 120f, paint(Color.rgb(236, 50, 186)))
        }

    suspend fun sliders(context: Context): File =
        make(context, "sliders", 480, 640, 8_000) { canvas, seconds ->
            // 兩個方塊來回滑動，背景跟著變亮變暗
            val k = abs(seconds * 30f - 120f) / 120f
            val gray = (k * 255).toInt().coerceIn(0, 255)
            canvas.drawColor(Color.rgb(gray, gray, gray))
            canvas.drawRect(40f, 560f - k * 640f, 120f, 640f - k * 640f, paint(Color.RED))
            canvas.drawRect(k * 480f, 520f, k * 480f + 80f, 600f, paint(Color.GREEN))
        }

    private fun paint(color: Int) = Paint().apply { this.color = color }

    /**
     * 拿一張空白圖片當底，請 Transformer 做成影片；每一格要輸出前，會叫 [draw] 在上面畫圖。
     * 編碼器、時間和 mp4 檔都由 Transformer 處理。
     */
    @OptIn(UnstableApi::class)
    private suspend fun make(
        context: Context,
        name: String,
        width: Int,
        height: Int,
        durationMs: Long,
        draw: (Canvas, Float) -> Unit,
    ): File {
        val dir = File(context.cacheDir, "demo").apply { mkdirs() }
        val done = File(dir, "$name.mp4")
        if (done.exists()) return done

        val blank = File(dir, "$name.png")
        withContext(Dispatchers.IO) {
            val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
            bitmap.eraseColor(Color.BLACK)
            blank.outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        }
        val overlay = object : CanvasOverlay(true) {
            override fun onDraw(canvas: Canvas, presentationTimeUs: Long) =
                draw(canvas, presentationTimeUs / 1_000_000f)
        }
        val item = EditedMediaItem.Builder(
            MediaItem.Builder().setUri(Uri.fromFile(blank)).setImageDurationMs(durationMs).build()
        )
            .setFrameRate(30)
            .setEffects(Effects(listOf(), listOf<Effect>(OverlayEffect(listOf(overlay)))))
            .build()

        // 先寫到暫存檔，做完才改名，中途離開就不會留下壞掉的影片
        val temp = File(dir, "$name.tmp")
        withContext(Dispatchers.Main) {
            suspendCancellableCoroutine { result ->
                val transformer = Transformer.Builder(context)
                    .setVideoMimeType(MimeTypes.VIDEO_H264)
                    .addListener(object : Transformer.Listener {
                        override fun onCompleted(composition: Composition, exportResult: ExportResult) =
                            result.resume(Unit)

                        override fun onError(
                            composition: Composition,
                            exportResult: ExportResult,
                            exportException: ExportException,
                        ) = result.resumeWithException(exportException)
                    })
                    .build()
                transformer.start(item, temp.path)
                result.invokeOnCancellation { context.mainExecutor.execute { transformer.cancel() } }
            }
        }
        check(temp.renameTo(done)) { "無法存檔" }
        return done
    }
}
