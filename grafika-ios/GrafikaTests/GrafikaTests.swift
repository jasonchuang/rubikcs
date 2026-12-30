import AVFoundation
import XCTest
@testable import Grafika

final class ReplayQueueTests: XCTestCase {
    /// 每秒 10 張，每 10 張一張完整畫面。
    private func filled(_ seconds: Double) -> ReplayQueue<Int> {
        var queue = ReplayQueue<Int>(seconds: 7)
        for i in 0...Int(seconds * 10) { queue.append(i, time: Double(i) / 10, isKey: i % 10 == 0) }
        return queue
    }

    func testKeepsSevenToEightSecondsStartingOnKey() {
        for length in stride(from: 8.0, through: 30, by: 0.7) {
            let queue = filled(length)
            XCTAssertGreaterThanOrEqual(queue.span, 7)
            XCTAssertLessThan(queue.span, 8.05)
            XCTAssertTrue(queue.entries[0].isKey)
        }
    }

    func testKeepsEverythingWhileShort() {
        XCTAssertEqual(filled(5).entries.count, 51)
    }

    func testDropsOldPartAfterInterruption() {
        var queue = filled(5)
        queue.append(100, time: 60, isKey: false)
        XCTAssertTrue(queue.entries.isEmpty)
        queue.append(101, time: 60.1, isKey: true)
        XCTAssertEqual(queue.entries.map(\.item), [101])
    }
}

final class GraphicsTests: XCTestCase {
    private func gfx() throws -> Gfx { try XCTUnwrap(Gfx.shared, "這台機器沒有 Metal") }

    /// 左半黑、右半白的圖。
    private func halfAndHalf() throws -> CVPixelBuffer {
        let buffer = try XCTUnwrap(PicturePool(width: 64, height: 64).next())
        CVPixelBufferLockBaseAddress(buffer, [])
        let base = CVPixelBufferGetBaseAddress(buffer)!.assumingMemoryBound(to: UInt8.self)
        for y in 0..<64 { for x in 0..<64 { for c in 0..<4 {
            base[y * CVPixelBufferGetBytesPerRow(buffer) + x * 4 + c] = c == 3 || x >= 32 ? 255 : 0
        } } }
        CVPixelBufferUnlockBaseAddress(buffer, [])
        return buffer
    }

    private func pixel(_ buffer: CVPixelBuffer, _ x: Int, _ y: Int) -> [Int] {
        CVPixelBufferLockBaseAddress(buffer, .readOnly)
        defer { CVPixelBufferUnlockBaseAddress(buffer, .readOnly) }
        let base = CVPixelBufferGetBaseAddress(buffer)!.assumingMemoryBound(to: UInt8.self)
        let start = y * CVPixelBufferGetBytesPerRow(buffer) + x * 4
        return [Int(base[start + 2]), Int(base[start + 1]), Int(base[start])]   // 紅、綠、藍
    }

    private func apply(_ filter: Filter, split: Float = 0) throws -> CVPixelBuffer {
        let gfx = try gfx()
        let source = try XCTUnwrap(gfx.picture(from: halfAndHalf()))
        return try XCTUnwrap(gfx.render(into: PicturePool(width: 64, height: 64)) {
            gfx.draw(source, filter: filter, split: split, on: $0)
        }).buffer
    }

    func testFilters() throws {
        let plain = try apply(.none)
        XCTAssertEqual(pixel(plain, 5, 30), [0, 0, 0])
        XCTAssertEqual(pixel(plain, 60, 30), [255, 255, 255])

        // 邊緣：平坦的地方全黑，交界的白色那側是亮的
        let edges = try apply(.edges)
        XCTAssertEqual(pixel(edges, 60, 30), [0, 0, 0])
        XCTAssertEqual(pixel(edges, 32, 30), [255, 255, 255])

        // 模糊：交界變成灰色
        let blurred = pixel(try apply(.blur), 32, 30)[0]
        XCTAssertTrue((100...220).contains(blurred), "\(blurred)")

        // 浮雕：平坦的地方是 0.5 的灰（黑）
        XCTAssertEqual(pixel(try apply(.emboss), 5, 30)[0], 128, accuracy: 2)

        // 左半邊保留原圖
        XCTAssertEqual(pixel(try apply(.edges, split: 1), 32, 30), [255, 255, 255])
        XCTAssertEqual(pixel(try apply(.edges, split: 1), 60, 30), [255, 255, 255])
    }

    func testPictureIsNotFlipped() throws {
        let gfx = try gfx()
        let source = try XCTUnwrap(PicturePool(width: 720, height: 1280).next())
        TestFrame.paint(0, into: source)
        let result = try XCTUnwrap(gfx.render(into: PicturePool(width: 720, height: 1280)) {
            gfx.draw(gfx.picture(from: source)!, on: $0)
        }).buffer
        for (x, y) in [(150, 1140), (650, 1140), (20, 20), (700, 600)] {
            XCTAssertEqual(pixel(result, x, y), pixel(source, x, y), "\(x), \(y)")
        }
        XCTAssertLessThan(pixel(result, 150, 1140)[0], 60)   // 黑色方塊在左下
    }

    private func check(_ url: URL, seconds: ClosedRange<Double>, size: CGSize) async throws {
        let asset = AVURLAsset(url: url)
        let track = try await asset.loadTracks(withMediaType: .video).first
        let video = try XCTUnwrap(track)
        let (duration, natural) = try await (asset.load(.duration).seconds, video.load(.naturalSize))
        XCTAssertTrue(seconds.contains(duration), "長度 \(duration)")
        XCTAssertEqual(natural, size)
        // 真的解開第一張，確定不是空檔
        _ = try await AVAssetImageGenerator(asset: asset).image(at: .zero)
    }

    func testSampleMovies() async throws {
        _ = try gfx()
        let rects = URL.temporaryDirectory.appending(path: "rects.mp4")
        let sliders = URL.temporaryDirectory.appending(path: "sliders.mp4")
        let madeRects = await SampleMovies.makeEightRects(at: rects)
        let madeSliders = await SampleMovies.makeSliders(at: sliders)
        XCTAssertTrue(madeRects && madeSliders)
        try await check(rects, seconds: 1.9...2.2, size: CGSize(width: 640, height: 480))
        try await check(sliders, seconds: 3.9...4.1, size: CGSize(width: 640, height: 480))
    }

    func testReplaySavesTheLastSevenSeconds() async throws {
        let recorder = ReplayRecorder(seconds: 7)
        let pool = PicturePool(width: 360, height: 640)
        for frame in 0..<360 {      // 12 秒
            let buffer = try XCTUnwrap(pool.next())
            TestFrame.paint(frame, into: buffer)
            recorder.append(buffer, at: CMTime(value: CMTimeValue(frame), timescale: 30))
            if frame % 10 == 0 { try await Task.sleep(for: .milliseconds(30)) }
        }
        try await Task.sleep(for: .seconds(1))
        let url = URL.temporaryDirectory.appending(path: "replay-\(UUID()).mp4")
        let saved = await recorder.save(to: url)
        XCTAssertTrue(saved)
        try await check(url, seconds: 6.9...8.2, size: CGSize(width: 360, height: 640))
    }

    func testEmptyRecordingLeavesNoFile() async throws {
        let url = URL.temporaryDirectory.appending(path: "empty.mp4")
        let result = await (try MovieWriter(url: url, width: 64, height: 64)).finish()
        XCTAssertNil(result)
        XCTAssertFalse(FileManager.default.fileExists(atPath: url.path))
    }
}
