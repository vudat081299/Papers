import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class SyncTests: XCTestCase {
    private let strokes: [Double] = SessionFixture.rallies.map { $0 + 100 }

    private func resolve(watch: [[Double]] = [], video: [[Double]] = [], hits: [Double] = [],
                         starts: SyncResolver.Starts = .init(watch: 90, video: 5090)) -> (record: SyncRecord, failure: SyncFailure?) {
        SyncResolver.resolve(watchClaps: watch, videoClaps: video, watchStrokes: strokes, videoHits: hits, starts: starts)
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

    /// Each device heard one group the other did not, in the same rhythm and 15 minutes apart.
    func testClapsThatContradictTheStrokesAreLeftOut() {
        let result = resolve(watch: [[95, 95.5, 96.7]], video: [[5400, 5400.52, 5401.72]], hits: strokes.map { $0 + 5000 })
        XCTAssertNil(result.failure)
        XCTAssertEqual(result.record.b, 5000, accuracy: 0.01)
        XCTAssertTrue(result.record.anchors.isEmpty)
        // The right pair among wrong ones: the strokes say which.
        let both = resolve(watch: [[95, 95.5, 96.7]], video: [[5095, 5095.5, 5096.7], [5400, 5400.52, 5401.72]], hits: strokes.map { $0 + 5000 })
        XCTAssertEqual(both.record.anchors.map(\.tVideo), [5095, 5095.5, 5096.7])
        XCTAssertEqual(both.record.strokeOffsetS ?? 9, 0, accuracy: 0.01)
    }

    func testRealTimeRulesOutFarPairs() {
        // Watch clock 1000 behind real time, video clock 1000 − 5000.3: the offset is 5000.3 give or take a second.
        let starts = SyncResolver.Starts(watch: 90, video: 5500, watchClock: 1000, videoClock: ClockAnchor(unix: 1000, uptime: 5000.3))
        let (watch, near, far) = ([[95, 95.5, 96.7]], [5096.0, 5096.5, 5097.7], [5200, 5200.5, 5201.7])
        XCTAssertEqual(resolve(watch: watch, video: [near, far], starts: starts).record.b, 5001, accuracy: 0.01)
        XCTAssertEqual(resolve(watch: watch, video: [far], starts: starts).failure, .clapsDisagree)
    }

    /// Fed by a machine, every stroke but one also fits one ball later. Only the claps can tell.
    func testEvenStrokesNeedClaps() {
        let (even, starts) = ((0..<40).map { 100 + Double($0) * 5 }, SyncResolver.Starts(watch: 90, video: 5090))
        func resolve(_ claps: [[Double]]) -> SyncRecord {
            SyncResolver.resolve(watchClaps: claps, videoClaps: claps.map { $0.map { $0 + 5000 } }, watchStrokes: even,
                                 videoHits: even.dropFirst(3).map { $0 + 5000 }, starts: starts).record
        }
        XCTAssertEqual(resolve([]).status, .failed)
        let both = resolve([[92, 92.5, 93.7], [302, 302.6, 303.7]])
        XCTAssertEqual(both.status, .unverified)
        XCTAssertEqual(both.b, 5000, accuracy: 0.01)
    }

    func testNoiseIsNotAMatch() {
        var random = SplitMix64(seed: 4)
        let noise = (0..<400).map { _ in 5000 + Double(random.next() % 300_000) / 1000 }
        XCTAssertEqual(resolve(hits: noise).record.status, .failed)
    }

    func testTheOtherPlayerDoesNoHarm() {
        let own = strokes.map { $0 + 5003 }
        let answered = strokes.enumerated().map { index, t in t + 5003 + 1.3 + Double(index * 7 % 12) / 10 }
        XCTAssertEqual(resolve(hits: own + answered).record.b, 5003, accuracy: 0.01)
        // Always the same time after the player: either could be the player.
        XCTAssertEqual(resolve(hits: own + own.map { $0 + 2.2 }).failure, .noClaps)
        // Fewer than twenty: too few, even though every sound matches.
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
