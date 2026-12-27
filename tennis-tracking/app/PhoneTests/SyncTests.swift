import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class SyncTests: XCTestCase {
    private let strokes: [Double] = (0..<30).map { (index: Int) -> Double in
        let wobble = Double(index * index % 7) * 0.31
        return 100 + Double(index) * 5 + wobble
    }

    private func resolve(watch: [[Double]] = [], video: [[Double]] = [], hits: [Double] = []) -> (record: SyncRecord, failure: SyncFailure?) {
        SyncResolver.resolve(watchClaps: watch, videoClaps: video, watchStrokes: strokes, videoHits: hits, watchStart: 90, videoStart: 5090)
    }

    func testClapsWin() {
        let result = resolve(watch: [[95, 95.5, 96.6]], video: [[5097, 5097.5, 5098.6]])
        XCTAssertNil(result.failure)
        XCTAssertEqual(result.record.status, .unverified)
        XCTAssertEqual(result.record.b, 5002, accuracy: 1e-6)
    }

    func testStrokesReplaceMissingClaps() {
        let result = resolve(hits: strokes.map { $0 + 5003 })
        XCTAssertNil(result.failure)
        XCTAssertEqual(result.record.status, .unverified)
        XCTAssertEqual(result.record.b, 5003, accuracy: 0.01)
    }

    func testMatchShareIsCountedOnTheWatchStrokesAlone() {
        // The other player's hits double the sounds without making the match weaker.
        let both = strokes.map { $0 + 5003 } + strokes.map { $0 + 5005.2 }
        XCTAssertNil(resolve(hits: both).failure)
        // Under half of the Watch strokes: too few, even though every sound matches.
        XCTAssertEqual(resolve(hits: strokes.prefix(14).map { $0 + 5003 }).failure, .noClaps)
    }

    func testReasons() {
        XCTAssertEqual(resolve().failure, .noVideoSound)
        XCTAssertEqual(resolve(hits: [5100]).failure, .noClaps)
        // One group on the Watch, two equally good ones in the sound.
        let tie = resolve(watch: [[95, 95.5, 96.6]], video: [[5097, 5097.5, 5098.6], [5120, 5120.5, 5121.6]], hits: [5100])
        XCTAssertEqual(tie.failure, .clapsDisagree)
        XCTAssertEqual(tie.record.status, .failed)
    }

    func testGroupsFromOverlappingWindows() {
        XCTAssertEqual(ClapPairing.merged([[60, 60.5, 61.6], [3, 3.5, 4.6], [60.01, 60.5, 61.6]]).map { $0[0] }, [3, 60])
    }

    func testStrokeKeepsItsIdWithinAQuarterSecond() {
        let ids = StrokeIdentity.ids(for: [10.2, 20.3, 30], known: [("a", 10), ("b", 20), ("c", 30.1), ("d", 29.95)], within: TennisConfig.eventMatchSeconds)
        XCTAssertEqual(ids[0], "a")
        XCTAssertNotEqual(ids[1], "b")
        XCTAssertEqual(ids[2], "d")
    }
}
