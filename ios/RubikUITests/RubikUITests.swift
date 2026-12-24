import XCTest

final class RubikUITests: XCTestCase {
    private var app: XCUIApplication!

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        app.launch()
        openInput()
    }

    /// App 會接回上次的畫面，所以每個測試都先回到填色畫面。
    private func openInput() {
        XCTAssertTrue(button("解方塊").waitForExistence(timeout: 60), "網頁沒有載入")
        button("解方塊").tap()
        if button("改顏色").waitForExistence(timeout: 2) { button("改顏色").tap() }
    }

    private func button(_ name: String) -> XCUIElement { app.webViews.buttons[name] }

    private func text(startingWith s: String) -> XCUIElement {
        app.webViews.staticTexts.matching(NSPredicate(format: "label BEGINSWITH %@", s)).firstMatch
    }

    private func snap(_ name: String) {
        let shot = XCTAttachment(screenshot: XCUIScreen.main.screenshot())
        shot.name = name
        shot.lifetime = .keepAlways
        add(shot)
    }

    func testSolveAndResumeAfterRelaunch() {
        snap("1-input")
        button("隨機範例").tap()
        button("算出解法").tap()
        XCTAssertTrue(button("下一步").waitForExistence(timeout: 60), "沒有算出解法")
        button("下一步").tap()
        XCTAssertTrue(text(startingWith: "第 1 / ").waitForExistence(timeout: 10))
        sleep(2)
        snap("2-steps")

        app.terminate()
        app.launch()
        XCTAssertTrue(text(startingWith: "第 1 / ").waitForExistence(timeout: 60), "重開 App 後沒有接回進度")
    }

    func testTraining() {
        button("練招式").tap()
        XCTAssertTrue(text(startingWith: "照箭頭的方向").waitForExistence(timeout: 30))
        sleep(1)
        snap("3-training")
    }

    /// algs.js 沒有載入時，網頁會把「公式」分頁藏起來。
    func testAlgorithms() {
        XCTAssertTrue(button("公式").waitForExistence(timeout: 10), "公式資料沒有載入")
        button("公式").tap()
        XCTAssertTrue(text(startingWith: "一層一層解會用到的公式").waitForExistence(timeout: 10))
        sleep(1)
        snap("6-algorithms")
    }

    /// 模擬器沒有真鏡頭，WebKit 會給一個假畫面。這裡確認授權、開啟和預覽都接通，不測顏色準不準。
    func testCameraOpens() {
        app.resetAuthorizationStatus(for: .camera)
        app.launch()
        openInput()
        button("開鏡頭掃描").tap()

        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        if alert.waitForExistence(timeout: 8) {
            snap("4-permission")
            alert.buttons.element(boundBy: alert.buttons.count - 1).tap()
        }
        let opened = button("拍下").waitForExistence(timeout: 20)
        sleep(1)
        snap("5-camera")
        XCTAssertTrue(opened, "鏡頭沒有打開")
        button("取消").tap()
        XCTAssertTrue(button("開鏡頭掃描").waitForExistence(timeout: 10))
    }
}
