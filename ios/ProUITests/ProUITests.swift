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
        button("十字").tap()
        XCTAssertTrue(button("看示範").waitForExistence(timeout: slow), "十字題目沒有出來")
        sleep(1)
        snap("5-cross")
        button("教練").tap()
        XCTAssertTrue(app.webViews.staticTexts["解一顆給我看"].firstMatch.waitForExistence(timeout: slow), "教練頁沒有出來")
        sleep(1)
        snap("6-coach")
        button("整顆計時").tap()
        XCTAssertTrue(button("換一題").waitForExistence(timeout: slow))
        sleep(1)
        snap("3-timer")
    }

    /// 節拍聲由 App 播（Ticker.swift）。模擬器聽不到，只確認播放器有準備好；沒準備好的話網頁會說沒有聲音。
    func testMetronomeIsReady() {
        button("公式").tap()
        let first = app.webViews.buttons.matching(NSPredicate(format: "label CONTAINS 'Ua 型'")).firstMatch
        XCTAssertTrue(first.waitForExistence(timeout: slow))
        sleep(2)
        first.tap()
        XCTAssertTrue(button("跟節拍開始").waitForExistence(timeout: slow))
        sleep(2)
        // 模擬器第一次啟動音訊很慢，可能超過網頁等的一秒，所以先開一次再正式確認
        button("跟節拍開始").tap()
        let stop = app.webViews.buttons.matching(NSPredicate(format: "label BEGINSWITH '停止'")).firstMatch
        XCTAssertTrue(stop.waitForExistence(timeout: slow), "節拍沒有開始")
        sleep(6)
        // 節拍跟完會自己停
        if stop.exists { stop.tap() }
        XCTAssertTrue(button("跟節拍開始").waitForExistence(timeout: slow))
        sleep(2)
        button("跟節拍開始").tap()
        sleep(2)
        snap("7-metronome")
        XCTAssertFalse(text(startingWith: "手機沒有放出節拍聲").exists, "節拍聲沒有準備好")
    }

    func testGoCubeButtonReachesBluetooth() {
        // 按鈕在下方選單後面，先往上捲。模擬器很慢，快滑有時不算數，所以慢慢拖、最多試幾次
        let connect = button("連接 GoCube"), web = app.webViews.firstMatch
        for _ in 1...6 where !connect.isHittable {
            web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.7))
                .press(forDuration: 0.05, thenDragTo: web.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.25)))
            sleep(2)
        }
        snap("4-scrolled")
        XCTAssertTrue(connect.isHittable, "畫面捲不動")
        connect.tap()
        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        if alert.waitForExistence(timeout: 8) { alert.buttons.element(boundBy: alert.buttons.count - 1).tap() }
        XCTAssertTrue(text(startingWith: "請先打開藍牙").waitForExistence(timeout: slow), "沒有收到藍牙狀態")
    }
}
