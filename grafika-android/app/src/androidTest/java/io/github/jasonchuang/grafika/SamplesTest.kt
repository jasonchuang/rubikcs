package io.github.jasonchuang.grafika

import android.Manifest
import android.content.Intent
import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import android.util.Log
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.rule.GrantPermissionRule
import androidx.test.uiautomator.By
import androidx.test.uiautomator.UiDevice
import androidx.test.uiautomator.UiObject2
import androidx.test.uiautomator.Until
import java.io.File
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.FixMethodOrder
import org.junit.Rule
import org.junit.Test
import org.junit.runners.MethodSorters

/** 像人一樣用手指操作，在模擬器上把每個範例真的跑一遍，並留下截圖。 */
@FixMethodOrder(MethodSorters.NAME_ASCENDING)
class SamplesTest {
    @get:Rule val permission: GrantPermissionRule = GrantPermissionRule.grant(Manifest.permission.CAMERA)

    private val instrumentation = InstrumentationRegistry.getInstrumentation()
    private val context = instrumentation.targetContext
    private val device = UiDevice.getInstance(instrumentation)
    private val shots = File(context.getExternalFilesDir(null), "shots").apply { mkdirs() }

    @Before fun start() {
        // 模擬器剛開機時，桌面常常沒回應，系統的視窗會擋住我們的 App
        device.wait(Until.findObject(By.res("android:id/aerr_close")), 1500)?.click()
        context.startActivity(
            Intent(context, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TASK)
        )
        find("新 Grafika")
    }

    private fun find(text: String, seconds: Int = 15): UiObject2 {
        val found = device.wait(Until.findObject(By.textStartsWith(text)), seconds * 1000L)
        if (found == null) shot("fail-${text.take(6)}")
        assertNotNull("找不到「$text」", found)
        return found
    }

    private fun tap(text: String) = find(text).click()

    private fun open(title: String) {
        tap(title)
        find("看說明")
    }

    private fun tag(name: String): UiObject2 {
        val found = device.wait(Until.findObject(By.res(name)), 15_000)
        assertNotNull("找不到 $name", found)
        return found
    }

    /** 點滑桿的某個比例位置。 */
    private fun slide(name: String, part: Float) {
        val b = tag(name).visibleBounds
        device.click((b.left + b.width() * part).toInt(), b.centerY())
        Thread.sleep(400)
    }

    private fun swipeUp() {
        device.swipe(device.displayWidth / 2, device.displayHeight * 9 / 10, device.displayWidth / 2, device.displayHeight * 5 / 10, 30)
        Thread.sleep(500)
    }

    private fun shot(name: String): Bitmap {
        Thread.sleep(700)
        val bitmap = instrumentation.uiAutomation.takeScreenshot().copy(Bitmap.Config.ARGB_8888, false)
        save(name, bitmap)
        return bitmap
    }

    private fun save(name: String, bitmap: Bitmap) =
        File(shots, "$name.png").outputStream().use { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }

    /** 有多少種顏色，用來確認相機或影片真的有畫面，不是一片黑。 */
    private fun colorCount(b: Bitmap): Int {
        val seen = HashSet<Int>()
        for (y in b.height / 6 until b.height / 2 step 9) for (x in b.width / 6 until b.width * 5 / 6 step 9) {
            seen += b.getPixel(x, y) and 0xF0F0F0
        }
        return seen.size
    }

    private fun checkMovie(prefix: String, minMs: Long, maxMs: Long): Bitmap {
        val file = Movies.list(context).first { it.name.startsWith(prefix) }
        val info = MediaMetadataRetriever().apply { setDataSource(file.path) }
        val ms = info.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)!!.toLong()
        val frames = info.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_FRAME_COUNT)
        val picture = info.getFrameAtTime(ms * 500)!!.copy(Bitmap.Config.ARGB_8888, false)
        Log.i("GrafikaTest", "$prefix ${file.length()} bytes, $ms ms, $frames frames, ${picture.width}x${picture.height}")
        save("frame-$prefix", picture)
        assertTrue("$prefix 長度 $ms ms", ms in minMs..maxMs)
        assertTrue("$prefix 影片沒有畫面", colorCount(picture) > 2)
        return picture
    }

    @Test fun a_triangle() {
        shot("0-home")
        open("三角形入門")
        val b = tag("stage").visibleBounds
        device.drag(b.centerX(), b.top + b.height() * 15 / 100, b.left + b.width() * 3 / 10, b.top + b.height() * 3 / 10, 20)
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
        Thread.sleep(6000)
        assertTrue("相機沒有畫面", colorCount(shot("2-none")) > 8)
        for (look in listOf("模糊", "銳利", "浮雕", "邊緣", "黑白")) {
            tap(look)
            Thread.sleep(800)
            shot("2-$look")
        }
        val label = find("左右對照").visibleBounds
        device.click(label.left - 80, label.centerY())
        shot("2-compare")
        swipeUp()
        // 錄影時模擬器很忙，文字會晚很久才更新，所以直接再按同一個位置
        val button = find("開始錄影").visibleCenter
        device.click(button.x, button.y)
        Thread.sleep(7000)
        shot("2-record")
        device.click(button.x, button.y)
        find("已存到", 40)
        checkMovie("濾鏡", 1500, 20_000)
        // 換鏡頭後還要有畫面
        device.findObject(By.text("換鏡頭"))?.let {
            it.click()
            Thread.sleep(5000)
            repeat(2) { device.swipe(device.displayWidth / 2, device.displayHeight / 2, device.displayWidth / 2, device.displayHeight * 9 / 10, 30) }
            shot("2-front")
        }
    }

    @Test fun c_texture() {
        open("相機貼圖")
        Thread.sleep(5000)
        slide("旋轉", 0.6f)
        slide("大小", 0.4f)
        val b = tag("stage").visibleBounds
        device.click(b.left + b.width() * 6 / 10, b.top + b.height() * 4 / 10)
        assertTrue("相機沒有畫面", colorCount(shot("3-texture")) > 8)
    }

    @Test fun d_rewind() {
        open("回溯錄影")
        Thread.sleep(14_000)
        assertTrue("相機沒有畫面", colorCount(shot("4-rewind")) > 8)
        tap("把剛才的存下來")
        find("剛才的")
        shot("4-saved")
        checkMovie("回溯", 5_500, 9_500)
        // 切到桌面再回來，要能重新開始記
        device.pressHome()
        Thread.sleep(2000)
        context.startActivity(Intent(context, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        Thread.sleep(6000)
        shot("4-back")
        val text = find("記憶體裡有").text
        assertTrue("回來後沒有繼續記：$text", text.filter { it.isDigit() }.toInt() > 10)
    }

    @Test fun e_record() {
        open("錄製動畫")
        Thread.sleep(1500)
        tap("開始錄影")
        Thread.sleep(5000)
        shot("5-record")
        tap("停止並存檔")
        find("已存到")
        shot("5-saved")
        checkMovie("動畫", 1500, 12_000)
    }

    @Test fun f_double() {
        open("兩支影片同播")
        find("eight rects", 90)
        Thread.sleep(3000)
        assertTrue("影片沒有畫面", colorCount(shot("6-double")) > 2)
    }

    @Test fun g_movies() {
        open("我的影片")
        tap("播放")
        Thread.sleep(3000)
        assertTrue("影片沒有畫面", colorCount(shot("7-movies")) > 2)
        find("刪除").click()
        find("刪除這支影片")
        shot("7-delete")
        tap("取消")
    }
}
