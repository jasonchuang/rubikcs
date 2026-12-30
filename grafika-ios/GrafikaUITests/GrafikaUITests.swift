import XCTest

/// 照人的操作走過六個範例，每頁留一張截圖。模擬器沒有鏡頭，相機範例用的是測試畫面。
final class GrafikaUITests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() {
        continueAfterFailure = false
        app.launch()
        XCTAssertTrue(app.navigationBars["Grafika"].waitForExistence(timeout: 60))
    }

    private func open(_ id: String) {
        app.buttons[id].firstMatch.tap()
        XCTAssertTrue(app.buttons["這是什麼"].waitForExistence(timeout: 20))
    }

    private func shot(_ name: String) {
        let attachment = XCTAttachment(screenshot: app.screenshot())
        attachment.name = name
        attachment.lifetime = .keepAlways
        add(attachment)
    }

    private func record(seconds: UInt32) {
        app.buttons["開始錄影"].tap()
        XCTAssertTrue(app.buttons["停止並儲存"].waitForExistence(timeout: 20))
        sleep(seconds)
        app.buttons["停止並儲存"].tap()
        XCTAssertTrue(app.staticTexts["已存到「我的影片」"].waitForExistence(timeout: 30))
    }

    func testTriangles() {
        shot("home")
        open("triangles")
        let corner = app.descendants(matching: .any)["頂點0"].firstMatch
        XCTAssertTrue(corner.waitForExistence(timeout: 10))
        let before = corner.label
        corner.press(forDuration: 0.1, thenDragTo: app.buttons["正方形"])
        XCTAssertNotEqual(corner.label, before)
        shot("triangle")
        app.buttons["方塊"].tap()
        app.sliders["拆開"].adjust(toNormalizedSliderPosition: 0.6)
        sleep(1)
        shot("cube")
        app.buttons["這是什麼"].tap()
        XCTAssertTrue(app.buttons["完成"].waitForExistence(timeout: 10))
        shot("help")
    }

    func testFilterCameraRecords() {
        open("filters")
        app.switches["左半邊顯示原圖"].switches.firstMatch.tap()
        sleep(3)
        shot("filters")
        record(seconds: 4)
        app.navigationBars.buttons.element(boundBy: 0).tap()
        app.buttons["我的影片"].tap()
        let movie = app.buttons.matching(NSPredicate(format: "label BEGINSWITH '濾鏡 '")).firstMatch
        XCTAssertTrue(movie.waitForExistence(timeout: 10))
        movie.tap()
        sleep(3)
        shot("movie")
    }

    func testCameraTexture() {
        open("cameraTexture")
        app.sliders["旋轉"].adjust(toNormalizedSliderPosition: 0.6)
        app.coordinate(withNormalizedOffset: CGVector(dx: 0.6, dy: 0.35)).tap()
        sleep(3)
        shot("cameraTexture")
    }

    func testReplay() {
        open("replay")
        sleep(10)
        app.buttons["儲存剛剛的 7 秒"].tap()
        XCTAssertTrue(app.staticTexts["已存到「我的影片」"].waitForExistence(timeout: 30))
        shot("replay")
    }

    func testRecordScene() {
        open("recordScene")
        record(seconds: 4)
        shot("recordScene")
    }

    func testDoublePlay() {
        open("doublePlay")
        app.buttons["暫停"].tap()
        XCTAssertTrue(app.buttons["播放"].waitForExistence(timeout: 10))
        app.buttons["播放"].tap()
        sleep(5)
        shot("doublePlay")
    }
}
