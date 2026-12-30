package io.github.jasonchuang.grafika

import android.media.MediaCodec
import android.media.MediaCodecInfo
import android.media.MediaFormat
import android.media.MediaMuxer
import android.os.Handler
import android.os.HandlerThread
import android.view.Surface
import java.io.File
import java.nio.ByteBuffer
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.withTimeoutOrNull

/** 壓縮好的一格影片。 */
class EncodedFrame(val data: ByteArray, val timeUs: Long, val isKey: Boolean)

/** H.264 編碼器：把畫面畫進 [surface]，壓縮好的每一格會送到 [onFrame]。 */
class SurfaceEncoder(width: Int, height: Int, bitRate: Int, private val onFrame: (EncodedFrame) -> Unit) {
    /** 影片的規格，編碼器送出第一格之前才會知道。 */
    @Volatile var format: MediaFormat? = null
        private set

    private val thread = HandlerThread("encoder").apply { start() }
    private val ended = CompletableDeferred<Unit>()
    private val codec = MediaCodec.createEncoderByType(MediaFormat.MIMETYPE_VIDEO_AVC)
    val surface: Surface

    init {
        codec.setCallback(object : MediaCodec.Callback() {
            override fun onInputBufferAvailable(codec: MediaCodec, index: Int) = Unit

            override fun onOutputBufferAvailable(codec: MediaCodec, index: Int, info: MediaCodec.BufferInfo) {
                val isConfig = info.flags and MediaCodec.BUFFER_FLAG_CODEC_CONFIG != 0
                if (info.size > 0 && !isConfig) {
                    val buffer = codec.getOutputBuffer(index)!!
                    buffer.position(info.offset)
                    val data = ByteArray(info.size).also { buffer.get(it) }
                    val isKey = info.flags and MediaCodec.BUFFER_FLAG_KEY_FRAME != 0
                    onFrame(EncodedFrame(data, info.presentationTimeUs, isKey))
                }
                codec.releaseOutputBuffer(index, false)
                if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) ended.complete(Unit)
            }

            override fun onOutputFormatChanged(codec: MediaCodec, newFormat: MediaFormat) {
                format = newFormat
            }

            override fun onError(codec: MediaCodec, e: MediaCodec.CodecException) {
                ended.completeExceptionally(e)
            }
        }, Handler(thread.looper))
        codec.configure(
            MediaFormat.createVideoFormat(MediaFormat.MIMETYPE_VIDEO_AVC, width, height).apply {
                setInteger(MediaFormat.KEY_COLOR_FORMAT, MediaCodecInfo.CodecCapabilities.COLOR_FormatSurface)
                setInteger(MediaFormat.KEY_BIT_RATE, bitRate)
                setInteger(MediaFormat.KEY_FRAME_RATE, 30)
                setInteger(MediaFormat.KEY_I_FRAME_INTERVAL, 1) // 每秒一張完整的畫面，回溯錄影要從這種畫面開始切
            },
            null, null, MediaCodec.CONFIGURE_FLAG_ENCODE,
        )
        surface = codec.createInputSurface()
        codec.start()
    }

    /** 告訴編碼器畫完了，等最後幾格壓縮好。 */
    suspend fun finish() {
        codec.signalEndOfInputStream()
        withTimeoutOrNull(5_000) { ended.await() }
    }

    fun release() {
        runCatching { codec.stop() }
        codec.release()
        surface.release()
        thread.quitSafely()
    }
}

/** 把壓縮好的畫面包成 mp4。[rotation] 是播放時要轉幾度。 */
fun writeMp4(file: File, format: MediaFormat, frames: List<EncodedFrame>, rotation: Int = 0) {
    val muxer = MediaMuxer(file.path, MediaMuxer.OutputFormat.MUXER_OUTPUT_MPEG_4)
    try {
        muxer.setOrientationHint(rotation)
        val track = muxer.addTrack(format)
        muxer.start()
        val info = MediaCodec.BufferInfo()
        val start = frames.first().timeUs
        frames.forEach {
            info.set(0, it.data.size, it.timeUs - start, if (it.isKey) MediaCodec.BUFFER_FLAG_KEY_FRAME else 0)
            muxer.writeSampleData(track, ByteBuffer.wrap(it.data), info)
        }
        muxer.stop()
    } finally {
        muxer.release()
    }
}
