import XCTest

/// Opens every main screen on the simulator with the synthetic sessions put there by the workflow, and keeps a picture of each.
final class WalkthroughTests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = true }

    private func shoot(_ name: String) {
        let picture = XCUIScreen.main.screenshot()
        let kept = XCTAttachment(screenshot: picture)
        kept.name = name
        kept.lifetime = .keepAlways
        add(kept)
        guard let folder = ProcessInfo.processInfo.environment["TENNIS_SHOTS"] else { return }
        try? picture.pngRepresentation.write(to: URL(fileURLWithPath: folder).appendingPathComponent("\(name).png"))
    }

    private func settle(_ seconds: Double = 1.5) { RunLoop.current.run(until: Date().addingTimeInterval(seconds)) }

    private func button(_ text: String) -> XCUIElement { app.buttons.matching(NSPredicate(format: "label CONTAINS %@", text)).firstMatch }

    func test1Intro() {
        app.launchArguments = ["-introSeen", "NO"]
        app.launch()
        settle(3)
        XCTAssertEqual(app.state, .runningForeground)
        shoot("01-intro")
    }

    func test2EveryScreen() throws {
        app.launchArguments = ["-introSeen", "YES"]
        app.launch()
        XCTAssertTrue(app.navigationBars["Buổi chơi"].waitForExistence(timeout: 20))
        settle(4)
        shoot("02-sessions")
        let cells = app.cells
        guard cells.firstMatch.waitForExistence(timeout: 20) else { throw XCTSkip("no sessions on this simulator") }

        cells.firstMatch.tap()
        XCTAssertTrue(app.buttons["Tổng kết"].waitForExistence(timeout: 90), "a session opens and is analysed")
        settle(3)
        shoot("03-session")
        app.buttons["Tổng kết"].tap()
        settle(3)
        shoot("04-summary")
        app.swipeUp()
        settle()
        shoot("05-summary-more")
        app.navigationBars.buttons.firstMatch.tap()
        settle()

        // The session with the rendered video is the oldest one.
        for _ in 0..<6 { app.swipeUp() }
        let video = cells.matching(NSPredicate(format: "label CONTAINS 'phút'")).firstMatch
        if video.waitForExistence(timeout: 5) {
            video.tap()
            settle(4)
            shoot("06-video-session")
            let deadline = Date().addingTimeInterval(240)
            let pick = button("Chọn")
            while Date() < deadline, !app.buttons["Tổng kết"].exists, !pick.exists { settle(3) }
            settle(3)
            shoot("07-video-session-later")
            let results = button("Ghi kết quả")
            if results.waitForExistence(timeout: 5) {
                results.tap()
                settle(4)
                shoot("08-results")
            }
        } else {
            XCTFail("the session with a video is missing")
        }

        app.terminate()
        app.launch()
        app.tabBars.buttons["Trả lời"].tap()
        settle(8)
        shoot("09-answers")
        app.swipeUp()
        settle()
        shoot("10-answers-more")
        app.tabBars.buttons["Thử nghiệm"].tap()
        settle(3)
        shoot("11-trials")
        app.tabBars.buttons["Buổi chơi"].tap()
        app.buttons["Cài đặt"].tap()
        settle(2)
        shoot("12-settings")
        app.terminate()
        app.launch()
        button("Quay buổi mới").tap()
        settle(5)
        XCTAssertEqual(app.state, .runningForeground)
        shoot("13-record")
        print("WALK done")
    }
}
