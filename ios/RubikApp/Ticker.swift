import AVFoundation
import WebKit

/// 替網頁播節拍聲。iPhone 開靜音時，WebKit 會把 Web Audio 一起關掉；節拍是使用者自己打開的，靜音時也要聽得到，
/// 所以改由這裡播。網頁照樣使用 AudioContext，但只支援節拍需要的部分：一個振盪器響一聲。
final class Ticker: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?
    private let queue = DispatchQueue(label: "tick", qos: .userInteractive)
    /// 以下只在 queue 上使用
    private var players: [Int: AVAudioPlayer] = [:]
    private var open = false

    /// 要在網頁自己的程式之前執行。App 真的準備好聲音之後，state 才會變成 running。
    static let shim = """
    (() => {
      const send = m => webkit.messageHandlers.tick.postMessage(m);
      const began = performance.now();
      let now = null;
      class Tick {
        constructor() { this.state = 'suspended'; this.destination = {}; now = this; }
        get currentTime() { return (performance.now() - began) / 1000; }
        resume() { if (this.state !== 'closed') { now = this; send('open'); } return Promise.resolve(); }
        close() { this.state = 'closed'; if (now === this) { now = null; send('close'); } return Promise.resolve(); }
        createOscillator() {
          return {frequency: {value: 440}, connect: n => n, stop() {}, start() { send({hz: Math.round(this.frequency.value)}); }};
        }
        createGain() {
          return {gain: {setValueAtTime() {}, exponentialRampToValueAtTime() {}}, connect: n => n};
        }
      }
      window.AudioContext = window.webkitAudioContext = Tick;
      window.tickReady = ok => { if (now) now.state = ok ? 'running' : 'suspended'; };
    })();
    """

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame else { return }
        if let body = message.body as? [String: Any], let hz = body["hz"] as? Int {
            queue.async { self.tick(hz) }
        } else if message.body as? String == "open" {
            queue.async { self.start() }
        } else {
            stop()
        }
    }

    func stop() { queue.async { self.finish() } }

    private func start() {
        let session = AVAudioSession.sharedInstance()
        var ok = false
        do {
            // playback 不受靜音開關影響；mixWithOthers 不打斷正在播的音樂
            try session.setCategory(.playback, options: .mixWithOthers)
            try session.setActive(true)
            // 每次重新準備：來電或切到背景後，舊的播放器可能沒有聲音
            players = [:]
            open = true
            ok = player(1500) != nil && player(950) != nil
        } catch {}
        DispatchQueue.main.async {
            self.webView?.callAsyncJavaScript("window.tickReady?.(ok)", arguments: ["ok": ok],
                                              in: nil, in: .page, completionHandler: nil)
        }
    }

    private func tick(_ hz: Int) {
        guard open, let p = player(hz) else { return }
        p.currentTime = 0
        p.play()
    }

    private func finish() {
        guard open else { return }
        open = false
        players.values.forEach { $0.stop() }
        // 語音說明仍然跟著靜音開關
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
    }

    private func player(_ hz: Int) -> AVAudioPlayer? {
        if let p = players[hz] { return p }
        guard (100...4000).contains(hz), let p = try? AVAudioPlayer(data: Self.wave(hz)), p.prepareToPlay() else { return nil }
        players[hz] = p
        return p
    }

    /// 一聲 80 毫秒、很快變小的短音，做成 WAV（單聲道、16 位元）
    private static func wave(_ hz: Int) -> Data {
        let rate = 44100, count = rate * 80 / 1000
        var data = Data()
        func put<T: FixedWidthInteger>(_ v: T) { withUnsafeBytes(of: v.littleEndian) { data.append(contentsOf: $0) } }
        data.append(contentsOf: "RIFF".utf8); put(UInt32(36 + count * 2))
        data.append(contentsOf: "WAVEfmt ".utf8); put(UInt32(16)); put(UInt16(1)); put(UInt16(1))
        put(UInt32(rate)); put(UInt32(rate * 2)); put(UInt16(2)); put(UInt16(16))
        data.append(contentsOf: "data".utf8); put(UInt32(count * 2))
        for i in 0..<count {
            let t = Double(i) / Double(rate)
            let square: Double = sin(2 * .pi * Double(hz) * t) >= 0 ? 1 : -1
            put(Int16(square * 0.5 * exp(-t * 60) * 32767))
        }
        return data
    }
}
