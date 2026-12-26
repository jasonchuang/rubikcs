import UniformTypeIdentifiers
import WebKit

/// 用自訂網址 rubik://app/ 提供 App 內附的 docs 資料夾，不需要網路。
/// 不直接開 file://，因為那樣網頁拿不到鏡頭，也不能可靠地保存進度。
final class BundledSite: NSObject, WKURLSchemeHandler {
    static let scheme = "rubik"
    /// 三個 App 共用程式，只差在從哪一頁開始（專案設定的 START_PAGE）：
    /// 完整版是 index.html，懶人版是 easy/index.html，突破 40 秒是 pro/index.html。
    static let home = URL(string: "rubik://app/" + (Bundle.main.object(forInfoDictionaryKey: "StartPage") as! String))!
    static let isEasy = home.path().hasPrefix("/easy/")
    static let isPro = home.path().hasPrefix("/pro/")

    /// 只准用內附的內容，任何對外連線（包括網頁版用的 Google 字型）都擋掉，
    /// 所以離線時不會卡住，鏡頭畫面和照片也傳不出去。
    private static let policy = """
    default-src rubik: data: blob:; script-src rubik: blob: 'unsafe-inline' 'unsafe-eval'; \
    style-src rubik: 'unsafe-inline'; connect-src rubik: data: blob:; form-action 'none'
    """

    private let root = Bundle.main.resourceURL!.appending(path: "docs", directoryHint: .isDirectory).standardizedFileURL

    func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url else { return }
        var file = root.appending(path: url.path(percentEncoded: false)).standardizedFileURL
        if url.path().isEmpty || url.path().hasSuffix("/") { file.append(path: "index.html") }

        guard file.path().hasPrefix(root.path()), let data = try? Data(contentsOf: file) else {
            task.didFailWithError(URLError(.fileDoesNotExist))
            return
        }
        let type = UTType(filenameExtension: file.pathExtension)
        let mime = type?.preferredMIMEType ?? "application/octet-stream"
        let isText = type?.conforms(to: .text) == true || type?.conforms(to: .json) == true
        task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: [
            "Content-Type": isText ? "\(mime); charset=utf-8" : mime,
            "Content-Length": "\(data.count)",
            "Content-Security-Policy": Self.policy,
        ])!)
        task.didReceive(data)
        task.didFinish()
    }

    func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
