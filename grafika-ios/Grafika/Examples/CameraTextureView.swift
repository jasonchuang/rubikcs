import SwiftUI
import simd

@MainActor
private final class CameraTextureModel: ObservableObject {
    let latest = LatestPicture(nil)
    let camera: Camera

    init() {
        let latest = self.latest
        camera = Camera { buffer, _ in latest.value = Gfx.shared?.picture(from: buffer) }
    }
}

struct CameraTextureView: View {
    @StateObject private var model = CameraTextureModel()
    @State private var size: Float = 0.6
    @State private var degrees: Float = 15
    @State private var zoom: Float = 1
    @State private var center = SIMD2<Float>(0, 0)      // -1 到 1，(0, 0) 是正中間

    var body: some View {
        ExampleScreen(example: .cameraTexture) {
            GeometryReader { space in
                ZStack {
                    canvas.gesture(DragGesture(minimumDistance: 0).onChanged { touch in
                        center = SIMD2(Float(touch.location.x / space.size.width) * 2 - 1,
                                       1 - Float(touch.location.y / space.size.height) * 2)
                    })
                    CameraNotice(camera: model.camera)
                }
            }
        } controls: {
            Text("點一下或拖動畫面，紙就會移到那裡。").font(.callout)
            slider("大小", $size, 0.1...1.5)
            slider("旋轉", $degrees, -180...180)
            slider("拉近", $zoom, 1...6)
        }
        .onAppear { model.camera.start() }
        .onDisappear { model.camera.stop() }
    }

    private var canvas: some View {
        MetalCanvas { encoder, aspect in
            guard let picture = model.latest.value else { return [] }
            // 從右往左讀：先決定紙的大小，再旋轉、移動，最後配合螢幕比例
            let transform = simd_float4x4.scale(1 / aspect, 1)
                * simd_float4x4.translation(center.x * aspect, center.y)
                * simd_float4x4.rotation(-degrees * .pi / 180, axis: SIMD3(0, 0, 1))
                * simd_float4x4.scale(size * picture.aspect, size)
            let part = 1 / zoom
            let crop = SIMD4<Float>((1 - part) / 2, (1 - part) / 2, part, part)
            Gfx.shared?.draw(picture, with: QuadUniforms(transform: transform, crop: crop), on: encoder)
            return [picture]
        }
    }

    private func slider(_ name: String, _ value: Binding<Float>, _ range: ClosedRange<Float>) -> some View {
        HStack {
            Text(name)
            Slider(value: value, in: range).accessibilityLabel(name)
        }
    }
}
