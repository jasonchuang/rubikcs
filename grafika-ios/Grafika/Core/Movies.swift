import AVFoundation

/// 影片檔的位置。
enum Movies {
    static var folder: URL { URL.documentsDirectory }

    static func newURL(_ name: String) -> URL {
        let formatter = DateFormatter()
        formatter.locale = Locale(identifier: "en_US_POSIX")
        formatter.dateFormat = "MM-dd HH.mm.ss"
        return folder.appending(path: "\(name) \(formatter.string(from: .now)).mp4")
    }

    /// 新的在前面。
    static func all() -> [URL] {
        let files = (try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.creationDateKey])) ?? []
        func date(_ url: URL) -> Date { (try? url.resourceValues(forKeys: [.creationDateKey]).creationDate) ?? .distantPast }
        return files.filter { $0.pathExtension == "mp4" }.sorted { date($0) > date($1) }
    }
}

/// 把一張張畫面壓縮成 mp4。相當於原版的 TextureMovieEncoder。
/// `append` 和 `finish` 可以在不同執行緒呼叫。
final class MovieWriter: @unchecked Sendable {
    private let lock = NSLock()
    private let url: URL
    private let writer: AVAssetWriter
    private let input: AVAssetWriterInput
    private let adaptor: AVAssetWriterInputPixelBufferAdaptor
    private let live: Bool
    private var frames = 0
    private var finished = false

    /// - Parameter live: 即時錄影時，來不及寫就跳過；不是即時就等到能寫為止。
    init(url: URL, width: Int, height: Int, live: Bool = true) throws {
        self.url = url
        self.live = live
        try? FileManager.default.removeItem(at: url)
        writer = try AVAssetWriter(outputURL: url, fileType: .mp4)
        input = AVAssetWriterInput(mediaType: .video, outputSettings: [
            AVVideoCodecKey: AVVideoCodecType.h264,
            AVVideoWidthKey: width,
            AVVideoHeightKey: height,
        ])
        input.expectsMediaDataInRealTime = live
        adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: input, sourcePixelBufferAttributes: nil)
        writer.add(input)
        guard writer.startWriting() else { throw writer.error ?? CocoaError(.fileWriteUnknown) }
    }

    func append(_ buffer: CVPixelBuffer, at time: CMTime) {
        lock.withLock {
            guard !finished, writer.status == .writing else { return }
            if frames == 0 { writer.startSession(atSourceTime: time) }
            while !live, !input.isReadyForMoreMediaData, writer.status == .writing { usleep(2000) }
            if input.isReadyForMoreMediaData, adaptor.append(buffer, withPresentationTime: time) { frames += 1 }
        }
    }

    /// 成功時回傳檔案位置。一張畫面都沒有，或寫入失敗，就回傳 nil。
    func finish() async -> URL? {
        let hasFrames = lock.withLock { () -> Bool in
            finished = true
            guard frames > 0, writer.status == .writing else { return false }
            input.markAsFinished()
            return true
        }
        if hasFrames {
            await writer.finishWriting()
            if writer.status == .completed { return url }
        } else if writer.status == .writing {
            writer.cancelWriting()
        }
        try? FileManager.default.removeItem(at: url)
        return nil
    }
}

/// 錄影按鈕背後的狀態。畫面從任何執行緒丟進來，沒在錄就忽略。
@MainActor
final class Recorder: ObservableObject {
    @Published private(set) var isRecording = false
    @Published var message: String?
    /// 背景執行緒也要拿得到正在使用的 writer。
    private let writer = Shared<MovieWriter?>(nil)

    nonisolated func append(_ picture: Picture, at time: CMTime) {
        writer.value?.append(picture.buffer, at: time)
    }

    func start(name: String, width: Int, height: Int) {
        guard !isRecording else { return }
        do {
            writer.value = try MovieWriter(url: Movies.newURL(name), width: width, height: height)
            isRecording = true
            message = nil
        } catch {
            message = "沒辦法開始錄影：\(error.localizedDescription)"
        }
    }

    func stop() {
        guard let finishing = writer.value else { return }
        writer.value = nil
        isRecording = false
        Task { message = await finishing.finish() == nil ? "這段沒有存成功" : "已存到「我的影片」" }
    }
}
