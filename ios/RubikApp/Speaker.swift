import AVFoundation
import WebKit

/// 替網頁唸出說明。WebKit 內建的語音會在主執行緒等系統的語音服務，服務一慢，整個 App 就跟著不能按，
/// 所以改由這裡在背景執行緒唸，網頁照樣使用 speechSynthesis。
final class Speaker: NSObject, WKScriptMessageHandler {
    weak var webView: WKWebView?
    private let voice = Voice()

    /// 要在網頁自己的程式之前執行。getVoices 傳回空的清單，網頁就會只指定語言 zh-TW。
    static let shim = """
    (() => {
      const send = m => webkit.messageHandlers.speech.postMessage(m);
      let now = null, id = 0;
      const speech = new EventTarget();
      Object.defineProperties(speech, {
        speaking: {get: () => !!now}, pending: {get: () => false}, paused: {get: () => false}
      });
      speech.getVoices = () => [];
      speech.speak = u => { now = u; send({say: u.text, rate: u.rate, pitch: u.pitch, id: ++id}); };
      speech.cancel = () => { if (now) { now = null; send({stop: true}); } };
      speech.pause = speech.resume = () => {};
      Object.defineProperty(window, 'speechSynthesis', {value: speech});
      window.speechDone = n => {
        if (n !== id || !now) return;
        const u = now;
        now = null;
        u.dispatchEvent(new Event('end'));
      };
    })();
    """

    override init() {
        super.init()
        voice.done = { [weak self] id in
            DispatchQueue.main.async {
                self?.webView?.callAsyncJavaScript("window.speechDone?.(id)", arguments: ["id": id],
                                                   in: nil, in: .page, completionHandler: nil)
            }
        }
    }

    func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any] else { return }
        if let text = body["say"] as? String, let id = body["id"] as? Int {
            voice.say(text, rate: body["rate"] as? Double ?? 1, pitch: body["pitch"] as? Double ?? 1, id: id)
        } else {
            voice.stop()
        }
    }

    func stop() { voice.stop() }
}

/// 真正唸的部分，除了 done 以外都只在自己的佇列上執行。
private final class Voice: NSObject, AVSpeechSynthesizerDelegate, @unchecked Sendable {
    var done: (Int) -> Void = { _ in }
    private let queue = DispatchQueue(label: "speech", qos: .userInitiated)
    private lazy var synth: AVSpeechSynthesizer = {
        // 跟著靜音開關，也不打斷正在播的音樂
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        let s = AVSpeechSynthesizer()
        s.delegate = self
        return s
    }()
    private lazy var chinese = AVSpeechSynthesisVoice(language: "zh-TW")
    private var ids: [ObjectIdentifier: Int] = [:]

    func say(_ text: String, rate: Double, pitch: Double, id: Int) {
        queue.async { [self] in
            let u = AVSpeechUtterance(string: text)
            u.voice = chinese
            u.rate = AVSpeechUtteranceDefaultSpeechRate * Float(rate)
            u.pitchMultiplier = Float(pitch)
            ids = [ObjectIdentifier(u): id]
            synth.speak(u)
        }
    }

    func stop() {
        queue.async { [self] in
            ids = [:]
            if synth.isSpeaking { synth.stopSpeaking(at: .immediate) }
        }
    }

    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, didFinish utterance: AVSpeechUtterance) {
        let key = ObjectIdentifier(utterance)
        queue.async { [self] in
            if let id = ids.removeValue(forKey: key) { done(id) }
        }
    }
}
