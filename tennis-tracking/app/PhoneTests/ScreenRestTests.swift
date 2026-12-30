import Foundation
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class ScreenRestTests: XCTestCase {
    private let now = Date(timeIntervalSince1970: 1_000_000)
    private var playing: FilmingState { FilmingState(startedAt: now, watch: .recording) }

    /// Seconds without a touch until the screen goes dark; `nil` when it does not within a minute.
    private func darkAfter(_ state: FilmingState, seconds: Int = 5, isAsking: Bool = false) -> Int? {
        var rest = ScreenRest()
        rest.isAsking = isAsking
        rest.touch(at: now)
        return (1...59).first { rest.isDue(at: now.addingTimeInterval(Double($0)), after: seconds, state) }
    }

    func testTheScreenRestsWhenNobodyTouchesIt() {
        XCTAssertEqual(darkAfter(playing), 5)
        XCTAssertEqual(darkAfter(playing, seconds: 30), 30)
        XCTAssertNil(darkAfter(playing, seconds: 0), "switched off")
    }

    func testATouchStartsTheTimeAnew() {
        var rest = ScreenRest()
        rest.touch(at: now.addingTimeInterval(4))
        XCTAssertFalse(rest.isDue(at: now.addingTimeInterval(8), after: 5, playing))
        XCTAssertTrue(rest.isDue(at: now.addingTimeInterval(9), after: 5, playing))
    }

    func testItStaysOnWhileSomethingWaitsForThePlayer() {
        XCTAssertNil(darkAfter(playing, isAsking: true))
        var alarm = playing
        alarm.pause = .heat
        var turn = playing
        turn.turn = TrialTurn(cue: .init(id: "a", number: 1, total: 2, title: "Cách mới", way: "sâu", strokes: 10, isRunning: true), next: nil)
        var claps = playing
        claps.watchSince = now
        for state in [alarm, turn, claps] { XCTAssertNil(darkAfter(state)) }
        // Five seconds from the moment the alarm is gone, not at once.
        var rest = ScreenRest()
        XCTAssertFalse(rest.isDue(at: now, after: 5, alarm))
        XCTAssertFalse(rest.isDue(at: now.addingTimeInterval(4), after: 5, playing))
        XCTAssertTrue(rest.isDue(at: now.addingTimeInterval(5), after: 5, playing))
    }
}
