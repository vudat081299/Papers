import CoreGraphics
import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// When the camera may take fewer pictures.
final class CameraPaceTests: XCTestCase {
    private let somebody = [CGRect(x: 0.4, y: 0.4, width: 0.05, height: 0.2)]

    private func options(_ change: (inout CaptureOptions) -> Void = { _ in }) -> CaptureOptions {
        var options = CaptureOptions()
        options.saves = true
        change(&options)
        return options
    }

    /// A film from 0 on: somebody is seen at 5 s, then nobody at 70 and 75 s; it is asked at 76 s.
    private func pace(_ options: CaptureOptions, seesSomebodyFirst: Bool = true, isDeaf: Bool = false) -> CameraPace {
        var pace = CameraPace(options, from: 0)
        if seesSomebodyFirst { pace.take(.people(somebody, at: 5)) }
        for time in [70.0, 75] { pace.take(.people([], at: time)) }
        if !isDeaf { pace.take(.heard(0...75)) }
        return pace
    }

    private func sound(at time: Double, isBall: Bool) -> SenseNews {
        .sound(CourtSound(.init(t: time, loudness: -20), confidence: isBall ? 0.9 : 0.1, options()))
    }

    func testAnEmptyCourtSlowsTheCamera() {
        XCTAssertTrue(pace(options()).isSlow(at: 76))
        XCTAssertFalse(pace(options { $0.emptyLooks = 3 }).isSlow(at: 76), "one look more is asked for")
        XCTAssertFalse(pace(options { $0.slowsEmptyCourt = false }).isSlow(at: 76))
        XCTAssertFalse(pace(options { $0.saves = false }).isSlow(at: 76))
    }

    func testTheFirstMinuteIsWhole() {
        var pace = CameraPace(options(), from: 0)
        pace.take(.people(somebody, at: 1))
        for time in stride(from: 5.0, through: 60, by: 5) { pace.take(.people([], at: time)) }
        pace.take(.heard(0...60))
        XCTAssertFalse(pace.isSlow(at: 59.9))
        XCTAssertTrue(pace.isSlow(at: 60))
    }

    func testWhoeverIsSeenOrHeardSpeedsItUpAtOnce() {
        var seen = pace(options())
        seen.take(.people(somebody, at: 76))
        XCTAssertFalse(seen.isSlow(at: 76))
        seen.take(.people([], at: 77))
        XCTAssertFalse(seen.isSlow(at: 77), "out of the picture for a moment")
        var heard = pace(options())
        heard.take(sound(at: 75, isBall: true))
        XCTAssertFalse(heard.isSlow(at: 76))
        heard.take(.heard(0...81))
        XCTAssertTrue(heard.isSlow(at: 81), "five seconds later nobody has come")
    }

    func testAnotherLoudSoundAndTheWatchChangeNothing() {
        var pace = pace(options())
        pace.take(sound(at: 75, isBall: false))
        pace.take(.swings(RecentSwings([75], until: 76)))
        XCTAssertTrue(pace.isSlow(at: 76))
    }

    func testEveryDoubtKeepsAllPictures() {
        XCTAssertFalse(pace(options(), seesSomebodyFirst: false).isSlow(at: 76), "nobody was ever found from here")
        XCTAssertFalse(pace(options(), isDeaf: true).isSlow(at: 76))
        var trial = pace(options())
        trial.isTrial = true
        XCTAssertFalse(trial.isSlow(at: 76))
        var failed = pace(options())
        failed.take(.people(nil, at: 76))
        XCTAssertFalse(failed.isSlow(at: 76))
        // A hot phone stops looking, or a look never ends.
        var stale = pace(options())
        stale.take(.heard(0...84))
        XCTAssertFalse(stale.isSlow(at: 84))
    }
}
