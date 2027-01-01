import Foundation
import XCTest
@testable import TennisCore

final class CaptureOptionsTests: XCTestCase {
    private func options(court: Bool, plays: Bool) -> CaptureOptions {
        var options = CaptureOptions()
        (options.saves, options.slowsEmptyCourt, options.thinsRests) = (true, court, plays)
        return options
    }

    func testTheFourWaysOfSaving() {
        for (court, plays) in [(false, false), (true, false), (false, true), (true, true)] {
            let options = options(court: court, plays: plays)
            XCTAssertEqual(options.slowsCamera, court)
            XCTAssertEqual(options.thinsFilm, plays)
            XCTAssertEqual(options.keeps, court || plays ? .thinned : .all)
        }
    }

    func testTheMainSwitchTurnsEverythingOff() {
        let options = CaptureOptions()
        XCTAssertFalse(options.slowsCamera || options.looksForPlays || options.thinsFilm || options.listens || options.watchesBall || options.hearsWatch)
        XCTAssertEqual(options.keeps, .all)
    }

    func testASwitchTurnsItsPartOff() {
        var options = options(court: false, plays: true)
        options.usesPicture = false
        XCTAssertTrue(options.listens && options.hearsWatch)
        XCTAssertFalse(options.watchesBall)
        options.usesSound = false
        XCTAssertFalse(options.listens)
        XCTAssertTrue(options.usesWatch)
        XCTAssertFalse(options.thinsFilm || options.hearsWatch, "the Watch alone finds no plays")
        options.slowsEmptyCourt = true
        XCTAssertTrue(options.slowsCamera)
        XCTAssertFalse(options.listens || options.watchesBall || options.hearsWatch)
    }

    func testAnOlderFileKeepsTheDefaultsItDoesNotKnow() throws {
        var expected = CaptureOptions()
        expected.restFPS = 1
        XCTAssertEqual(try JSONDecoder().decode(CaptureOptions.self, from: Data(#"{"rest_fps": 1, "from_the_future": 3}"#.utf8)), expected)
        XCTAssertEqual(expected.shutter, 100, "no flicker under lamps unless the player wants it otherwise")
        expected.shutter = 240
        XCTAssertEqual(try JSONDecoder().decode(CaptureOptions.self, from: JSONEncoder().encode(expected)), expected)
    }
}
