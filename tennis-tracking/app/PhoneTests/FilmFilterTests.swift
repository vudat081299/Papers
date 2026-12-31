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

    private func options(_ change: (inout CaptureOptions) -> Void = { _ in }) -> CaptureOptions {
        var options = CaptureOptions()
        options.saves = true
        change(&options)
        return options
    }

    /// Films `seconds` at ten pictures a second, every fifth a key frame, and returns the times of the stored ones, in seconds since the start.
    /// `sounds` are told a second late, `swings` every three seconds. `lost`: that message of the Watch never arrives.
    private func stored(_ seconds: Int, _ options: CaptureOptions, sounds: [Double] = [], unsure: [Double] = [], swings: [Double]? = nil,
                        deaf: ClosedRange<Double>? = nil, isBlind: Bool = false, trial: ClosedRange<Double>? = nil, lost: (Double) -> Bool = { _ in false }) -> [Double] {
        var filter = PlayFilter(options, from: Self.start)
        var film = WaitingFilm<Double>(maxSeconds: 1_000, maxBytes: .max)
        var stored: [Double] = []
        for tenth in 0..<seconds * 10 {
            let time = Double(tenth) / 10, host = Self.start + time
            if let trial, abs(time - trial.lowerBound) < 0.01 { filter.setTrial(since: host, now: host) }
            if let trial, abs(time - trial.upperBound) < 0.01 { filter.setTrial(since: nil, now: host) }
            for (list, isBall) in [(sounds, true), (unsure, false)] {
                for sound in list where abs(sound + 1 - time) < 0.05 {
                    filter.take(.sound(CourtSound(.init(t: Self.start + sound, loudness: -20), confidence: isBall ? 0.9 : 0.1, options)))
                }
            }
            if time > 1, deaf?.contains(time) != true {
                let from = deaf.map { time > $0.upperBound ? $0.upperBound : 0 } ?? 0
                if time - 1 > from { filter.take(.heard(Self.start + from...host - 1)) }
            }
            if time > 1, !isBlind { filter.take(.watched(Self.start...host - 1)) }
            if let swings, tenth % 30 == 0, !lost(time) {
                filter.take(.swings(RecentSwings(swings.filter { $0 < time - 1.5 }, until: time - 1.5).moved(by: Self.start)))
            }
            film.add(frame: time, at: host, isKey: tenth % 5 == 0, bytes: 1)
            stored += film.settle { filter.verdict($0, now: host) }.frames
        }
        return stored + film.settle(isOver: true) { _ in .wait }.frames
    }

    private func count(_ stored: [Double], _ range: Range<Double>) -> Int { stored.filter { range.contains($0 + 0.001) }.count }
    private func isWhole(_ stored: [Double], _ range: Range<Double>) -> Bool { count(stored, range) == Int(((range.upperBound - range.lowerBound) * 10).rounded()) }

    // MARK: Blocks

    func testRestsAreThinnedAndPlaysAreWhole() {
        let film = stored(400, options(), sounds: [115, 118, 121, 125], swings: [])
        XCTAssertTrue(isWhole(film, 0..<60), "the first minute")
        XCTAssertTrue(isWhole(film, 110..<130), "a play over the edge of two blocks, with five seconds on both sides")
        XCTAssertEqual(count(film, 61..<109), 96, "two pictures a second in a rest")
        XCTAssertEqual(count(film, 131..<299), 336)
        XCTAssertTrue(isWhole(film, 300..<400), "what still waited at Stop")
        XCTAssertEqual(film, film.sorted())
    }

    func testARestHasAsManyPicturesAsWasChosen() {
        // Key frames are half a second apart here, so five a second are for the encoder.
        for (rate, pictures) in [(1, 50), (2, 100)] { XCTAssertEqual(count(stored(300, options { $0.restFPS = rate }, swings: []), 65..<115), pictures) }
        var film = WaitingFilm<Int>(maxSeconds: .infinity, maxBytes: .max)
        for index in 0..<100 { film.add(frame: index, at: Double(index) / 60, isKey: index % 12 == 0, bytes: 1) }
        XCTAssertEqual(film.settle { _ in .thin(perSecond: 5) }.frames, stride(from: 0, to: 96, by: 12).map { $0 })
    }

    @MainActor
    func testOnePictureASecondIsNoLongerAChoice() async throws {
        let store = try XCTUnwrap(UserDefaults(suiteName: "rests-\(UUID().uuidString)"))
        for (old, new) in [(1, 2), (2, 2), (5, 5)] {
            store.set(try JSONEncoder().encode(options { ($0.restFPS, $0.emptyFPS, $0.marginS) = (old, old, 8) }), forKey: "capture")
            let read = AppSettings(store: store).capture
            XCTAssertEqual(read, options { ($0.restFPS, $0.emptyFPS, $0.marginS) = (new, new, 8) })
        }
    }

    func testABlockWaitsForTheWatch() {
        var filter = PlayFilter(options(), from: 0)
        filter.take(.heard(0...130))
        XCTAssertEqual(filter.verdict(60...60.5, now: 179.9), .wait)
        XCTAssertEqual(filter.verdict(119.5...120, now: 179.9), .wait)
        XCTAssertEqual(filter.verdict(60...60.5, now: 180), .thin(perSecond: 2), "the Watch never said a word")
        // It tells of a swing after fifty seconds of silence.
        filter.take(.swings(RecentSwings([100], until: 150)))
        XCTAssertEqual(filter.verdict(100...100.5, now: 180), .keep)
        XCTAssertEqual(PlayFilter.waitS(options { ($0.usesWatch, $0.marginS, $0.playEndS) = (false, 10, 8) }), 21)
    }

    /// Two minutes at sixty pictures a second wait for their verdict when the player stops, or leaves the app.
    func testStopLosesNoPictureThatWaits() {
        let filter = PlayFilter(options(), from: 0)
        var film = WaitingFilm<Int>(maxSeconds: PlayFilter.blockS + PlayFilter.waitS(options()) + 5, maxBytes: 260_000_000)
        var frames: [Int] = []
        for index in 3_600..<10_790 {
            let time = Double(index) / 60
            film.add(frame: index, at: time, isKey: index % 30 == 0, bytes: 25_000)
            frames += film.settle { filter.verdict($0, now: time) }.frames
        }
        XCTAssertEqual(frames, [], "the Watch may still speak")
        XCTAssertEqual(FilmBacklog(seconds: film.seconds, bytes: film.bytes).blocks, 2)
        XCTAssertEqual(film.settle(isOver: true) { _ in .wait }.frames.count, 7_190)
    }

    func testSwingsThatComeLateCount() {
        let film = stored(300, options(), swings: [100]) { (99..<150).contains($0) }
        XCTAssertTrue(isWhole(film, 95..<105))
        XCTAssertEqual(count(film, 106..<116), 20)
    }

    // MARK: Doubt

    func testWithoutSoundEverythingIsKept() {
        let film = stored(400, options(), swings: [], deaf: 100...150)
        XCTAssertTrue(isWhole(film, 95..<155))
        XCTAssertEqual(count(film, 61..<90), 58)
        XCTAssertEqual(count(film, 160..<200), 80)
        XCTAssertEqual(stored(300, options(), swings: [], deaf: 0...300).count, 3_000, "a film without a microphone")
    }

    /// The Watch is out of reach whenever the player runs far from the phone, so no picture is left out on its word alone.
    func testTheWatchAloneLeavesNothingOut() {
        let onlyWatch = options { ($0.usesSound, $0.usesPicture) = (false, false) }
        XCTAssertFalse(onlyWatch.thinsFilm)
        XCTAssertTrue(options().thinsFilm)
        XCTAssertEqual(stored(400, onlyWatch, swings: [70], isBlind: true).count, 4_000)
        XCTAssertEqual(stored(400, options { $0.usesPicture = false }, swings: [70], deaf: 0...400).count, 4_000, "the microphone hears nothing")
        XCTAssertEqual(stored(400, options { $0.usesSound = false }, swings: [70], isBlind: true).count, 4_000, "nobody looks at the pictures")
    }

    func testTheWatchHelps() {
        let film = stored(400, options { $0.usesSound = false }, swings: [100]) { $0 > 130 }
        XCTAssertTrue(isWhole(film, 95..<105))
        XCTAssertEqual(count(film, 110..<230), 240, "its silence keeps nothing while the pictures are looked at")
    }

    /// The next court is heard all the time, and the player has switched the sound off.
    func testWhatIsSwitchedOffKeepsNoPictures() {
        let withoutSound = options { $0.usesSound = false }
        let film = stored(400, withoutSound, sounds: [90, 93, 96, 99], unsure: [150], swings: [200])
        XCTAssertEqual(count(film, 65..<190), 250, "two pictures a second")
        XCTAssertTrue(isWhole(film, 195..<205))
    }

    func testASoundThatMayBeSomethingElse() {
        XCTAssertTrue(isWhole(stored(300, options(), unsure: [100], swings: []), 95..<105))
        XCTAssertEqual(count(stored(300, options { $0.keepsUnsureSounds = false }, unsure: [100], swings: []), 95..<105), 20)
    }

    func testATurnOfATrialIsKeptWhole() {
        let film = stored(400, options(), swings: [], trial: 90...150)
        XCTAssertTrue(isWhole(film, 85..<155))
        XCTAssertEqual(count(film, 160..<200), 80)
    }

    func testCoverage() {
        var coverage = Coverage()
        coverage.add(0...10)
        coverage.add(0...12)
        coverage.add(20...30)
        XCTAssertTrue(coverage.covers(3...12))
        XCTAssertFalse(coverage.covers(11...21))
        coverage.add(11...20)
        XCTAssertTrue(coverage.covers(11...21))
        coverage.forget(before: 40)
        XCTAssertFalse(coverage.covers(25...26))
    }

    // MARK: The queue

    func testGroupsGoTogetherWithTheirSound() {
        var film = WaitingFilm<String>(maxSeconds: 60, maxBytes: .max)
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

    func testAThinnedGroupKeepsItsKeyFrameAndAllItsSound() {
        var film = WaitingFilm<String>(maxSeconds: 60, maxBytes: .max)
        for (index, time) in stride(from: 1.0, to: 3, by: 0.25).enumerated() {
            film.add(frame: "p\(time)", at: time, isKey: index % 2 == 0, bytes: 1)
            film.add(sound: "s\(time)", at: time + 0.1)
        }
        XCTAssertEqual(film.seconds, 1.75)
        XCTAssertEqual(film.bytes, 8)
        let ready = film.settle { _ in .thin(perSecond: 2) }
        XCTAssertEqual(ready.frames, ["p1.0", "p1.5", "p2.0"])
        XCTAssertEqual(ready.sound, ["s1.0", "s1.25", "s1.5", "s1.75", "s2.0", "s2.25"])
        XCTAssertEqual(film.keptSeconds, 0)
        XCTAssertEqual(film.bytes, 2)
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
        var film = WaitingFilm<String>(maxSeconds: 60, maxBytes: .max)
        film.add(frame: "a", at: 0, isKey: true, bytes: 1)
        film.add(sound: "in the break", at: 5)
        film.add(frame: "b", at: 10, isKey: true, bytes: 1)
        film.add(sound: "after", at: 10.1)
        film.add(frame: "c", at: 10.4, isKey: true, bytes: 1)
        XCTAssertEqual(film.settle { _ in .keep }.sound, ["after"])
        XCTAssertEqual(film.keptSeconds, 0.4, accuracy: 1e-9)
    }

    // MARK: Sound in its place

    /// Sound as the writer lays it: end to end. Returns where it puts the sound that came at each time.
    private func lay(_ sounds: [(time: Double, count: Int)], from start: Double) -> (places: [Double], silences: [Int]) {
        var line = SoundLine(from: start)
        var (written, places, silences) = (0, [Double](), [Int]())
        for sound in sounds {
            while case let silent = line.silence(before: sound.time, rate: Self.rate), silent > 0 {
                silences.append(silent)
                written += silent
                line.add(from: line.end, count: silent, rate: Self.rate)
            }
            places.append(start + Double(written) / Self.rate)
            // What lies before the first picture is cut off.
            written += sound.count - Int((max(0, start - sound.time) * Self.rate).rounded())
            line.add(from: sound.time, count: sound.count, rate: Self.rate)
        }
        return (places, silences)
    }

    func testABreakInTheSoundIsFilledSoThatNothingMovesUp() {
        let count = Int(Self.rate / 10)
        let before: [Double] = (0..<30).map { Self.start - 0.05 + Double($0) / 10 }
        let after: [Double] = (0..<20).map { Self.start + 75.313 + Double($0) / 10 }
        let times = before + after
        let (places, silences) = lay(times.map { ($0, count) }, from: Self.start)
        for (place, time) in zip(places, times) { XCTAssertEqual(place, max(Self.start, time), accuracy: 0.001) }
        XCTAssertLessThanOrEqual(silences.max() ?? 0, Int(Self.rate * 1.03), "an hour of silence must not lie in memory")
    }

    func testSoundThatOnlyTremblesGetsNoSilence() {
        let count = Int(Self.rate / 10)
        let times: [Double] = (0..<600).map { index in
            let tremble = index.isMultiple(of: 2) ? 0.004 : -0.004
            return Self.start + Double(index) / 10 + tremble
        }
        XCTAssertEqual(lay(times.map { ($0, count) }, from: Self.start).silences, [])
    }

    func testAClockThatDriftsIsCaughtUpWith() {
        let count = Int(Self.rate / 10)
        // One part in ten thousand slow: 0.7 seconds after two hours.
        let times: [Double] = (0..<72_000).map { Self.start + Double($0) / 10 * 1.0001 }
        let places = lay(times.map { ($0, count) }, from: Self.start).places
        for (place, time) in zip(places, times) where abs(place - time) > 0.021 { return XCTFail("\(place) for \(time)") }
    }
}
