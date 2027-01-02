package io.github.jasonchuang.grafika

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.clickable
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.testTagsAsResourceId
import androidx.compose.ui.unit.dp

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent { App() }
    }
}

/** 一個範例：標題、一句話、白話說明，和它的畫面。 */
private class Sample(
    val title: String,
    val summary: String,
    val notes: Notes,
    val screen: @Composable () -> Unit,
)

private val samples = listOf(
    Sample("三角形入門", "拖動三個頂點，看方塊怎麼用 12 個三角形拼出來", Explain.triangle) { TriangleScreen() },
    Sample("濾鏡相機", "即時套濾鏡，錄下來的影片也有濾鏡", Explain.filter) { FilterCameraScreen() },
    Sample("相機貼圖", "把相機畫面當成一張貼紙，縮放、旋轉、移動", Explain.texture) { TextureCameraScreen() },
    Sample("回溯錄影", "一直記住最近 7 秒，按下去才存檔", Explain.rewind) { RewindScreen() },
    Sample("錄製動畫", "同一張看不見的畫布，同時給螢幕和影片用", Explain.record) { RecordAnimationScreen() },
    Sample("兩支影片同播", "兩支影片同時解碼，並排播放", Explain.doublePlay) { DoublePlayScreen() },
    Sample("我的影片", "播放、分享、刪除前面錄好的影片", Explain.movies) { MoviesScreen() },
)

@Composable
fun App() {
    val colors =
        if (isSystemInDarkTheme()) darkColorScheme(primary = Color(0xFF4FC3F7))
        else lightColorScheme(primary = Color(0xFF00658A))
    MaterialTheme(colorScheme = colors) {
        // testTag 給自動測試找按鈕用
        Surface(Modifier.fillMaxSize().semantics { testTagsAsResourceId = true }) {
            var open by rememberSaveable { mutableStateOf<Int?>(null) }
            val index = open
            if (index == null) {
                Home { open = it }
            } else {
                BackHandler { open = null }
                val sample = samples[index]
                SamplePage(sample.title, sample.notes, onBack = { open = null }) { sample.screen() }
            }
        }
    }
}

@Composable
private fun Home(onOpen: (Int) -> Unit) {
    LazyColumn(
        Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp, 56.dp, 16.dp, 40.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Text("新 Grafika", style = MaterialTheme.typography.headlineLarge)
            Text(
                "用現在的 Android 做法，重做 2013 年的圖學範例",
                Modifier.padding(bottom = 8.dp),
                color = MaterialTheme.colorScheme.onSurfaceVariant,
            )
        }
        itemsIndexed(samples) { i, sample ->
            Card(Modifier.fillMaxWidth().clickable { onOpen(i) }) {
                Column(Modifier.padding(16.dp)) {
                    Text(sample.title, style = MaterialTheme.typography.titleLarge)
                    Text(sample.summary, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            }
        }
    }
}
