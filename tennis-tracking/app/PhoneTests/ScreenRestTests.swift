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

    func testTheTimeBeginsWithTheFilm() {
        var rest = ScreenRest()
        XCTAssertFalse(rest.isDue(at: now, after: 5, playing), "not at once after Start")
        XCTAssertFalse(rest.isDue(at: now.addingTimeInterval(4), after: 5, playing))
        XCTAssertTrue(rest.isDue(at: now.addingTimeInterval(5), after: 5, playing))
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
        var waiting = playing
        waiting.watch = .notRecording("Watch chưa trả lời.")
        XCTAssertNil(darkAfter(waiting), "the first minute, before the alarm")
        var block = turn
        block.watch = .lost
        XCTAssertNil(darkAfter(block), "a block of a trial behind the warning")
        // Five seconds from the moment the alarm is gone, not at once.
        var rest = ScreenRest()
        XCTAssertFalse(rest.isDue(at: now, after: 5, alarm))
        XCTAssertFalse(rest.isDue(at: now.addingTimeInterval(4), after: 5, playing))
        XCTAssertTrue(rest.isDue(at: now.addingTimeInterval(5), after: 5, playing))
    }

    /// Whoever plays does not stand at the phone.
    func testNoWarningKeepsTheScreenOnWhileItFilms() {
        var lost = playing
        lost.watch = .lost
        var silent = playing
        (silent.watch, silent.isWatchMissing) = (.notRecording("Mở app trên Watch."), true)
        var weak = playing
        weak.warning = "Pin còn 12%"
        var moved = playing
        (moved.move, moved.hasLines) = (.moved, true)
        for state in [lost, silent, weak, moved] {
            XCTAssertEqual(darkAfter(state), 5)
            XCTAssertNil(darkAfter(state, seconds: 0), "switched off")
            XCTAssertNil(darkAfter(state, isAsking: true))
        }
        XCTAssertEqual(lost.darkLine(at: now), "Mất liên lạc với Watch")
        XCTAssertEqual(silent.darkLine(at: now), "Watch đã ngừng ghi")
        XCTAssertEqual(weak.darkLine(at: now), "Pin còn 12%")
        weak.watch = .lost
        XCTAssertEqual(weak.darkLine(at: now), "Mất liên lạc với Watch · Pin còn 12%")
        XCTAssertNil(playing.darkLine(at: now))
    }
}
