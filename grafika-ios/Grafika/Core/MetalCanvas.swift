import MetalKit
import SwiftUI

/// 每次螢幕更新就呼叫一次 `draw`。回傳用到的圖，晶片畫完前會幫你留著。
struct MetalCanvas: UIViewRepresentable {
    typealias Draw = @MainActor (_ encoder: MTLRenderCommandEncoder, _ aspect: Float) -> [Picture]
    var depth = false
    let draw: Draw

    func makeCoordinator() -> Coordinator { Coordinator(draw: draw) }

    func makeUIView(context: Context) -> MTKView {
        let view = MTKView(frame: .zero, device: Gfx.shared?.device)
        view.colorPixelFormat = Gfx.pixelFormat
        if depth { view.depthStencilPixelFormat = .depth32Float }
        view.clearColor = MTLClearColor(red: 0.07, green: 0.08, blue: 0.10, alpha: 1)
        view.preferredFramesPerSecond = 60
        view.delegate = context.coordinator
        return view
    }

    func updateUIView(_ view: MTKView, context: Context) {
        context.coordinator.draw = draw
    }

    @MainActor final class Coordinator: NSObject, MTKViewDelegate {
        var draw: Draw
        init(draw: @escaping Draw) { self.draw = draw }

        func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {}

        func draw(in view: MTKView) {
            guard view.drawableSize.width > 0, view.drawableSize.height > 0,
                  let gfx = Gfx.shared,
                  let pass = view.currentRenderPassDescriptor,
                  let drawable = view.currentDrawable,
                  let commands = gfx.queue.makeCommandBuffer(),
                  let encoder = commands.makeRenderCommandEncoder(descriptor: pass) else { return }
            let used = draw(encoder, Float(view.drawableSize.width / view.drawableSize.height))
            encoder.endEncoding()
            commands.present(drawable)
            commands.addCompletedHandler { _ in withExtendedLifetime(used) {} }
            commands.commit()
        }
    }
}

/// 在兩個執行緒之間安全地共用一個值。
final class Shared<Value>: @unchecked Sendable {
    private let lock = NSLock()
    private var stored: Value
    init(_ value: Value) { stored = value }

    var value: Value {
        get { lock.withLock { stored } }
        set { lock.withLock { stored = newValue } }
    }
}

/// 背景執行緒放進「最新的一張」，畫面更新時拿去顯示。
typealias LatestPicture = Shared<Picture?>

/// 把最新的一張完整顯示出來。
struct PictureView: View {
    let latest: LatestPicture

    var body: some View {
        MetalCanvas { encoder, aspect in
            guard let gfx = Gfx.shared, let picture = latest.value else { return [] }
            gfx.draw(picture, with: QuadUniforms(transform: .fit(picture.aspect, in: aspect)), on: encoder)
            return [picture]
        }
    }
}
