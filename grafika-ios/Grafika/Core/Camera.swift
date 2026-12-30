import AVFoundation
import SwiftUI

/// 相機畫面來源。每張畫面在背景執行緒交給 `onFrame`。
/// 沒有鏡頭的地方（例如 Mac 上的模擬器）會改送會動的假畫面，方便測試。
final class Camera: NSObject, ObservableObject, AVCaptureVideoDataOutputSampleBufferDelegate {
    enum State { case idle, running, simulated, denied, failed }

    @Published private(set) var state = State.idle
    @Published private(set) var usesFront = false

    private let onFrame: @Sendable (CVPixelBuffer, CMTime) -> Void
    private let queue = DispatchQueue(label: "camera")
    private let session = AVCaptureSession()
    private let output = AVCaptureVideoDataOutput()
    // 下面三個只在 queue 上使用
    private var wantsRunning = false
    private var testTimer: DispatchSourceTimer?
    private let testPool = PicturePool(width: 720, height: 1280)

    init(onFrame: @escaping @Sendable (CVPixelBuffer, CMTime) -> Void) {
        self.onFrame = onFrame
    }

    func start() {
        let front = usesFront
        queue.async { [self] in
            wantsRunning = true
            guard AVCaptureDevice.default(for: .video) != nil else { return startTestFrames() }
            switch AVCaptureDevice.authorizationStatus(for: .video) {
            case .authorized:
                run(front: front)
            case .notDetermined:
                AVCaptureDevice.requestAccess(for: .video) { granted in
                    self.queue.async {
                        guard self.wantsRunning else { return }
                        granted ? self.run(front: front) : self.report(.denied)
                    }
                }
            default:
                report(.denied)
            }
        }
    }

    func stop() {
        queue.async { [self] in
            wantsRunning = false
            testTimer?.cancel()
            testTimer = nil
            if session.isRunning { session.stopRunning() }
        }
    }

    func flip() {
        usesFront.toggle()
        start()
    }

    private func report(_ new: State) {
        DispatchQueue.main.async { self.state = new }
    }

    private func run(front: Bool) {
        session.beginConfiguration()
        session.inputs.forEach(session.removeInput)
        if session.canSetSessionPreset(.hd1280x720) { session.sessionPreset = .hd1280x720 }
        guard let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: front ? .front : .back),
              let input = try? AVCaptureDeviceInput(device: device), session.canAddInput(input) else {
            session.commitConfiguration()
            return report(.failed)
        }
        session.addInput(input)
        if session.outputs.isEmpty, session.canAddOutput(output) {
            output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
            output.alwaysDiscardsLateVideoFrames = true
            output.setSampleBufferDelegate(self, queue: queue)
            session.addOutput(output)
        }
        if let connection = output.connection(with: .video) {
            // 感光元件是橫的，轉 90 度變成直的
            if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
            if connection.isVideoMirroringSupported {
                connection.automaticallyAdjustsVideoMirroring = false
                connection.isVideoMirrored = front
            }
        }
        session.commitConfiguration()
        if !session.isRunning { session.startRunning() }
        report(.running)
    }

    func captureOutput(_ output: AVCaptureOutput, didOutput sample: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard let buffer = CMSampleBufferGetImageBuffer(sample) else { return }
        onFrame(buffer, CMSampleBufferGetPresentationTimeStamp(sample))
    }

    // MARK: 假畫面

    private func startTestFrames() {
        report(.simulated)
        guard testTimer == nil else { return }
        var frame = 0
        let timer = DispatchSource.makeTimerSource(queue: queue)
        timer.schedule(deadline: .now(), repeating: 1.0 / 30)
        timer.setEventHandler { [weak self] in
            guard let self, let buffer = self.testPool.next() else { return }
            TestFrame.paint(frame, into: buffer)
            frame += 1
            self.onFrame(buffer, CMClockGetTime(CMClockGetHostTimeClock()))
        }
        timer.resume()
        testTimer = timer
    }
}

enum TestFrame {
    /// 條紋、色塊和一顆會動的球，方便看出濾鏡效果與方向。
    static func paint(_ frame: Int, into buffer: CVPixelBuffer) {
        CVPixelBufferLockBaseAddress(buffer, [])
        defer { CVPixelBufferUnlockBaseAddress(buffer, []) }
        let width = CVPixelBufferGetWidth(buffer), height = CVPixelBufferGetHeight(buffer)
        guard let context = CGContext(data: CVPixelBufferGetBaseAddress(buffer), width: width, height: height,
                                      bitsPerComponent: 8, bytesPerRow: CVPixelBufferGetBytesPerRow(buffer),
                                      space: CGColorSpaceCreateDeviceRGB(),
                                      bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
        else { return }
        let w = CGFloat(width), h = CGFloat(height)
        let colors: [(CGFloat, CGFloat, CGFloat)] = [(0.86, 0.24, 0.2), (0.95, 0.6, 0.15), (0.95, 0.85, 0.3),
                                                     (0.25, 0.65, 0.35), (0.2, 0.45, 0.85), (0.55, 0.35, 0.75)]
        for (i, c) in colors.enumerated() {
            context.setFillColor(red: c.0, green: c.1, blue: c.2, alpha: 1)
            context.fill(CGRect(x: 0, y: CGFloat(i) * h / 6, width: w, height: h / 6 + 1))
        }
        let t = Double(frame) / 30
        context.setFillColor(gray: 1, alpha: 1)
        context.fillEllipse(in: CGRect(x: w * (0.5 + 0.3 * cos(t)) - 110, y: h * (0.5 + 0.3 * sin(t * 1.3)) - 110, width: 220, height: 220))
        context.setFillColor(gray: 0.1, alpha: 1)
        context.fill(CGRect(x: w * 0.1, y: h * 0.08, width: w * 0.3, height: h * 0.06))   // 只在左下，用來看方向
    }
}

/// 相機沒辦法用的時候，蓋在畫面上的說明。
struct CameraNotice: View {
    @ObservedObject var camera: Camera

    var body: some View {
        switch camera.state {
        case .idle, .running:
            EmptyView()
        case .simulated:
            Text("這裡沒有鏡頭，顯示的是測試畫面")
                .font(.footnote).padding(8)
                .background(.black.opacity(0.6), in: .capsule).foregroundStyle(.white)
                .frame(maxHeight: .infinity, alignment: .top).padding()
                .allowsHitTesting(false)
        case .denied:
            VStack(spacing: 12) {
                Text("還沒有允許使用相機").font(.headline)
                if let settings = URL(string: UIApplication.openSettingsURLString) {
                    Link("到「設定」打開", destination: settings).buttonStyle(.borderedProminent)
                }
            }
            .foregroundStyle(.white)
        case .failed:
            Text("相機打不開，請關掉其他正在用相機的 App 再試一次。").foregroundStyle(.white).padding()
        }
    }
}
