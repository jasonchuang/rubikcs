import AVFoundation
import Metal
import SwiftUI
import simd

/// App 自己畫出來的兩支示範影片。第一次用到時才製作。
enum SampleMovies {
    /// 八個格子輪流亮。前 8 張每秒 8 張，接著每秒 16 張，最後每秒 30 張，和原版相同。
    static func makeEightRects(at url: URL) async -> Bool {
        let times = (0..<32).map { (i: Int) -> Double in
            if i < 8 { return Double(i) / 8 }
            if i < 16 { return 1 + Double(i - 8) / 16 }
            return 1.5 + Double(i - 16) / 30
        }
        return await make(at: url, times: times) { index, encoder in
            let i = index % 8
            let column = Float(i < 4 ? i : 7 - i), y: Float = i < 4 ? 0.5 : -0.5
            Gfx.shared?.drawTriangles(
                BouncingScene.rectangle(SIMD2(0, 0), SIMD2(1, 1), SIMD3(0, 0.53, 0))
                    + BouncingScene.rectangle(SIMD2(column * 0.5 - 0.75, y), SIMD2(0.25, 0.5), SIMD3(0.93, 0.2, 0.73)), on: encoder)
        }
    }

    /// 六條橫桿用不同速度左右滑。
    static func makeSliders(at url: URL) async -> Bool {
        await make(at: url, times: (0..<120).map { Double($0) / 30 }) { index, encoder in
            var shapes = BouncingScene.rectangle(SIMD2(0, 0), SIMD2(1, 1), SIMD3(0.10, 0.12, 0.2))
            for bar in 0..<6 {
                // 每條在 4 秒內來回整數次，重播時才接得起來
                let x = BouncingScene.bounce(Double(index) / 30 * Double(bar + 1)) * 0.8
                let mix = Float(bar) / 5
                let y = 0.83 - Float(bar) * 0.332
                let color = SIMD3<Float>(1 - mix * 0.7, 0.55, 0.3 + mix * 0.7)
                shapes += BouncingScene.rectangle(SIMD2(x, y), SIMD2(0.2, 0.12), color)
            }
            Gfx.shared?.drawTriangles(shapes, on: encoder)
        }
    }

    private static func make(at url: URL, times: [Double], draw: (Int, MTLRenderCommandEncoder) -> Void) async -> Bool {
        let pool = PicturePool(width: 640, height: 480)
        guard let gfx = Gfx.shared, let writer = try? MovieWriter(url: url, width: 640, height: 480, live: false) else { return false }
        for (index, time) in times.enumerated() {
            guard let picture = gfx.render(into: pool, draw: { draw(index, $0) }) else { break }
            writer.append(picture.buffer, at: CMTime(seconds: time, preferredTimescale: 90_000))
        }
        return await writer.finish() != nil
    }

    /// 回傳兩支影片的位置，沒有的話先製作。
    static func prepare() async -> [URL]? {
        let folder = URL.cachesDirectory
        let rects = folder.appending(path: "eight-rects.mp4"), sliders = folder.appending(path: "sliders.mp4")
        let exists = { (url: URL) in FileManager.default.fileExists(atPath: url.path) }
        if !exists(rects) { guard await makeEightRects(at: rects) else { return nil } }
        if !exists(sliders) { guard await makeSliders(at: sliders) else { return nil } }
        return [rects, sliders]
    }
}

/// 一支不斷重播的影片。每次更新螢幕時，向它要現在該顯示的那張。
@MainActor
private final class LoopingMovie {
    private let player: AVPlayer
    private let output = AVPlayerItemVideoOutput(pixelBufferAttributes: [
        kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
        kCVPixelBufferMetalCompatibilityKey as String: true,
    ])
    private var picture: Picture?
    private var loop: NSObjectProtocol?

    init(url: URL) {
        let item = AVPlayerItem(url: url)
        item.add(output)
        player = AVPlayer(playerItem: item)
        player.actionAtItemEnd = .none
        player.isMuted = true
        loop = NotificationCenter.default.addObserver(forName: AVPlayerItem.didPlayToEndTimeNotification, object: item, queue: .main) { [player] _ in
            player.seek(to: .zero, toleranceBefore: .zero, toleranceAfter: .zero)
        }
    }

    deinit { if let loop { NotificationCenter.default.removeObserver(loop) } }

    func setRate(_ rate: Float) { player.rate = rate }

    func current() -> Picture? {
        let time = output.itemTime(forHostTime: CACurrentMediaTime())
        if output.hasNewPixelBuffer(forItemTime: time),
           let buffer = output.copyPixelBuffer(forItemTime: time, itemTimeForDisplay: nil) {
            picture = Gfx.shared?.picture(from: buffer)
        }
        return picture
    }
}

@MainActor
private final class DoublePlayModel: ObservableObject {
    enum State { case preparing, ready, failed }
    @Published var state = State.preparing
    @Published var rates: [Float] = [1, 1] { didSet { applyRates() } }
    @Published var isPlaying = true { didSet { applyRates() } }
    private(set) var movies: [LoopingMovie] = []

    func prepare() async {
        if movies.isEmpty {
            let urls = await Task.detached { await SampleMovies.prepare() }.value
            guard let urls else { return state = .failed }
            movies = urls.map { LoopingMovie(url: $0) }
            state = .ready
        }
        applyRates()
    }

    func pause() { movies.forEach { $0.setRate(0) } }

    func applyRates() {
        for (movie, rate) in zip(movies, rates) { movie.setRate(isPlaying ? rate : 0) }
    }
}

struct DoublePlayView: View {
    @StateObject private var model = DoublePlayModel()
    @Environment(\.scenePhase) private var phase

    var body: some View {
        ExampleScreen(example: .doublePlay) {
            switch model.state {
            case .preparing:
                ProgressView("正在畫示範影片…").tint(.white).foregroundStyle(.white)
            case .failed:
                Text("示範影片沒有做成功，請離開這一頁再試一次。").foregroundStyle(.white)
            case .ready:
                MetalCanvas { encoder, aspect in
                    let pictures = model.movies.map { $0.current() }
                    for (index, picture) in pictures.enumerated() {
                        guard let picture else { continue }
                        // 每支佔一半高度，留一點邊
                        let place = simd_float4x4.translation(0, index == 0 ? 0.5 : -0.5) * simd_float4x4.scale(0.94, 0.47)
                        Gfx.shared?.draw(picture, with: QuadUniforms(transform: place * simd_float4x4.fit(picture.aspect, in: aspect * 2)), on: encoder)
                    }
                    return pictures.compactMap { $0 }
                }
            }
        } controls: {
            speed("上面", $model.rates[0])
            speed("下面", $model.rates[1])
            Button {
                model.isPlaying.toggle()
            } label: {
                Label(model.isPlaying ? "暫停" : "播放", systemImage: model.isPlaying ? "pause.fill" : "play.fill")
                    .frame(maxWidth: .infinity)
            }
            .buttonStyle(.borderedProminent)
            .controlSize(.large)
        }
        .task { await model.prepare() }
        .onDisappear { model.pause() }
        .onChange(of: phase) { if phase == .active { model.applyRates() } }
    }

    private func speed(_ name: String, _ rate: Binding<Float>) -> some View {
        HStack {
            Text(name)
            Picker("\(name)的速度", selection: rate) {
                Text("半速").tag(Float(0.5))
                Text("原速").tag(Float(1))
                Text("兩倍").tag(Float(2))
            }
            .pickerStyle(.segmented)
        }
    }
}
