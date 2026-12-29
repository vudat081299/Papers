import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// What is kept while filming, with made-up pictures and sound.
final class FilmFilterTests: XCTestCase {
    private static let start = 1_000.0
    private static let rate = 16_000.0

    /// Quiet noise with sharp knocks, a tenth of a second from `from` on. Always the same.
    private func sound(from: Double, knocks: [Double]) -> [Float] {
        (0..<Int(Self.rate / 10)).map { index in
            let time = from + Double(index) / Self.rate
            var value = 0.004 * sin(Double((index * 7919) % 6007))
            for knock in knocks where time >= knock && time < knock + 0.03 { value += 0.8 * exp(-(time - knock) * 90) * sin((time - knock) * 2 * .pi * 3_000) }
            return Float(value)
        }
    }

    /// Runs `seconds` of filming at two key frames a second and returns which half seconds were kept, in seconds since the start.
    private func kept(_ seconds: Int, knocks: [Double], silence: ClosedRange<Double>? = nil, isZero: Bool = false, look: ((Double) -> Bool?)? = nil,
                      block: ClosedRange<Double>? = nil) -> (kept: [Double], filter: PlayFilter) {
        var filter = PlayFilter(from: Self.start)
        var film = WaitingFilm<Double>()
        var kept: [Double] = []
        for tenth in 0..<seconds * 10 {
            let time = Double(tenth) / 10
            let host = Self.start + time
            if let block, abs(time - block.lowerBound) < 0.01 { filter.setBlock(since: host, now: host) }
            if let block, abs(time - block.upperBound) < 0.01 { filter.setBlock(since: nil, now: host) }
            if let look, tenth % 10 == 0 {
                filter.startLook(at: host)
                filter.endLook(at: host, sees: look(time))
            }
            if silence.map({ $0.contains(time) }) ?? false {
                if isZero { filter.hear([Float](repeating: 0, count: 1600), rate: Self.rate, at: host) }
            } else {
                filter.hear(sound(from: time, knocks: knocks), rate: Self.rate, at: host)
            }
            film.add(frame: time, at: host, isKey: tenth % 5 == 0, bytes: 1)
            kept += film.settle { filter.verdict($0, now: host) }.frames
        }
        let end = Self.start + Double(seconds)
        kept += film.settle(isOver: true) { filter.verdict($0, now: end) }.frames
        return (kept, filter)
    }

    func testRestsAreLeftOutAndPlaysAreWhole() {
        let kept = kept(200, knocks: [100, 101.5, 103]).kept
        XCTAssertEqual(kept.filter { $0 < 60 }.count, 600, "the first minute is always kept")
        XCTAssertTrue(stride(from: 97.1, to: 105.9, by: 0.1).allSatisfy { time in kept.contains { abs($0 - time) < 0.01 } })
        XCTAssertFalse(kept.contains { $0 > 61 && $0 < 96 })
        // What nobody can judge any more at Stop is kept, the rest before it is not.
        XCTAssertFalse(kept.contains { $0 > 107 && $0 < 194 })
        XCTAssertTrue(kept.contains { $0 > 198 })
        XCTAssertEqual(kept, kept.sorted())
    }

    func testAKnockWithNobodyThereCountsOnlyOnceSomebodyWasSeen() {
        XCTAssertFalse(kept(140, knocks: [100], look: { $0 < 50 }).kept.contains { $0 > 62 && $0 < 130 })
        XCTAssertTrue(kept(140, knocks: [100], look: { _ in false }).kept.contains { abs($0 - 100) < 0.01 }, "the camera may simply find nobody from there")
        XCTAssertTrue(kept(140, knocks: [100], look: { $0 < 50 ? true : nil }).kept.contains { abs($0 - 100) < 0.01 }, "looks that failed say nothing")
    }

