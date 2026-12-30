import XCTest

/// 懶人版：打開就是小學生版，拍六面再跟著轉。
final class EasyUITests: XCTestCase {
    private var app: XCUIApplication!
    /// GitHub 的模擬器很慢，第一次載入網頁可能超過一分鐘
    private let slow: TimeInterval = 180

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        // 只有鏡頭那一項需要重設權限；慢的模擬器偶爾會在這裡逾時，其他測試不必冒這個險
        if name.contains("Camera") { app.resetAuthorizationStatus(for: .camera) }
        app.launch()
        XCTAssertTrue(button("開始拍").waitForExistence(timeout: slow), "沒有直接打開懶人版")
        sleep(3)
    }

    override func tearDown() { snap("end") }

    private func button(_ name: String) -> XCUIElement { app.webViews.buttons[name].firstMatch }

    private func snap(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    func testStartsSimple() {
        snap("1-home")
        XCTAssertFalse(button("換別的版本").exists, "懶人版不應該有其他版本的入口")
    }

    func testCameraOpens() {
        button("開始拍").tap()
        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        // 鏡頭一開，模擬器就慢到連查詢畫面都會逾時，所以先等再查一次，不要一直反覆查
        sleep(15)
        if alert.exists { alert.buttons.element(boundBy: alert.buttons.count - 1).tap() }
        XCTAssertTrue(button("拍這面").waitForExistence(timeout: slow))
        // 鏡頭打不開的話，12 秒內會改成「拍照」和其他方法
        sleep(20)
        XCTAssertTrue(button("拍這面").exists, "鏡頭沒有打開")
        XCTAssertFalse(button("再試鏡頭").exists, "鏡頭沒有打開")
    }
}
