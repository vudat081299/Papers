import XCTest
@testable import TennisCore

/// What the Watch shows while a session is played.
final class PlayTests: XCTestCase {
    // MARK: Swings

    func testLivePeaksAgreeWithThePeaksOfTheWholeRecordingAtEveryMoment() {
        var random = SplitMix64(seed: 7)
        let t = (0..<400).map { Double($0) / 10 }
        // Whole numbers, so that flat tops and equal peaks happen.
        let values = t.map { _ in Double(random.next() % 9) }
        var live = LivePeaks(minHeight: 4, minSeparation: 0.8)
        var settled: [Double] = []
        for end in t.indices {
            live.add(t: t[end], value: values[end])
            let whole = Peaks.find(t: Array(t[...end]), values: Array(values[...end]), minHeight: 4, minSeparation: 0.8)
            XCTAssertEqual(live.times, whole.map { t[$0] }, "after \(end + 1) values")
            // Settled is what no future can change, and the highest within reach does not wait longer than its reach and a flat top.
            XCTAssertEqual(Array(live.settled.map(\.t).prefix(settled.count)), settled)
            settled = live.settled.map(\.t)
            for peak in whole where t[peak] <= t[end] - 1.2 {
                let near = t.indices.filter { $0 != peak && $0 <= end && abs(t[$0] - t[peak]) < 0.85 }
                if near.allSatisfy({ values[$0] < values[peak] }) { XCTAssertTrue(settled.contains(t[peak])) }
            }
        }
    }

    func testLivePeaksLeaveOutWhatGoesBackInTime() {
        var live = LivePeaks(minHeight: 1, minSeparation: 0.5)
        for (t, value) in [(1.0, 0.0), (2, 3), (1.5, 9), (2, 9), (3, 0)] { live.add(t: t, value: value) }
        XCTAssertEqual(live.times, [2])
    }

    func testUnreadableChunkGivesNoNumber() throws {
        let file = FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
        try Data("nothing".utf8).write(to: file)
        defer { try? FileManager.default.removeItem(at: file) }
        XCTAssertNil(SwingCounter.times(in: [file]))
        XCTAssertEqual(SwingCounter.times(in: []), [])
    }

    // MARK: Claps

    /// The rhythm at `now`, after claps at the given times.
    private func rhythm(_ claps: [Double], now: Double) -> (claps: Int, isComplete: Bool) {
        var listener = ClapListener()
        listener.add((0...Int((now * 100).rounded())).map { i in
            let isClap = claps.contains { Int(($0 * 100).rounded()) == i }
            return MotionSample(t: Double(i) / 100, seq: UInt32(i), acc: Vec3(x: isClap ? 4 : 0.2, y: 0, z: 0), gyro: .zero, gravity: .zero, quat: .zero)
        })
        return (listener.rhythm.claps, listener.rhythm.isComplete)
    }

    func testEachClapLightsUpAndTheThirdCompletesTheRhythm() {
        XCTAssertEqual(rhythm([], now: 1).claps, 0)
        XCTAssertEqual(rhythm([1], now: 1.1).claps, 1)
        XCTAssertEqual(rhythm([1, 1.5], now: 1.6).claps, 2)
        XCTAssertTrue(rhythm([1, 1.5, 2.7], now: 2.75) == (3, false), "a stronger clap could still take its place")
        XCTAssertTrue(rhythm([1, 1.5, 2.7], now: 3) == (3, true))
    }

    func testAWrongRhythmStartsAgain() {
        XCTAssertEqual(rhythm([1], now: 2).claps, 0, "the second clap did not come")
        XCTAssertEqual(rhythm([1, 1.5], now: 3.3).claps, 0, "the third clap did not come")
        XCTAssertEqual(rhythm([1, 2], now: 2.1).claps, 1, "too slow: the second counts as a first one")
        XCTAssertEqual(rhythm([1, 1.5, 2], now: 2.1).claps, 2, "too fast: the last two count as the first two")
        XCTAssertTrue(rhythm([1, 1.5, 2, 3.2], now: 3.5) == (3, true))
        XCTAssertEqual(rhythm([1, 1.1], now: 1.2).claps, 1, "one clap that rings")
    }