    func testWithoutSoundEverythingIsKept() {
        for isZero in [false, true] {
            let kept = kept(200, knocks: [], silence: 90...130, isZero: isZero).kept
            XCTAssertTrue(stride(from: 88.0, to: 132, by: 0.1).allSatisfy { time in kept.contains { abs($0 - time) < 0.01 } })
            XCTAssertFalse(kept.contains { $0 > 62 && $0 < 85 })
            XCTAssertFalse(kept.contains { $0 > 140 && $0 < 190 })
        }
        XCTAssertEqual(kept(120, knocks: [], silence: 0...200).kept.count, 1_200, "a film without a microphone")
    }

    func testABlockOfATrialIsKeptWhole() {
        let kept = kept(200, knocks: [], block: 90...120).kept
        XCTAssertTrue(stride(from: 88.0, to: 122, by: 0.1).allSatisfy { time in kept.contains { abs($0 - time) < 0.01 } })
        XCTAssertFalse(kept.contains { ($0 > 62 && $0 < 85) || ($0 > 125 && $0 < 190) })
    }

    func testALookThatNeverEndsHoldsNothingUp() {
        var filter = PlayFilter(from: 0)
        for tenth in 0..<1_200 { filter.hear(sound(from: Double(tenth) / 10, knocks: []), rate: Self.rate, at: Double(tenth) / 10) }
        filter.startLook(at: 100)
        XCTAssertEqual(filter.verdict(100...100.5, now: 102), .wait)
        XCTAssertEqual(filter.verdict(100...100.5, now: 120), .drop)
    }

    // MARK: The queue

    func testGroupsGoTogetherWithTheirSound() {
        var film = WaitingFilm<String>()
        XCTAssertFalse(film.add(frame: "lost", at: 0.9, isKey: false, bytes: 1), "it needs a picture that is not here")
        for (index, time) in stride(from: 1.0, to: 3, by: 0.25).enumerated() {
            film.add(frame: "p\(time)", at: time, isKey: index % 2 == 0, bytes: 1)
            film.add(sound: "s\(time)", at: time + 0.1)
        }
        var ready = film.settle { $0.contains(1.6) ? .drop : .keep }
        XCTAssertEqual(ready.frames, ["p1.0", "p1.25", "p2.0", "p2.25"])
        XCTAssertEqual(ready.sound, ["s1.0", "s1.25", "s2.0", "s2.25"])
        XCTAssertEqual(film.keptSeconds, 1, accuracy: 1e-9)
        // Late sound of a group that is decided.
        film.add(sound: "late", at: 2.45)
        ready = film.settle { _ in .wait }
        XCTAssertEqual(ready.sound, [])
        XCTAssertEqual(ready.frames, [])
        ready = film.settle(isOver: true) { _ in .wait }
        XCTAssertEqual(ready.frames, ["p2.5", "p2.75"])
    }

    func testMemoryHasACeiling() {
        var film = WaitingFilm<Int>(maxSeconds: 5, maxBytes: 1_000)
        var kept = 0
        for index in 0..<100 {
            film.add(frame: index, at: Double(index) / 2, isKey: true, bytes: 1)
            kept += film.settle { _ in .wait }.frames.count
        }
        XCTAssertEqual(kept, 89, "what waits longer than five seconds is kept without a verdict")
        film.add(frame: 100, at: 50, isKey: true, bytes: 2_000)
        XCTAssertEqual(film.settle { _ in .wait }.frames.count, 11, "and so is what weighs too much")
    }

    func testABreakBelongsToNoGroup() {
        var film = WaitingFilm<String>()
        film.add(frame: "a", at: 0, isKey: true, bytes: 1)
        film.add(sound: "in the break", at: 5)
        film.add(frame: "b", at: 10, isKey: true, bytes: 1)
        film.add(sound: "after", at: 10.1)
        film.add(frame: "c", at: 10.4, isKey: true, bytes: 1)
        XCTAssertEqual(film.settle { _ in .keep }.sound, ["after"])
        XCTAssertEqual(film.keptSeconds, 0.4, accuracy: 1e-9)
    }
}
