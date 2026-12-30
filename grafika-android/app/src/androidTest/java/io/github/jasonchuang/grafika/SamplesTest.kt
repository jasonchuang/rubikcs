package io.github.jasonchuang.grafika

import android.Manifest
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.util.Log
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.semantics.SemanticsActions
import androidx.compose.ui.test.hasScrollAction
import androidx.compose.ui.test.hasText
import androidx.compose.ui.test.junit4.createAndroidComposeRule
import androidx.compose.ui.test.onAllNodesWithText
import androidx.compose.ui.test.onNodeWithTag
import androidx.compose.ui.test.onNodeWithText
import androidx.compose.ui.test.performClick
import androidx.compose.ui.test.performScrollTo
import androidx.compose.ui.test.performScrollToNode
import androidx.compose.ui.test.performSemanticsAction
import androidx.compose.ui.test.performTouchInput
import androidx.compose.ui.test.swipe
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.rule.GrantPermissionRule
import java.io.File
import org.junit.Assert.assertTrue
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.runners.MethodSorters

/** 在模擬器上把每個範例真的跑一遍，並留下截圖。 */
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class SamplesTest {
    @get:Rule(order = 0) val permission: GrantPermissionRule = GrantPermissionRule.grant(Manifest.permission.CAMERA)
    @get:Rule(order = 1) val ui = createAndroidComposeRule<MainActivity>()

    private val context get() = InstrumentationRegistry.getInstrumentation().targetContext

    private fun open(title: String) {
        ui.onNode(hasScrollAction()).performScrollToNode(hasText(title))
        ui.onNodeWithText(title).performClick()
        ui.waitForIdle()
    }

    private fun tap(text: String) {
        ui.onNodeWithText(text).performScrollTo().performClick()
        ui.waitForIdle()
    }

    private fun slide(tag: String, value: Float) {
        ui.onNodeWithTag(tag).performSemanticsAction(SemanticsActions.SetProgress) { it(value) }
        ui.waitForIdle()
    }

    private fun waitText(text: String, seconds: Int = 60) = ui.waitUntil(seconds * 1000L) {
        ui.onAllNodesWithText(text, substring = true).fetchSemanticsNodes().isNotEmpty()
    }

    private fun shot(name: String): Bitmap {
        Thread.sleep(700)
        val bitmap = InstrumentationRegistry.getInstrumentation().uiAutomation.takeScreenshot()
        val dir = File(context.getExternalFilesDir(null), "shots").apply { mkdirs() }
        File(dir, "$name.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }
        return bitmap.copy(Bitmap.Config.ARGB_8888, false)
    }

    /** 畫面上半部有多少種顏色，用來確認相機或影片真的有畫面，不是一片黑。 */
    private fun colorCount(b: Bitmap): Int {
        val seen = HashSet<Int>()
        for (y in b.height / 6 until b.height / 2 step 9) for (x in b.width / 6 until b.width * 5 / 6 step 9) {
            seen += b.getPixel(x, y) and 0xF0F0F0
        }
        return seen.size
    }

    private fun checkMovie(prefix: String, minMs: Long, maxMs: Long) {
        val file = Movies.list(context).first { it.name.startsWith(prefix) }
        val info = MediaMetadataRetriever().apply { setDataSource(file.path) }
        val ms = info.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong()
        val frames = info.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_FRAME_COUNT)
        val picture = info.getFrameAtTime(ms * 500)!!
        Log.i("GrafikaTest", "$prefix ${file.length()} bytes, $ms ms, $frames frames, ${picture.width}x${picture.height}")
        val dir = File(context.getExternalFilesDir(null), "shots").apply { mkdirs() }
        File(dir, "frame-$prefix.png").outputStream().use { picture.compress(Bitmap.CompressFormat.PNG, 100, it) }
        assertTrue("$prefix 長度 $ms ms", ms in minMs..maxMs)
        assertTrue("$prefix 影片沒有畫面", colorCount(picture.copy(Bitmap.Config.ARGB_8888, false)) > 2)
    }

    @Test fun a_triangle() {
        shot("0-home")
        open("三角形入門")
        ui.onNodeWithTag("stage").performTouchInput {
            swipe(Offset(width * .5f, height * .15f), Offset(width * .3f, height * .3f), 300)
        }
        shot("1-triangle")
        tap("正方形")
        shot("1-square")
        tap("方塊")
        shot("1-cube")
        slide("拆開", 0.6f)
        shot("1-cube-apart")
        tap("看說明")
        shot("1-notes")
    }

    @Test fun b_filter() {
        open("濾鏡相機")
        waitText("開始錄影")
        Thread.sleep(5000)
        assertTrue("相機沒有畫面", colorCount(shot("2-none")) > 8)
        for (look in listOf("黑白", "模糊", "銳利", "浮雕", "邊緣")) {
            tap(look)
            Thread.sleep(800)
            shot("2-$look")
        }
        tap("黑白")
        ui.onNode(androidx.compose.ui.test.isToggleable()).performScrollTo().performClick()
        shot("2-compare")
        tap("開始錄影")
        Thread.sleep(5000)
        tap("停止並存檔")
        waitText("已存到")
        checkMovie("濾鏡", 1500, 12_000)
    }

    @Test fun c_texture() {
        open("相機貼圖")
        Thread.sleep(4000)
        slide("旋轉", 30f)
        slide("大小", 0.5f)
        ui.onNodeWithTag("stage").performScrollTo()
        ui.onNodeWithTag("stage").performTouchInput { down(Offset(width * .6f, height * .4f)); up() }
        assertTrue("相機沒有畫面", colorCount(shot("3-texture")) > 8)
    }

    @Test fun d_rewind() {
        open("回溯錄影")
        Thread.sleep(14_000)
        assertTrue("相機沒有畫面", colorCount(shot("4-rewind")) > 8)
        tap("把剛才的存下來")
        waitText("已存到")
        shot("4-saved")
        checkMovie("回溯", 5_500, 9_000)
    }

    @Test fun e_record() {
        open("錄製動畫")
        Thread.sleep(1500)
        ui.mainClock.autoAdvance = true
        ui.onNodeWithText("開始錄影").performClick()
        Thread.sleep(5000)
        shot("5-record")
        ui.onNodeWithText("停止並存檔").performClick()
        waitText("已存到")
        checkMovie("動畫", 1500, 12_000)
    }

    @Test fun f_double() {
        open("兩支影片同播")
        waitText("eight rects", 120)
        Thread.sleep(3000)
        assertTrue("影片沒有畫面", colorCount(shot("6-double")) > 2)
    }

    @Test fun g_movies() {
        open("我的影片")
        ui.onAllNodesWithText("播放")[0].performClick()
        Thread.sleep(2500)
        assertTrue("影片沒有畫面", colorCount(shot("7-movies")) > 2)
        ui.onAllNodesWithText("刪除")[0].performScrollTo().performClick()
        shot("7-delete")
        ui.onNodeWithText("取消").performClick()
    }
}
