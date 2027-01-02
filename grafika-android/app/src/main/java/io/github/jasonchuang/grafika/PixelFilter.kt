package io.github.jasonchuang.grafika

import android.content.Context
import android.opengl.GLES20
import androidx.annotation.OptIn
import androidx.media3.common.VideoFrameProcessingException
import androidx.media3.common.util.GlProgram
import androidx.media3.common.util.GlUtil
import androidx.media3.common.util.Size
import androidx.media3.common.util.UnstableApi
import androidx.media3.effect.BaseGlShaderProgram
import androidx.media3.effect.GlEffect
import androidx.media3.effect.GlShaderProgram

/**
 * 濾鏡的 9 個數字：自己（中間）和周圍 8 個點各乘多少。數字和 Grafika 原版相同。
 * [add] 是最後再加亮多少。
 */
enum class Look(val title: String, val kernel: FloatArray?, val add: Float = 0f) {
    None("原色", null),
    Mono("黑白", null),
    Blur("模糊", floatArrayOf(1f, 2f, 1f, 2f, 4f, 2f, 1f, 2f, 1f).map { it / 16f }.toFloatArray()),
    Sharpen("銳利", floatArrayOf(0f, -1f, 0f, -1f, 5f, -1f, 0f, -1f, 0f)),
    Edge("邊緣", floatArrayOf(-1f, -1f, -1f, -1f, 8f, -1f, -1f, -1f, -1f)),
    Emboss("浮雕", floatArrayOf(2f, 0f, 0f, 0f, -1f, 0f, 0f, 0f, -1f), 0.5f),
}

/**
 * 給 Media3 用的特效。畫面流程、執行緒和貼圖都由 Media3 管，這裡只負責「每個點怎麼算顏色」。
 * 設定可以隨時改，下一格畫面就會生效，不用重開相機。
 */
@OptIn(UnstableApi::class)
class PixelFilter : GlEffect {
    @Volatile var look = Look.None

    /** 左右對照：這個位置的左邊是原圖。0 表示整張都套濾鏡。 */
    @Volatile var split = 0f

    /** 相機感光元件通常是橫著裝的，畫面要轉幾度才是正的。 */
    @Volatile var sensorRotation = 0

    /** 前鏡頭的預覽像鏡子一樣左右相反。 */
    @Volatile var mirrored = false

    override fun toGlShaderProgram(context: Context, useHdr: Boolean): GlShaderProgram =
        PixelFilterProgram(this, useHdr)
}

@OptIn(UnstableApi::class)
private class PixelFilterProgram(private val filter: PixelFilter, useHdr: Boolean) :
    BaseGlShaderProgram(useHdr, 1) {

    private val program = GlProgram(VERTEX, FRAGMENT).apply {
        setBufferAttribute(
            "aPosition",
            GlUtil.getNormalizedCoordinateBounds(),
            GlUtil.HOMOGENEOUS_COORDINATE_VECTOR_SIZE,
        )
    }
    private var width = 1
    private var height = 1

    override fun configure(inputWidth: Int, inputHeight: Int): Size {
        width = inputWidth
        height = inputHeight
        return Size(inputWidth, inputHeight)
    }

    override fun drawFrame(inputTexId: Int, presentationTimeUs: Long) {
        try {
            val look = filter.look
            program.use()
            program.setSamplerTexIdUniform("uImage", inputTexId, 0)
            // 以 720p 為準決定「隔壁的點」有多遠，解析度變高時效果才會一樣明顯
            val step = minOf(width, height) / 720f
            program.setFloatsUniform("uStep", floatArrayOf(step / width, step / height))
            program.setFloatsUniform("uKernel", look.kernel ?: IDENTITY)
            program.setFloatUniform("uAdd", look.add)
            program.setFloatUniform("uMono", if (look == Look.Mono) 1f else 0f)
            program.setFloatUniform("uSplit", filter.split)
            program.setFloatsUniform("uAcross", across())
            program.bindAttributesAndUniforms()
            GLES20.glDrawArrays(GLES20.GL_TRIANGLE_STRIP, 0, 4) // 整張畫面就是 2 個三角形
            GlUtil.checkGlError()
        } catch (e: GlUtil.GlException) {
            throw VideoFrameProcessingException(e, presentationTimeUs)
        }
    }

    /** 貼圖座標 (x, y) 對應到螢幕由左到右的哪裡：x * [0] + y * [1] + [2]。 */
    private fun across(): FloatArray {
        // 畫面已經是直的，就代表 CameraX 轉好了
        val turned = width > height
        val a = when (if (turned) filter.sensorRotation else 0) {
            90 -> floatArrayOf(0f, 1f, 0f)
            180 -> floatArrayOf(-1f, 0f, 1f)
            270 -> floatArrayOf(0f, -1f, 1f)
            else -> floatArrayOf(1f, 0f, 0f)
        }
        return if (filter.mirrored && turned) floatArrayOf(-a[0], -a[1], 1f - a[2]) else a
    }

    override fun release() {
        super.release()
        try {
            program.delete()
        } catch (e: GlUtil.GlException) {
            throw VideoFrameProcessingException(e)
        }
    }

    private companion object {
        val IDENTITY = floatArrayOf(0f, 0f, 0f, 0f, 1f, 0f, 0f, 0f, 0f)

        const val VERTEX = """
            attribute vec4 aPosition;
            varying vec2 vPos;
            void main() {
                gl_Position = aPosition;
                vPos = aPosition.xy * 0.5 + 0.5;
            }
        """

        // 這段在顯示晶片上跑，每個點都會執行一次
        const val FRAGMENT = """
            precision highp float;
            varying vec2 vPos;
            uniform sampler2D uImage;
            uniform vec2 uStep;
            uniform mat3 uKernel;
            uniform float uAdd;
            uniform float uMono;
            uniform float uSplit;
            uniform vec3 uAcross;
            void main() {
                vec3 original = texture2D(uImage, vPos).rgb;
                vec3 sum = vec3(uAdd);
                for (int row = 0; row < 3; row++) {
                    for (int col = 0; col < 3; col++) {
                        vec2 near = vec2(float(col) - 1.0, 1.0 - float(row)) * uStep;
                        sum += texture2D(uImage, vPos + near).rgb * uKernel[row][col];
                    }
                }
                float gray = dot(sum, vec3(0.299, 0.587, 0.114));
                vec3 color = clamp(mix(sum, vec3(gray), uMono), 0.0, 1.0);

                float x = vPos.x * uAcross.x + vPos.y * uAcross.y + uAcross.z;
                if (uSplit > 0.0) {
                    if (x < uSplit) color = original;
                    if (abs(x - uSplit) < 0.003) color = vec3(1.0);
                }
                gl_FragColor = vec4(color, 1.0);
            }
        """
    }
}
