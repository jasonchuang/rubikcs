package io.github.jasonchuang.grafika

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.drag
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Paint
import androidx.compose.ui.graphics.VertexMode
import androidx.compose.ui.graphics.Vertices
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlin.math.cos
import kotlin.math.sin

private val stage = Color(0xFF15181E)
private val corners = listOf(Color(0xFFFF5252), Color(0xFF69F0AE), Color(0xFF448AFF), Color(0xFFFFD740))

/** 座標用 0 到 100：左上角是 (0, 0)，右下角是 (100, 100)。 */
private val startPoints = listOf(Offset(50f, 15f), Offset(15f, 80f), Offset(85f, 80f))
private val squarePoints = listOf(Offset(20f, 20f), Offset(80f, 20f), Offset(80f, 80f), Offset(20f, 80f))

@Composable
fun TriangleScreen() {
    var mode by remember { mutableIntStateOf(0) }
    var edges by remember { mutableStateOf(true) }
    var apart by remember { mutableFloatStateOf(0f) }
    var turnX by remember { mutableFloatStateOf(0.5f) }
    var turnY by remember { mutableFloatStateOf(0.7f) }
    val points = remember { mutableStateListOf<Offset>().apply { addAll(startPoints) } }
    val measurer = rememberTextMeasurer()

    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        listOf("三角形", "正方形", "方塊").forEachIndexed { i, name ->
            FilterChip(mode == i, { mode = i }, { Text(name) })
        }
    }

    Canvas(
        Modifier.fillMaxWidth().aspectRatio(1f).clip(RoundedCornerShape(16.dp)).background(stage)
            .testTag("stage")
            .pointerInput(mode) {
                when (mode) {
                    0 -> awaitEachGesture {
                        // 抓離手指最近的頂點
                        val down = awaitFirstDown()
                        val scale = size.width / 100f
                        val i = points.indices.minBy { (points[it] * scale - down.position).getDistance() }
                        fun move(p: Offset) {
                            points[i] = Offset(
                                (p.x / scale).coerceIn(3f, 97f),
                                (p.y / scale).coerceIn(3f, 97f),
                            )
                        }
                        down.consume()
                        move(down.position)
                        drag(down.id) { it.consume(); move(it.position) }
                    }
                    2 -> detectDragGestures { change, delta ->
                        change.consume()
                        turnY += delta.x / 200f
                        turnX -= delta.y / 200f
                    }
                }
            }
    ) {
        val scale = size.width / 100f
        when (mode) {
            0 -> {
                drawTriangles(points.map { it * scale }, corners.take(3), edges)
                points.forEachIndexed { i, p ->
                    drawCircle(Color.White, 9.dp.toPx(), p * scale)
                    drawCircle(corners[i], 7.dp.toPx(), p * scale)
                    val label = measurer.measure(
                        "(${p.x.toInt()}, ${p.y.toInt()})",
                        TextStyle(Color.White, 14.sp),
                    )
                    val x = (p.x * scale - label.size.width / 2f).coerceIn(0f, size.width - label.size.width)
                    val above = if (p.y < 12) false else p.y < 50 || p.y > 85 // 盡量放在三角形外面
                    val y = p.y * scale + (if (above) -34 else 12).dp.toPx()
                    drawText(label, topLeft = Offset(x, y))
                }
            }
            1 -> {
                val order = listOf(0, 1, 2, 0, 2, 3) // 兩個三角形，共用 0 和 2 這條邊
                drawTriangles(order.map { squarePoints[it] * scale }, order.map { corners[it] }, edges)
            }
            else -> drawCube(turnX, turnY, apart, edges)
        }
    }

    Text(
        when (mode) {
            0 -> "拖動三個圓點。每個圓點就是一個頂點，中間的顏色是顯示晶片自動混出來的。"
            1 -> "4 個頂點，2 個三角形。中間那條斜線就是接縫。"
            else -> "8 個角，6 面，12 個三角形。用手指轉動，再把它拆開看看。"
        }
    )
    if (mode == 2) LabeledSlider("拆開", apart, 0f..1f) { apart = it }
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Switch(edges, { edges = it })
        Text("顯示三角形的邊")
    }
}

