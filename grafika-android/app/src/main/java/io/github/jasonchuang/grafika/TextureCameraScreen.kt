package io.github.jasonchuang.grafika

import androidx.camera.compose.CameraXViewfinder
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.Preview
import androidx.camera.core.SurfaceRequest
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.lifecycle.awaitInstance
import androidx.camera.viewfinder.core.ImplementationMode
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.LocalLifecycleOwner
import kotlinx.coroutines.awaitCancellation

@Composable
fun TextureCameraScreen() = WithCamera { TextureCamera() }

/** 用後鏡頭；沒有後鏡頭就用前鏡頭，都沒有就回傳 null。 */
fun ProcessCameraProvider.anyCamera(): CameraSelector? =
    listOf(CameraSelector.DEFAULT_BACK_CAMERA, CameraSelector.DEFAULT_FRONT_CAMERA)
        .firstOrNull { hasCamera(it) }

@Composable
private fun TextureCamera() {
    val context = LocalContext.current
    val owner = LocalLifecycleOwner.current
    var size by remember { mutableFloatStateOf(0.6f) }
    var angle by remember { mutableFloatStateOf(0f) }
    var zoom by remember { mutableFloatStateOf(0f) }
    var center by remember { mutableStateOf(Offset(0.5f, 0.5f)) } // 佔畫面的比例
    var request by remember { mutableStateOf<SurfaceRequest?>(null) }
    var camera by remember { mutableStateOf<Camera?>(null) }
    var missing by remember { mutableStateOf(false) }

    LaunchedEffect(Unit) {
        val provider = ProcessCameraProvider.awaitInstance(context)
        val selector = provider.anyCamera()
        if (selector == null) {
            missing = true
            return@LaunchedEffect
        }
        val preview = Preview.Builder().build().apply { setSurfaceProvider { request = it } }
        try {
            provider.unbindAll()
            camera = provider.bindToLifecycle(owner, selector, preview)
            awaitCancellation()
        } finally {
            provider.unbind(preview)
        }
    }
    LaunchedEffect(camera, zoom) { camera?.cameraControl?.setLinearZoom(zoom) }

    Box(
        Modifier.fillMaxWidth().aspectRatio(3f / 4f).clip(RoundedCornerShape(16.dp))
            .background(Color(0xFF15181E))
    ) {
        request?.let {
            CameraXViewfinder(
                it,
                Modifier.fillMaxSize().graphicsLayer {
                    // 以前要自己算矩陣，現在就是這幾行
                    scaleX = size
                    scaleY = size
                    rotationZ = angle
                    translationX = (center.x - 0.5f) * this.size.width
                    translationY = (center.y - 0.5f) * this.size.height
                },
                // EMBEDDED 會把相機畫面當成貼圖，才能跟著旋轉和裁切
                implementationMode = ImplementationMode.EMBEDDED,
            )
        }
        // 蓋一層透明的接手指，點到相機畫面外面也算
        Box(
            Modifier.fillMaxSize().testTag("stage").pointerInput(Unit) {
                detectTapGestures { center = Offset(it.x / this.size.width, it.y / this.size.height) }
            }
        )
    }
    Text(if (missing) "這支手機找不到相機。" else "點一下黑色區域，相機畫面就會移過去。")
    LabeledSlider("大小", size, 0.1f..1f) { size = it }
    LabeledSlider("旋轉", angle, -180f..180f) { angle = it }
    LabeledSlider("變焦", zoom, 0f..1f) { zoom = it }
    TextButton({ size = 0.6f; angle = 0f; zoom = 0f; center = Offset(0.5f, 0.5f) }) { Text("全部還原") }
}
