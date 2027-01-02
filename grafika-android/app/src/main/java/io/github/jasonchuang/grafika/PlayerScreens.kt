package io.github.jasonchuang.grafika

import android.content.Intent
import android.net.Uri
import android.text.format.Formatter
import android.util.Log
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.key
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import androidx.core.content.FileProvider
import androidx.lifecycle.compose.LifecycleStartEffect
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.ui.compose.ContentFrame
import androidx.media3.ui.compose.SURFACE_TYPE_TEXTURE_VIEW
import java.io.File
import kotlinx.coroutines.CancellationException

/** 重複播放一支影片。離開畫面時釋放播放器，回來再重新建立。 */
@OptIn(UnstableApi::class)
@Composable
fun LoopingVideo(file: File, playing: Boolean, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    var player by remember { mutableStateOf<ExoPlayer?>(null) }
    LifecycleStartEffect(file) {
        val new = ExoPlayer.Builder(context).build().apply {
            setMediaItem(MediaItem.fromUri(Uri.fromFile(file)))
            repeatMode = Player.REPEAT_MODE_ONE
            prepare()
        }
        player = new
        onStopOrDispose {
            player = null
            new.release()
        }
    }
    LaunchedEffect(player, playing) { player?.playWhenReady = playing }
    ContentFrame(player, modifier, SURFACE_TYPE_TEXTURE_VIEW, ContentScale.Fit)
}

@Composable
fun DoublePlayScreen() {
    val context = LocalContext.current
    var files by remember { mutableStateOf<Pair<File, File>?>(null) }
    var failed by remember { mutableStateOf(false) }
    var playing by remember { mutableStateOf(true) }

    LaunchedEffect(Unit) {
        try {
            files = DemoMovies.eightRects(context) to DemoMovies.sliders(context)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e("Grafika", "產生影片失敗", e)
            failed = true
        }
    }
    val pair = files
    when {
        failed -> Text("這支手機沒辦法產生示範影片。")
        pair == null -> {
            Text("第一次打開，正在產生兩支示範影片…")
            LinearProgressIndicator(Modifier.fillMaxWidth())
        }
        else -> {
            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                listOf(pair.first to "eight rects", pair.second to "sliders").forEach { (file, name) ->
                    Column(Modifier.weight(1f)) {
                        LoopingVideo(
                            file, playing,
                            Modifier.fillMaxWidth().aspectRatio(3f / 4f)
                                .clip(RoundedCornerShape(12.dp)).background(Color.Black),
                        )
                        Text(name)
                    }
                }
            }
            Button({ playing = !playing }) { Text(if (playing) "暫停" else "播放") }
        }
    }
}

@Composable
fun MoviesScreen() {
    val context = LocalContext.current
    var files by remember { mutableStateOf(Movies.list(context)) }
    var open by remember { mutableStateOf<File?>(null) }
    var deleting by remember { mutableStateOf<File?>(null) }

    if (files.isEmpty()) Text("還沒有影片。先到濾鏡相機、回溯錄影或錄製動畫錄一段吧。")

    open?.let {
        key(it) {
            Box(
                Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(16.dp)).background(Color.Black)
            ) { LoopingVideo(it, true, Modifier.fillMaxSize()) }
        }
    }
    files.forEach { file ->
        Card(Modifier.fillMaxWidth()) {
            Column(Modifier.padding(16.dp, 12.dp, 16.dp, 4.dp)) {
                Text(file.nameWithoutExtension, style = MaterialTheme.typography.titleMedium)
                Text(
                    Formatter.formatShortFileSize(context, file.length()),
                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                )
                Row {
                    TextButton({ open = if (open == file) null else file }) {
                        Text(if (open == file) "關閉" else "播放")
                    }
                    TextButton({
                        val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
                        val send = Intent(Intent.ACTION_SEND).setType("video/mp4")
                            .putExtra(Intent.EXTRA_STREAM, uri)
                            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                        context.startActivity(Intent.createChooser(send, null))
                    }) { Text("分享") }
                    TextButton({ deleting = file }) { Text("刪除") }
                }
            }
        }
    }
    deleting?.let { file ->
        AlertDialog(
            onDismissRequest = { deleting = null },
            title = { Text("刪除這支影片？") },
            text = { Text("${file.nameWithoutExtension} 刪除後無法復原。") },
            confirmButton = {
                TextButton({
                    if (open == file) open = null
                    file.delete()
                    files = Movies.list(context)
                    deleting = null
                }) { Text("刪除") }
            },
            dismissButton = { TextButton({ deleting = null }) { Text("取消") } },
        )
    }
}
