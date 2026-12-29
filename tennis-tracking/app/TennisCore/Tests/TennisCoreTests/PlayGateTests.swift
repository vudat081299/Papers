import Foundation
import XCTest
@testable import TennisCore

/// Which parts of the film are kept while it is made. It must agree with what is found in the whole film afterwards.
final class PlayGateTests: XCTestCase {
    private static let rate = 16_000.0

    /// Steady noise with short loud sounds at the given times, counted from the start.
    private func sound(_ hits: [Double], seconds: Double, seed: UInt64 = 1) -> [Float] {
        var random = SplitMix64(seed: seed)
        func noise() -> Float { Float(Double(random.next() % 20_001) / 10_000 - 1) }
        var samples = (0..<Int(seconds * Self.rate)).map { _ in noise() * 0.004 }
        for (index, hit) in hits.enumerated() {
            let start = Int(hit * Self.rate)
            for i in 0..<400 where start + i < samples.count { samples[start + i] += noise() * Float(exp(-Double(i) / 100)) * (index % 3 == 0 ? 0.6 : 0.25) }
        }
        return samples
    }

    private func randomHits(until end: Double, seed: UInt64) -> [Double] {
        var random = SplitMix64(seed: seed)
        var hits: [Double] = [], t = 1.0
        while t < end - 1 {
            hits.append(t)
            t += [0.1, 0.22, 0.3, 0.8, 1.4, 4, 9, 20][Int(random.next() % 8)]
        }
        return hits
    }

    /// Feeds pieces of uneven length, as a microphone does.
    private func listen(_ samples: [Float], from start: Double, each: (inout HitListener, [Double], Double) -> Void) {
        var listener = HitListener(sampleRate: Self.rate)
        var position = 0
        var piece = 0
        while position < samples.count {
            let end = min(position + [1024, 700, 1601][piece % 3], samples.count)
            let hits = listener.add(Array(samples[position..<end]), at: start + Double(position) / Self.rate)
            each(&listener, hits, start + Double(end) / Self.rate)
            position = end
            piece += 1
        }
    }

    func testTheListenerHearsWhatIsFoundAfterwards() {
        let hits = randomHits(until: 150, seed: 5)
        let samples = sound(hits, seconds: 152)
        let whole = ClapFinder.onsets(samples: samples, sampleRate: Self.rate, startTime: 700)
        XCTAssertGreaterThan(whole.count, 15)
        var heard: [Double] = []
        var until = -Double.infinity
        listen(samples, from: 700) { listener, new, now in
            XCTAssertTrue(new.allSatisfy { $0 >= until }, "nothing comes from before the moment that was promised")
            heard += new
            guard let next = listener.heardUntil else { return }
            XCTAssertGreaterThanOrEqual(next, until)
            XCTAssertGreaterThan(next, now - 2.3, "it lags by about a second")
            until = next
        }
        XCTAssertEqual(heard.count, whole.count)
        for (mine, theirs) in zip(heard, whole) { XCTAssertEqual(mine, theirs, accuracy: 1e-6) }
    }

    func testABreakInTheSoundMovesTheTimes() {
        var listener = HitListener(sampleRate: Self.rate)
        var heard = listener.add(sound([2], seconds: 5), at: 0)
        heard += listener.add(sound([2], seconds: 5, seed: 2), at: 100)
        XCTAssertEqual(heard.count, 2)
        XCTAssertEqual(heard[0], 2, accuracy: 0.02)
        XCTAssertEqual(heard[1], 102, accuracy: 0.02)
    }

    func testARattleDoesNotHoldTheFilmBack() {
        let samples = sound(stride(from: 5, to: 25, by: 0.2).map { $0 }, seconds: 30)
        var worst = 0.0, heard = 0
        listen(samples, from: 0) { listener, new, now in
            heard += new.count
            if let until = listener.heardUntil { worst = max(worst, now - until) }
        }
        XCTAssertLessThan(worst, 2.3)
        XCTAssertGreaterThan(heard, 30)
    }

    func testNoSoundToListenTo() {
        var listener = HitListener(sampleRate: 50)
        XCTAssertEqual(listener.add([1, 2, 3], at: 0), [])
        XCTAssertNil(listener.heardUntil)
    }

    /// Every frame after the first minute gets the verdict of `PlayFinder`, however the sounds and looks come in.
    func testTheGateAgreesWithTheFinder() {
        for seed in UInt64(1)...12 {
            var random = SplitMix64(seed: seed)
            let end = 400.0
            let hits = randomHits(until: end, seed: seed + 100)
            // Nobody looks for a while, then nobody is there for a while.
            let looks = stride(from: 0.25, to: end, by: 1).filter { !(150..<200).contains($0) }
                .map { t in (t: t, sees: !(250..<330).contains(t) && random.next() % 4 > 0) }
            let plays = PlayFinder.plays(hits: hits, strokes: [], looks: looks, from: 0, to: end)
            func isInPlay(_ t: Double) -> Bool { plays.contains { $0.startT <= t && t <= $0.endT } }

            var gate = PlayGate(from: 0)
            var waiting: [Double] = [], kept: Set<Double> = [], longest = 0.0
            var (nextHit, nextLook) = (0, 0)
            for step in 1...Int(end * 10) {
                let now = Double(step) / 10
                waiting.append(now - 0.05)
                while nextHit < hits.count, hits[nextHit] < now { gate.hit(hits[nextHit]); nextHit += 1 }
                while nextLook < looks.count, looks[nextLook].t < now { gate.look(looks[nextLook].t, sees: looks[nextLook].sees); nextLook += 1 }
                while let frame = waiting.first {
                    let verdict = gate.verdict(frame, heardUntil: now)
                    if verdict == .wait { break }
                    if verdict == .keep { kept.insert(frame) }
                    XCTAssertEqual(verdict == .keep, frame < 60 || isInPlay(frame), "seed \(seed), frame \(frame)")
                    waiting.removeFirst()
                }
                longest = max(longest, now - (waiting.first ?? now))
            }
            XCTAssertLessThan(longest, 6.2, "three seconds until the last sound that matters, three more until somebody is seen")
            XCTAssertTrue(kept.contains { $0 > 60 })
            XCTAssertLessThan(kept.count, Int(end * 10) - 50)
        }
    }

    /// From the microphone to the verdict: no frame of a play is lost.
    func testFromTheMicrophoneToTheVerdict() {
        let hits = randomHits(until: 170, seed: 9)
        let samples = sound(hits, seconds: 180)
        let plays = PlayFinder.plays(hits: ClapFinder.onsets(samples: samples, sampleRate: Self.rate, startTime: 0), strokes: [], looks: [], from: 0, to: 180)
        var gate = PlayGate(from: 0)
        var waiting = stride(from: 0.02, to: 180, by: 0.1).map { $0 }[...]
        var dropped = 0
        listen(samples, from: 0) { listener, new, _ in
            new.forEach { gate.hit($0) }
            guard let until = listener.heardUntil else { return }
            while let frame = waiting.first, frame < until {
                let verdict = gate.verdict(frame, heardUntil: until)
                if verdict == .wait { break }
                XCTAssertEqual(verdict == .keep, frame < 60 || plays.contains { $0.startT <= frame && frame <= $0.endT }, "frame \(frame)")
                if verdict == .drop { dropped += 1 }
                waiting.removeFirst()
            }
        }
        XCTAssertGreaterThan(dropped, 0)
        XCTAssertLessThan(waiting.count, 60)
    }
}
