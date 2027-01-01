import XCTest

/// Opens every main screen on the simulator with the synthetic sessions put there by the workflow, and keeps a picture of each.
/// The newest session has a rendered video and is already analysed.
final class WalkthroughTests: XCTestCase {
    private let app = XCUIApplication()

    override func setUp() { continueAfterFailure = true }

    private func shoot(_ name: String) {
        print("WALK \(name)")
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

    /// The heading of the first page opens its session.
    private var newest: XCUIElement { app.buttons.matching(NSPredicate(format: "label BEGINSWITH 'Buổi gần nhất'")).firstMatch }

    /// The top of the first page and the strip that stands in for it each have one.
    private var gear: XCUIElement {
        let all = app.buttons.matching(identifier: "Cài đặt, tài khoản, xuất")
        _ = all.firstMatch.waitForExistence(timeout: 15)
        return all.allElementsBoundByIndex.first(where: \.isHittable) ?? all.firstMatch
    }

    /// Taps and waits for the screen to come to rest.
    @discardableResult
    private func tap(_ element: XCUIElement, _ name: String, then seconds: Double = 2) -> Bool {
        guard element.waitForExistence(timeout: 15) else {
            XCTFail("no \(name)")
            return false
        }
        // A menu in the navigation bar sometimes says that it cannot be touched. A finger does not ask: what it opens is checked by the next step.
        if element.isHittable { element.tap() } else { element.coordinate(withNormalizedOffset: CGVector(dx: 0.5, dy: 0.5)).tap() }
        settle(seconds)
        return true
    }

    private func open() throws {
        app.launchArguments = ["-introSeen", "YES"]
        app.launch()
        XCTAssertTrue(app.buttons["Buổi chơi"].waitForExistence(timeout: 30))
        settle(3)
        guard newest.waitForExistence(timeout: 20) else { throw XCTSkip("no sessions on this simulator") }
    }

    func test1Intro() {
        app.launchArguments = ["-introSeen", "NO"]
        app.launch()
        settle(3)
        XCTAssertEqual(app.state, .runningForeground)
        shoot("01-intro")
    }

    func test2SessionWithVideo() throws {
        try open()
        shoot("02-sessions")
        app.swipeUp()
        settle()
        shoot("02-sessions-more")
        app.swipeDown()
        tap(newest, "the newest session", then: 4)
        XCTAssertTrue(button("Tất cả").waitForExistence(timeout: 60), "a session with a video opens")
        shoot("03-session")
        for part in 1...4 {
            app.swipeUp()
            settle()
            shoot("04-session-\(part)")
        }
        for _ in 1...4 { app.swipeDown() }

        tap(button("Tất cả"), "the strokes", then: 3)
        shoot("05-strokes")
        let stroke = app.descendants(matching: .any).matching(NSPredicate(format: "label CONTAINS ', lúc '")).firstMatch
        if tap(stroke, "a stroke in the list", then: 5) {
            shoot("06-stroke")
            app.swipeUp()
            settle()
            shoot("07-stroke-more")
            tap(app.navigationBars.buttons.firstMatch, "the way back to the strokes")
        }
        tap(app.navigationBars.buttons.firstMatch, "the way back to the session")

        if tap(button("Chấm "), "the button to give results", then: 5) {
            shoot("08-results")
            for _ in 0..<2 { tap(button("Kết quả: Vào"), "the button In") }
            shoot("09-results-next")
            tap(app.buttons["Đóng"], "the button to close the results")
        }

        for (item, name) in [("Đánh dấu lại vạch sân", "10-calibrate"), ("Khớp giờ bằng tay", "11-clock")] {
            guard tap(app.navigationBars.buttons["Thêm"], "the menu"), tap(button(item), item, then: 5) else { continue }
            shoot(name)
            tap(app.buttons.matching(NSPredicate(format: "label IN {'Huỷ', 'Đóng', 'Xong'}")).firstMatch, "the way out of \(name)")
        }
        XCTAssertEqual(app.state, .runningForeground)
    }

    func test3AnswersTrialsSettings() throws {
        try open()
        tap(app.buttons["Trả lời"], "the answers", then: 8)
        shoot("20-answers")
        for part in 1...3 {
            app.swipeUp()
            settle()
            shoot("21-answers-\(part)")
        }
        tap(app.buttons["Tập"], "the practice page", then: 3)
        shoot("22-practice")
        if tap(button("Tạo phiên thử"), "a new trial", then: 3) {
            shoot("23-new-trial")
            tap(app.navigationBars.buttons.firstMatch, "the way out of the trial")
        }
        tap(app.buttons["Buổi chơi"], "the sessions")
        tap(gear, "the gear")
        tap(app.buttons["Cài đặt"], "the settings")
        shoot("24-settings")
        XCTAssertEqual(app.state, .runningForeground)
    }

    /// The file for the computer; ends at the share sheet, which opens by itself.
    func test5Export() throws {
        try open()
        tap(gear, "the gear")
        tap(app.buttons["Xuất cho máy tính"], "the button to export")
        shoot("40-export")
        _ = app.otherElements["ActivityListView"].waitForExistence(timeout: 60)
        settle(3)
        shoot("41-export-share")
        XCTAssertEqual(app.state, .runningForeground)
    }

    /// The Watch is made up; everything from its packets on is the real screen.
    func test6Live() throws {
        app.launchArguments = ["-introSeen", "YES", "-rehearse-live"]
        app.launch()
        XCTAssertTrue(app.buttons["Buổi chơi"].waitForExistence(timeout: 30))
        settle(3)
        let door = button("Xem trực tiếp")
        for _ in 0..<4 where !door.isHittable { app.swipeUp(); settle() }
        tap(door, "the way to the live screen")
        shoot("50-live-ready")
        tap(app.buttons["Start"], "Start", then: 9)
        shoot("51-live")
        XCUIDevice.shared.orientation = .landscapeRight
        settle(3)
        shoot("52-live-wide")
        XCUIDevice.shared.orientation = .portrait
        settle(2)
        tap(app.buttons["Stop"], "Stop")
        shoot("53-live-stop")
        tap(app.sheets.buttons["Stop"].firstMatch, "Stop in the question", then: 3)
        shoot("54-live-files")
        XCTAssertEqual(app.state, .runningForeground)
    }

    /// The simulator has no camera, so this ends at the screen that says so.
    func test4Record() throws {
        try open()
        tap(app.buttons["Quay buổi mới"], "the button to film", then: 4)
        let system = XCUIApplication(bundleIdentifier: "com.apple.springboard")
        for _ in 0..<4 {
            let allow = system.buttons.matching(NSPredicate(format: "label IN {'Allow', 'OK', 'Cho phép', 'Allow While Using App'}")).firstMatch
            guard allow.waitForExistence(timeout: 4) else { break }
            shoot("30-permission")
            allow.tap()
            settle(2)
        }
        shoot("31-record")
        XCUIDevice.shared.orientation = .landscapeRight
        settle(3)
        shoot("32-record-wide")
        XCUIDevice.shared.orientation = .portrait
        XCTAssertEqual(app.state, .runningForeground)
    }
}