    // MARK: Blocks

    private func block(_ id: String = "a", isRunning: Bool) -> BlockCue {
        BlockCue(id: id, number: 1, total: 13, title: "Cách mới", way: "", strokes: 10, isRunning: isRunning)
    }

    func testSwingsOfABlockCountFromItsStart() {
        var start = BlockStart()
        start.follow(block(isRunning: false), at: 100)
        XCTAssertNil(start.count(of: [90, 99]))
        start.follow(block(isRunning: true), at: 103)
        start.follow(block(isRunning: true), at: 130)
        XCTAssertEqual(start.count(of: [90, 102, 103, 110, 131]), 3)
        start.follow(block("b", isRunning: false), at: 150)
        XCTAssertNil(start.count(of: [90, 110]))
    }

    func testABlockWhoseStartWasMissedHasNoCount() {
        var start = BlockStart()
        start.follow(block(isRunning: true), at: 100)
        XCTAssertNil(start.count(of: [110]), "the app was opened in the middle of it")
        start.follow(block("b", isRunning: false), at: 100)
        start.follow(block("b", isRunning: true), at: 140)
        XCTAssertNil(start.count(of: [150]), "it began while the iPhone was out of reach")
        start.follow(nil, at: 141)
        XCTAssertNil(start.count(of: [150]))
    }

    // MARK: Summary

    private var progress: RecordingProgress {
        var progress = RecordingProgress()
        (progress.firstT, progress.lastT) = (100, 250)
        progress.swings = [101, 110, 230]
        return progress
    }

    func testSummaryPutsSwingsAndMarksInTheirMinutes() {
        let summary = PlaySummary(progress: progress, marks: [165, 170], measuresSwing: true)
        XCTAssertEqual(summary.seconds, 150)
        XCTAssertEqual(summary.swings, 3)
        XCTAssertEqual(summary.marks, 2)
        XCTAssertEqual(summary.series.ticks.map(\.strokes), [2, 0, 1])
        XCTAssertEqual(summary.series.marks, [1])
    }

    func testSummaryWithoutATrueNumberShowsOnlyTimeAndMarks() {
        var broken = progress
        broken.knowsAllSwings = false
        for summary in [PlaySummary(progress: progress, marks: [165], measuresSwing: false), PlaySummary(progress: broken, marks: [165], measuresSwing: true)] {
            XCTAssertNil(summary.swings)
            XCTAssertEqual(summary.series.ticks.map(\.strokes), [0, 0, 0])
            XCTAssertEqual(summary.series.marks, [1])
        }
        XCTAssertEqual(PlaySummary(progress: RecordingProgress(), marks: [], measuresSwing: true).series, .empty)
    }

    // MARK: Faces

    func testFaceShowsWhatMattersNow() {
        func face(marked: Bool = false, listening: Bool = false, block: Bool = false, _ issues: [RecordingIssue] = []) -> PlayFace {
            PlayFace(isJustMarked: marked, isListening: listening, hasBlock: block, issues: issues)
        }
        XCTAssertEqual(face(), .playing)
        XCTAssertEqual(face([.gaps, .otherWrist]), .playing)
        XCTAssertEqual(face([.camera(.silent)]), .alarm)
        XCTAssertEqual(face(block: true, [.camera(.silent)]), .block)
        XCTAssertEqual(face(listening: true, block: true), .claps)
        XCTAssertEqual(face(marked: true, [.noSamples]), .marked)
    }

    func testClapsMakeRoomForABlockOrAnAlarm() {
        XCTAssertFalse(PlayFace.endsClaps(block: nil, issues: [.batteryLow, .otherWrist]))
        XCTAssertFalse(PlayFace.endsClaps(block: block(isRunning: false), issues: []))
        XCTAssertTrue(PlayFace.endsClaps(block: block(isRunning: true), issues: []))
        XCTAssertTrue(PlayFace.endsClaps(block: nil, issues: [.camera(.stopped(""))]))
    }
}
