import XCTest

/// 突破 40 秒：打開就是今天的練習，GoCube 走 App 的藍牙。
final class ProUITests: XCTestCase {
    private var app: XCUIApplication!
    /// GitHub 的模擬器很慢，第一次載入網頁可能超過一分鐘
    private let slow: TimeInterval = 180

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launch()
        XCTAssertTrue(button("今天").waitForExistence(timeout: slow), "沒有直接打開突破 40 秒")
        sleep(3)
    }

    override func tearDown() { snap("end") }

    private func button(_ name: String) -> XCUIElement { app.webViews.buttons[name].firstMatch }
    private func text(startingWith s: String) -> XCUIElement {
        app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", s)).firstMatch
    }

    private func snap(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    func testPages() {
        snap("1-home")
        XCTAssertFalse(app.webViews.links["中學生版"].exists, "獨立的 App 不應該有中學生版的連結")
        button("公式").tap()
        XCTAssertTrue(text(startingWith: "哪幾條拖慢你").waitForExistence(timeout: slow), "公式資料沒有載入")
        sleep(1)
        snap("2-algorithms")
        button("整顆計時").tap()
        XCTAssertTrue(button("換一題").waitForExistence(timeout: slow))
        sleep(1)
        snap("3-timer")
    }

    func testGoCubeButtonReachesBluetooth() {
        app.swipeUp()
        sleep(2)
        button("連接 GoCube").tap()
        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        if alert.waitForExistence(timeout: 8) { alert.buttons.element(boundBy: alert.buttons.count - 1).tap() }
        XCTAssertTrue(text(startingWith: "請先打開藍牙").waitForExistence(timeout: slow), "沒有收到藍牙狀態")
    }
}
