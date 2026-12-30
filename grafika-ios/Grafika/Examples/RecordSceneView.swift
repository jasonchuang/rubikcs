import AVFoundation
import Metal
import SwiftUI
import simd

/// 轉動的三角形、彈來彈去的方塊，加上四邊的框。
enum BouncingScene {
    static let width = 720, height = 1280

    static func draw(at time: Double, on encoder: MTLRenderCommandEncoder) {
        guard let gfx = Gfx.shared else { return }
        let tall = Float(height) / Float(width)             // 左右是 -1 到 1，上下是 -tall 到 tall
        let view = simd_float4x4.scale(1, 1 / tall)

        let frame: [(SIMD2<Float>, SIMD2<Float>, SIMD3<Float>)] = [
            (SIMD2(-0.97, 0), SIMD2(0.03, tall), SIMD3(0.9, 0.3, 0.25)), (SIMD2(0.97, 0), SIMD2(0.03, tall), SIMD3(0.25, 0.7, 0.4)),
            (SIMD2(0, tall - 0.03), SIMD2(1, 0.03), SIMD3(0.25, 0.5, 0.95)), (SIMD2(0, 0.03 - tall), SIMD2(1, 0.03), SIMD3(0.95, 0.8, 0.2)),
        ]
        let box = SIMD2(bounce(time * 0.9) * 0.79, bounce(time * 0.7 + 0.5) * (tall - 0.21))
        gfx.drawTriangles(frame.flatMap { rectangle($0, $1, $2) }, SolidUniforms(transform: view), on: encoder)
        gfx.drawTriangles(Mesh.triangle([SIMD2(0, 0.6), SIMD2(-0.52, -0.3), SIMD2(0.52, -0.3)]),
                          SolidUniforms(transform: view * simd_float4x4.rotation(Float(time.truncatingRemainder(dividingBy: 8) / 8 * 2 * .pi),
                                                                    axis: SIMD3(0, 0, 1))), on: encoder)
        gfx.drawTriangles(rectangle(box, SIMD2(0.15, 0.15), SIMD3(1, 1, 1)), SolidUniforms(transform: view), on: encoder)
    }

    /// 在 -1 和 1 之間來回，碰到邊就折返。
    static func bounce(_ t: Double) -> Float {
        let phase = t.truncatingRemainder(dividingBy: 4)
        return Float(phase < 2 ? phase - 1 : 3 - phase)
    }

    static func rectangle(_ center: SIMD2<Float>, _ half: SIMD2<Float>, _ color: SIMD3<Float>) -> [SolidVertex] {
        let l = center.x - half.x, r = center.x + half.x, b = center.y - half.y, t = center.y + half.y
        return [(l, t), (r, b), (r, t), (l, t), (l, b), (r, b)].map { SolidVertex($0.0, $0.1, color: color) }
    }
}

@MainActor
private final class RecordSceneModel: ObservableObject {
    let latest = LatestPicture(nil)
    let recorder = Recorder()
    private let pool = PicturePool(width: BouncingScene.width, height: BouncingScene.height)
    private let start = CACurrentMediaTime()
    private var frame = 0

    /// 畫一次，交給螢幕；每兩張給影片一張。
    func nextFrame() -> Picture? {
        let now = CACurrentMediaTime()
        guard let picture = Gfx.shared?.render(into: pool, draw: { BouncingScene.draw(at: now - start, on: $0) }) else { return nil }
        latest.value = picture
        if frame % 2 == 0 { recorder.append(picture, at: CMTime(seconds: now, preferredTimescale: 90_000)) }
        frame += 1
        return picture
    }
}

struct RecordSceneView: View {
    @StateObject private var model = RecordSceneModel()

    var body: some View {
        ExampleScreen(example: .recordScene) {
            MetalCanvas { encoder, aspect in
                guard let picture = model.nextFrame() else { return [] }
                Gfx.shared?.draw(picture, with: QuadUniforms(transform: .fit(picture.aspect, in: aspect)), on: encoder)
                return [picture]
            }
        } controls: {
            RecordButton(recorder: model.recorder, name: "動畫", latest: model.latest)
        }
    }
}
