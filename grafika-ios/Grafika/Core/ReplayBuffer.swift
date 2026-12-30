import AVFoundation
import VideoToolbox

/// 只保留最近幾秒的排隊隊伍。第一個一定是完整畫面，所以隨時可以拿去存檔。
/// 相當於原版的 CircularEncoderBuffer。
struct ReplayQueue<Item> {
    struct Entry { let time: Double; let isKey: Bool; let item: Item }

    let seconds: Double
    private(set) var entries: [Entry] = []

    init(seconds: Double) { self.seconds = seconds }

    var span: Double { entries.isEmpty ? 0 : entries[entries.count - 1].time - entries[0].time }

    mutating func append(_ item: Item, time: Double, isKey: Bool) {
        // 中間斷掉（例如 App 到背景再回來），前面的就不要了
        if let last = entries.last, time - last.time > 1 { entries.removeAll() }
        if entries.isEmpty, !isKey { return }
        entries.append(Entry(time: time, isKey: isKey, item: item))
        // 丟掉最舊的一段（到下一張完整畫面為止），但剩下的不能少於指定秒數
        while let next = entries.dropFirst().firstIndex(where: \.isKey), time - entries[next].time >= seconds {
            entries.removeFirst(next)
        }
    }

    mutating func removeAll() { entries.removeAll() }
}

/// 邊壓縮邊放進隊伍，需要時才寫成檔案。相當於原版的 CircularEncoder。
final class ReplayRecorder: @unchecked Sendable {
    private let lock = NSLock()
    private var queue: ReplayQueue<CMSampleBuffer>
    private var session: VTCompressionSession?

    init(seconds: Double) {
        queue = ReplayQueue(seconds: seconds)
    }

    deinit { if let session { VTCompressionSessionInvalidate(session) } }

    var span: Double { lock.withLock { queue.span } }

    /// 只能從同一個執行緒呼叫（相機的執行緒）。
    func append(_ buffer: CVPixelBuffer, at time: CMTime) {
        if session == nil { session = makeSession(for: buffer) }
        guard let session else { return }
        let status = VTCompressionSessionEncodeFrame(session, imageBuffer: buffer, presentationTimeStamp: time, duration: .invalid,
                                                     frameProperties: nil, infoFlagsOut: nil) { [weak self] status, _, sample in
            guard status == noErr, let sample else { return }
            self?.store(sample)
        }
        if status != noErr {   // App 到背景再回來時，壓縮器會失效，重做一個
            VTCompressionSessionInvalidate(session)
            self.session = nil
            clear()
        }
    }

    func clear() { lock.withLock { queue.removeAll() } }

    private func store(_ sample: CMSampleBuffer) {
        let attachments = CMSampleBufferGetSampleAttachmentsArray(sample, createIfNecessary: false) as? [[CFString: Any]]
        let isKey = !(attachments?.first?[kCMSampleAttachmentKey_NotSync] as? Bool ?? false)
        let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        lock.withLock { queue.append(sample, time: time, isKey: isKey) }
    }

    private func makeSession(for buffer: CVPixelBuffer) -> VTCompressionSession? {
        var made: VTCompressionSession?
        VTCompressionSessionCreate(allocator: nil, width: Int32(CVPixelBufferGetWidth(buffer)),
                                   height: Int32(CVPixelBufferGetHeight(buffer)), codecType: kCMVideoCodecType_H264,
                                   encoderSpecification: nil, imageBufferAttributes: nil, compressedDataAllocator: nil,
                                   outputCallback: nil, refcon: nil, compressionSessionOut: &made)
        guard let made else { return nil }
        VTSessionSetProperty(made, key: kVTCompressionPropertyKey_RealTime, value: kCFBooleanTrue)
        VTSessionSetProperty(made, key: kVTCompressionPropertyKey_AllowFrameReordering, value: kCFBooleanFalse)
        VTSessionSetProperty(made, key: kVTCompressionPropertyKey_AverageBitRate, value: 6_000_000 as CFNumber)
        VTSessionSetProperty(made, key: kVTCompressionPropertyKey_MaxKeyFrameIntervalDuration, value: 1 as CFNumber)
        return made
    }

    /// 把現在手上的畫面寫成檔案。已經壓縮過，所以直接寫入，不必重新壓縮。
    func save(to url: URL) async -> Bool {
        let samples = lock.withLock { queue.entries.map(\.item) }
        guard let first = samples.first, let format = CMSampleBufferGetFormatDescription(first),
              let writer = try? AVAssetWriter(outputURL: url, fileType: .mp4) else { return false }
        let input = AVAssetWriterInput(mediaType: .video, outputSettings: nil, sourceFormatHint: format)
        writer.add(input)
        guard writer.startWriting() else { return false }
        writer.startSession(atSourceTime: CMSampleBufferGetPresentationTimeStamp(first))
        for sample in samples {
            while !input.isReadyForMoreMediaData, writer.status == .writing { try? await Task.sleep(for: .milliseconds(2)) }
            guard input.append(sample) else { break }
        }
        if writer.status == .writing {
            input.markAsFinished()
            await writer.finishWriting()
        }
        if writer.status == .completed { return true }
        try? FileManager.default.removeItem(at: url)
        return false
    }
}
