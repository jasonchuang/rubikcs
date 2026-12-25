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
        openHome()
    }

    /// App 會接回上次的畫面，所以每個測試都先回到首頁。
    private func openHome() {
        let home = button("首頁"), solve = button(startingWith: "幫我解開")
        let end = Date().addingTimeInterval(slow)
        while !home.exists && !solve.exists && Date() < end { sleep(1) }
        if home.exists { home.tap() }
        XCTAssertTrue(solve.waitForExistence(timeout: slow), "首頁沒有載入")
    }

    override func tearDown() { snap("end") }

    /// 有 aria-pressed 的按鈕在 iOS 會變成開關，所以兩種都找。
    private func button(_ name: String) -> XCUIElement { control("label == %@", name) }
    private func button(startingWith s: String) -> XCUIElement { control("label BEGINSWITH %@", s) }
    private func control(_ match: String, _ name: String) -> XCUIElement {
        app.webViews.descendants(matching: .any).matching(NSPredicate(
            format: match + " AND (elementType == %d OR elementType == %d)", name,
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
        sleep(4)
        snap("1-home")
        button(startingWith: "幫我解開").tap()
        XCTAssertTrue(button("自己點顏色").waitForExistence(timeout: slow))
        button("自己點顏色").tap()
        button("隨機範例").tap()
        button("算出解法").tap()
        XCTAssertTrue(button("下一步").waitForExistence(timeout: slow), "沒有算出解法")
        // 換畫面時會捲回最上面；模擬器很慢，等畫面停下來再按，才不會按到舊的位置
        sleep(5)
        button("下一步").tap()
        XCTAssertTrue(text(startingWith: "第 1 / ").waitForExistence(timeout: slow))
        sleep(2)
        snap("2-steps")

        app.terminate()
        app.launch()
        XCTAssertTrue(text(startingWith: "第 1 / ").waitForExistence(timeout: slow), "重開 App 後沒有接回進度")
    }

    // 暫時：找出「下一步」沒反應的原因
    func testHangVoiceOn() throws { try hang(voice: true) }
    func testHangVoiceOff() throws { try hang(voice: false) }
    private func hang(voice: Bool) throws {
        try XCTSkipUnless(ProcessInfo.processInfo.environment["HANG"] == "1")
        let on = button("語音 開"), off = button("語音 關")
        if voice, off.exists { off.tap() }
        if !voice, on.exists { on.tap() }
        button(startingWith: "幫我解開").tap()
        XCTAssertTrue(button("自己點顏色").waitForExistence(timeout: 90))
        button("自己點顏色").tap()
        button("隨機範例").tap()
        button("算出解法").tap()
        XCTAssertTrue(button("下一步").waitForExistence(timeout: 90))
        sleep(5)
        button("下一步").tap()
        if text(startingWith: "第 1 / ").waitForExistence(timeout: 40) { print("HANG result ok voice=\(voice)"); return }
        print("HANG result stuck voice=\(voice)")
        (voice ? on : off).tap()
        print("HANG page answers other taps: \((voice ? off : on).waitForExistence(timeout: 20))")
        button("下一步").tap()
        print("HANG second tap works: \(text(startingWith: "第 ").waitForExistence(timeout: 20))")
        print("HANG after 90s more: \(text(startingWith: "第 ").waitForExistence(timeout: 90))")
        XCTFail("stuck")
    }

    func testTraining() {
        button(startingWith: "教我方法").tap()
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

    /// algs.js 沒有載入時，網頁會把「公式大全」藏起來。
    func testOtherVersionsAndBack() {
        let links = app.webViews.links
        XCTAssertTrue(links["小學生版"].waitForExistence(timeout: slow))
        links["小學生版"].tap()
        XCTAssertTrue(button("開始拍").waitForExistence(timeout: slow), "小學生版沒有打開")
        sleep(2)
        snap("7-easy")
        button("換別的版本").tap()
        XCTAssertTrue(links["中學生版"].waitForExistence(timeout: slow), "沒有回到首頁")
        links["中學生版"].tap()
        XCTAssertTrue(button("掃描我的方塊").waitForExistence(timeout: slow), "中學生版沒有打開")
        sleep(2)
        snap("8-teen")
        links["初學者版"].tap()
        XCTAssertTrue(button(startingWith: "幫我解開").waitForExistence(timeout: slow), "沒有回到首頁")
    }
    func testAlgorithms() {
        XCTAssertTrue(button("公式大全").waitForExistence(timeout: slow), "公式資料沒有載入")
        button("公式大全").tap()
        XCTAssertTrue(text(startingWith: "一層一層解會用到的公式").waitForExistence(timeout: slow))
        sleep(1)
        snap("6-algorithms")
    }

    /// 模擬器沒有真鏡頭，WebKit 會給一個假畫面。這裡確認授權、開啟和預覽都接通，不測顏色準不準。
    func testCameraOpens() {
        button(startingWith: "幫我解開").tap()
        XCTAssertTrue(button("開鏡頭掃描").waitForExistence(timeout: slow))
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
