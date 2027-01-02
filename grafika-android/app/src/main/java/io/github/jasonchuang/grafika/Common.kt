package io.github.jasonchuang.grafika

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.provider.Settings
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Slider
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LifecycleResumeEffect
import java.io.File
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun SamplePage(title: String, notes: Notes, onBack: () -> Unit, content: @Composable () -> Unit) {
    var showNotes by rememberSaveable { mutableStateOf(false) }
    Column(Modifier.fillMaxSize().safeDrawingPadding()) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onBack) { Text("返回") }
            Text(title, Modifier.weight(1f), style = MaterialTheme.typography.titleLarge)
            TextButton({ showNotes = !showNotes }) { Text(if (showNotes) "收起說明" else "看說明") }
        }
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp, 4.dp, 16.dp, 24.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            AnimatedVisibility(showNotes) {
                Card(Modifier.fillMaxWidth()) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        NotePart("這是什麼", notes.plain)
                        NotePart("以前怎麼做", notes.before)
                        NotePart("現在怎麼做", notes.now)
                    }
                }
            }
            content()
        }
    }
}

@Composable
private fun NotePart(title: String, text: String) {
    Text(title, fontWeight = FontWeight.Bold)
    Text(text)
}

/** 有相機權限才顯示 [content]，沒有就說明原因並請使用者開啟。 */
@Composable
fun WithCamera(content: @Composable () -> Unit) {
    val context = LocalContext.current
    fun allowed() =
        context.checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED

    var granted by remember { mutableStateOf(allowed()) }
    var denied by remember { mutableStateOf(false) }
    val ask = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) {
        granted = it
        denied = !it
    }
    // 從系統設定開啟權限後回來，要重新檢查
    LifecycleResumeEffect(Unit) {
        granted = allowed()
        onPauseOrDispose {}
    }
    if (granted) {
        content()
    } else {
        LaunchedEffect(Unit) { ask.launch(Manifest.permission.CAMERA) }
        Text("這個範例要用相機。畫面只留在手機裡，不會上傳。")
        if (denied) {
            Button({
                context.startActivity(
                    Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.fromParts("package", context.packageName, null),
                    )
                )
            }) { Text("到設定開啟相機權限") }
        }
    }
}

@Composable
fun LabeledSlider(
    label: String,
    value: Float,
    range: ClosedFloatingPointRange<Float>,
    onChange: (Float) -> Unit,
) {
    Row(verticalAlignment = Alignment.CenterVertically) {
        Text(label, Modifier.width(56.dp))
        Slider(value, onChange, Modifier.weight(1f).testTag(label), valueRange = range)
    }
}

/** App 存影片的地方。 */
object Movies {
    fun dir(context: Context) = File(context.filesDir, "movies").apply { mkdirs() }

    fun list(context: Context): List<File> =
        dir(context).listFiles { f -> f.extension == "mp4" && f.length() > 0 }.orEmpty()
            .sortedByDescending { it.lastModified() }

    fun newFile(context: Context, name: String): File {
        val time = SimpleDateFormat("MMdd-HHmmss", Locale.US).format(Date())
        return File(dir(context), "$name-$time.mp4")
    }
}
