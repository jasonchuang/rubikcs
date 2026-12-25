import XCTest

final class RubikUITests: XCTestCase {
    private var app: XCUIApplication!
    /// GitHub 的模擬器很慢，第一次載入網頁可能超過一分鐘
    private let slow: TimeInterval = 180

    override func setUp() {
        continueAfterFailure = false
        app = XCUIApplication()
        app.resetAuthorizationStatus(for: .camera)
        app.launch()
        openInput()
    }

    /// App 會接回上次的畫面，所以每個測試都先回到填色畫面。
    private func openInput() {
        XCTAssertTrue(button("解方塊").waitForExistence(timeout: slow), "網頁沒有載入")
        button("解方塊").tap()
        if button("改顏色").waitForExistence(timeout: 2) { button("改顏色").tap() }
    }

    override func tearDown() { snap("end") }

    /// 有 aria-pressed 的按鈕（例如上方分頁）在 iOS 會變成開關，所以兩種都找。
    private func button(_ name: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(
            format: "label == %@ AND (elementType == %d OR elementType == %d)", name,
            XCUIElement.ElementType.button.rawValue, XCUIElement.ElementType.switch.rawValue)).firstMatch
    }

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
        XCTAssertTrue(button("下一步").waitForExistence(timeout: slow), "沒有算出解法")
        button("下一步").tap()
        XCTAssertTrue(text(startingWith: "第 1 / ").waitForExistence(timeout: slow))
        sleep(2)
        snap("2-steps")

        app.terminate()
        app.launch()
        XCTAssertTrue(text(startingWith: "第 1 / ").waitForExistence(timeout: slow), "重開 App 後沒有接回進度")
    }

    func testTraining() {
        button("練招式").tap()
        XCTAssertTrue(text(startingWith: "照箭頭的方向").waitForExistence(timeout: slow))
        sleep(1)
        snap("3-training")
    }

    /// 模擬器沒有藍牙，只確認按鈕會叫起原生連線，而且網頁收得到回覆。
    func testGoCubeButtonReachesBluetooth() {
        button("連接 GoCube 藍牙方塊").tap()
        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        if alert.waitForExistence(timeout: 8) { alert.buttons.element(boundBy: alert.buttons.count - 1).tap() }
        XCTAssertTrue(text(startingWith: "請先打開藍牙").waitForExistence(timeout: slow), "沒有收到藍牙狀態")
    }

    /// algs.js 沒有載入時，網頁會把「公式」分頁藏起來。
    func testAlgorithms() {
        XCTAssertTrue(button("公式").waitForExistence(timeout: slow), "公式資料沒有載入")
        button("公式").tap()
        XCTAssertTrue(text(startingWith: "一層一層解會用到的公式").waitForExistence(timeout: slow))
        sleep(1)
        snap("6-algorithms")
    }

    /// 模擬器沒有真鏡頭，WebKit 會給一個假畫面。這裡確認授權、開啟和預覽都接通，不測顏色準不準。
    func testCameraOpens() {
        button("開鏡頭掃描").tap()

        let alert = XCUIApplication(bundleIdentifier: "com.apple.springboard").alerts.firstMatch
        if alert.waitForExistence(timeout: 8) {
            snap("4-permission")
            alert.buttons.element(boundBy: alert.buttons.count - 1).tap()
        }
        let opened = button("拍下").waitForExistence(timeout: slow)
        sleep(1)
        snap("5-camera")
        XCTAssertTrue(opened, "鏡頭沒有打開")
        button("取消").tap()
        XCTAssertTrue(button("開鏡頭掃描").waitForExistence(timeout: slow))
    }
}