/** 每三個座標畫一個三角形，每個頂點有自己的顏色。 */
private fun DrawScope.drawTriangles(positions: List<Offset>, colors: List<Color>, edges: Boolean) {
    val vertices = Vertices(VertexMode.Triangles, positions, positions, colors, positions.indices.toList())
    drawIntoCanvas { it.drawVertices(vertices, BlendMode.SrcOver, Paint()) }
    if (edges) positions.chunked(3).forEach { (a, b, c) ->
        drawLine(Color.White, a, b, 2.dp.toPx())
        drawLine(Color.White, b, c, 2.dp.toPx())
        drawLine(Color.White, c, a, 2.dp.toPx())
    }
}

private class P3(val x: Float, val y: Float, val z: Float) {
    operator fun plus(o: P3) = P3(x + o.x, y + o.y, z + o.z)
    operator fun times(k: Float) = P3(x * k, y * k, z * k)
}

/** 每一面：朝外的方向，和這一面的兩個邊的方向。 */
private val faces = listOf(
    Triple(P3(0f, 0f, 1f), P3(1f, 0f, 0f), P3(0f, 1f, 0f)) to Color(0xFF43A047),
    Triple(P3(0f, 0f, -1f), P3(-1f, 0f, 0f), P3(0f, 1f, 0f)) to Color(0xFF1E88E5),
    Triple(P3(1f, 0f, 0f), P3(0f, 0f, -1f), P3(0f, 1f, 0f)) to Color(0xFFE53935),
    Triple(P3(-1f, 0f, 0f), P3(0f, 0f, 1f), P3(0f, 1f, 0f)) to Color(0xFFFB8C00),
    Triple(P3(0f, 1f, 0f), P3(1f, 0f, 0f), P3(0f, 0f, -1f)) to Color(0xFFF5F5F5),
    Triple(P3(0f, -1f, 0f), P3(1f, 0f, 0f), P3(0f, 0f, 1f)) to Color(0xFFFDD835),
)

private fun DrawScope.drawCube(turnX: Float, turnY: Float, apart: Float, edges: Boolean) {
    fun turn(p: P3): P3 {
        val x = p.x * cos(turnY) + p.z * sin(turnY)
        val z = -p.x * sin(turnY) + p.z * cos(turnY)
        return P3(x, p.y * cos(turnX) + z * sin(turnX), -p.y * sin(turnX) + z * cos(turnX))
    }
    // 3D 變 2D：越遠的點越靠近中心，看起來就有遠近感
    fun project(p: P3): Offset {
        val k = size.width * 0.9f / (6f - p.z)
        return Offset(size.width / 2 + p.x * k, size.height / 2 - p.y * k)
    }
    faces.flatMap { (axes, color) ->
        val (n, u, v) = axes
        val a = n + u * -1f + v * -1f
        val b = n + u + v * -1f
        val c = n + u + v
        val d = n + u * -1f + v
        listOf(
            Triple(listOf(a, b, c), n * apart + (u + v * -1f) * (apart * 0.3f), color),
            Triple(listOf(a, c, d), n * apart + (u * -1f + v) * (apart * 0.3f), color),
        )
    }.map { (corners, move, color) ->
        corners.map { turn(it + move) } to color
    }.sortedBy { (p, _) ->
        p.sumOf { it.z.toDouble() } // 遠的先畫，近的才會蓋在上面
    }.forEach { (p, color) ->
        val flat = p.map(::project)
        // 頂點順時針代表背面，沒拆開時看不到，不用畫
        val area = (flat[1].x - flat[0].x) * (flat[2].y - flat[0].y) -
            (flat[2].x - flat[0].x) * (flat[1].y - flat[0].y)
        val back = area > 0
        if (!back || apart > 0.02f) {
            val k = if (back) 0.45f else 1f
            drawTriangles(flat, List(3) { Color(color.red * k, color.green * k, color.blue * k) }, edges)
        }
    }
}
