import SwiftUI
import WebKit

/// 顯示 App 內附的網頁（repo 的 docs 資料夾），並替它接上鏡頭、震動和「設定」。
struct CubeWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(BundledSite(), forURLScheme: BundledSite.scheme)
        // 沒有這兩項，iPhone 會把鏡頭預覽開成全螢幕影片，或等使用者再點一次才播放
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.userContentController.add(context.coordinator, name: "app")
        if !BundledSite.isEasy { config.userContentController.add(context.coordinator.goCube, name: "gocube") }
        config.userContentController.add(context.coordinator.speaker, name: "speech")
        config.userContentController.add(context.coordinator.ticker, name: "tick")
        config.userContentController.addUserScript(
            WKUserScript(source: Speaker.shim, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addUserScript(
            WKUserScript(source: Ticker.shim, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        config.userContentController.addUserScript(
            WKUserScript(source: Self.bridge, injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        let view = WKWebView(frame: .zero, configuration: config)
        view.uiDelegate = context.coordinator
        view.navigationDelegate = context.coordinator
        view.isOpaque = false
        view.backgroundColor = .clear
        view.scrollView.backgroundColor = .clear
        view.scrollView.bounces = false
        if BundledSite.isEasy { view.scrollView.contentInsetAdjustmentBehavior = .never }
        #if DEBUG
        view.isInspectable = true
        #endif
        context.coordinator.goCube.webView = view
        context.coordinator.speaker.webView = view
        context.coordinator.ticker.webView = view
        view.load(URLRequest(url: BundledSite.home))
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}

    /// 網頁本身不知道自己在 App 裡，差異都放在這裡：
    /// 掃到一面時震動；鏡頭打不開時，把「改用 Safari」的說明換成開啟權限的按鈕；
    /// 完整版裡的小學生版沒有回首頁的連結，App 又沒有瀏覽器的上一頁，所以補一個。
    private static let bridge = """
    (() => {
      const start = '\(BundledSite.home.path())';
      const send = m => webkit.messageHandlers.app.postMessage(m);
      const watch = (id, f) => {
        const e = document.getElementById(id);
        if (e) new MutationObserver(() => f(e)).observe(e, {childList: true, characterData: true, subtree: true});
      };
      let found = false;
      watch('shotMsg', e => {
        const now = e.textContent.startsWith('認到了');
        if (now && !found) send('found');
        found = now;
      });
      // 三個版本的說明文字開頭不同：初學者版、中學生版、小學生版
      const starts = ['這裡不能直接開鏡頭', '鏡頭沒有開放', '可能沒有按「允許」'];
      const denied = e => {
        if (!starts.some(t => e.textContent.startsWith(t))) return;
        const b = document.createElement('button');
        b.textContent = '打開「設定」';
        b.style.cssText = 'display:block;width:100%;margin-top:8px' + (e.closest('#nocam') ? ';text-decoration:underline' : '');
        b.onclick = () => send('settings');
        e.replaceChildren('還沒有允許使用鏡頭。請到「設定」打開這個 App 的相機權限，或先用' + (e.id === 'why' ? '別的方法。' : '「拍照或選照片」。'), b);
      };
      watch('camMsg', denied);
      watch('chkS', denied);
      watch('why', denied);
      const row = start !== '/easy/index.html' && location.pathname.startsWith('/easy/') && document.querySelector('#home .mid');
      if (row) {
        const b = document.createElement('button');
        b.className = 'small';
        b.textContent = '換別的版本';
        b.onclick = () => { location.href = '../index.html'; };
        row.append(b);
      }
      // 「突破 40 秒」是獨立的 App，不需要通往中學生版的連結
      if (start === '/pro/index.html') document.getElementById('back')?.remove();
      // GoCube：任何畫面一轉就在上方顯示，連線狀況下面再列出收到幾則訊號，沒反應時才看得出卡在哪裡
      const page = window.goCube, status = document.getElementById('goS') || document.getElementById('scT');
      if (page && status) {
        const pill = document.createElement('div'), info = document.createElement('p');
        pill.style.cssText = 'position:fixed;z-index:99;top:6px;left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:99px;background:#111;color:#fff;font-size:15px;white-space:nowrap;pointer-events:none';
        pill.hidden = info.hidden = true;
        info.id = 'goInfo';
        info.style.cssText = 'font-size:13px;margin:4px 0 8px';
        document.body.append(pill);
        status.after(info);
        let name = '', n, timer;
        const reset = () => { n = {turn: 0, state: 0, other: 0, odd: 0}; };
        const draw = () => {
          info.hidden = false;
          info.textContent = `${name || 'GoCube'}：收到轉動 ${n.turn} 次、方塊樣子 ${n.state} 次、其他 ${n.other} 則、片段 ${n.odd} 包`;
        };
        const show = t => {
          pill.textContent = t;
          pill.hidden = false;
          clearTimeout(timer);
          timer = setTimeout(() => { pill.hidden = true; }, 1500);
        };
        const count = b => {
          if (b[0] !== 0x2A) { n.odd++; return; }
          for (let i = 0; b[i] === 0x2A && b[i + 1] >= 4; i += b[i + 1] + 2) {
            const type = b[i + 2];
            if (type === 2) n.state++;
            else if (type !== 1) n.other++;
            else for (let k = i + 3; k < i + b[i + 1] - 1; k += 2) {
              n.turn++;
              show('GoCube：' + ('藍綠白黃紅橘'[b[k] >> 1] || '？') + '色' + (b[k] & 1 ? '逆時針' : '順時針'));
            }
          }
        };
        reset();
        window.goCube = (type, value) => {
          if (type === 'name') { name = value; return; }
          if (type === 'connected') reset();
          if (type === 'data') count(value);
          // 拿法訊號（種類 3）每秒十幾則，不必每則都更新文字
          if (type === 'connected' || type === 'data' && value[2] !== 3) draw();
          page(type, value);
        };
      }
    })();
    """

    final class Coordinator: NSObject, WKUIDelegate, WKNavigationDelegate, WKScriptMessageHandler {
        let goCube = GoCubeLink()
        let speaker = Speaker()
        let ticker = Ticker()
        private let haptic = UINotificationFeedbackGenerator()

        func userContentController(_ controller: WKUserContentController, didReceive message: WKScriptMessage) {
            switch message.body as? String {
            case "found":
                haptic.notificationOccurred(.success)
            case "settings":
                if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            default:
                break
            }
        }

        /// iOS 自己會問一次相機權限，這裡就不讓網頁再問第二次。只給內附的網頁，而且只給鏡頭。
        func webView(_ webView: WKWebView, requestMediaCapturePermissionFor origin: WKSecurityOrigin,
                     initiatedByFrame frame: WKFrameInfo, type: WKMediaCaptureType,
                     decisionHandler: @escaping @MainActor (WKPermissionDecision) -> Void) {
            decisionHandler(origin.protocol == BundledSite.scheme && type == .camera ? .grant : .deny)
        }

        /// App 裡只顯示內附的網頁；其他連結交給 Safari。
        func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                     decisionHandler: @escaping @MainActor (WKNavigationActionPolicy) -> Void) {
            guard let url = action.request.url, url.scheme != BundledSite.scheme, url.scheme != "about" else {
                // 要開新視窗的內部連結，改在原處打開
                if action.targetFrame == nil { webView.load(action.request); decisionHandler(.cancel) } else { decisionHandler(.allow) }
                return
            }
            if action.navigationType == .linkActivated { UIApplication.shared.open(url) }
            decisionHandler(.cancel)
        }

        /// 換到別的頁面（例如小學生版）時，原本的頁面收不到訊息了，先放開方塊、停止唸。
        func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
            goCube.disconnect()
            speaker.stop()
            ticker.stop()
        }

        /// 記憶體不足時系統會關掉網頁，重新載入就會接回存好的進度。
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            goCube.disconnect()
            speaker.stop()
            ticker.stop()
            webView.reload()
        }
    }
}
