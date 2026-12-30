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
            let hits = listener.add(Array(samples[position..<end]), at: start + Double(position) / Self.rate).map(\.t)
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

    /// A far ball that hardly rises above the background. Afterwards it may be missed: the film is still there.
    func testAFaintHitIsHeardWhileFilming() {
        let faint = stride(from: 3, to: 60, by: 4).map { Double($0) }
        var random = SplitMix64(seed: 3)
        func noise() -> Float { Float(Double(random.next() % 20_001) / 10_000 - 1) }
        var samples = (0..<Int(62 * Self.rate)).map { _ in noise() * 0.01 }
        for hit in faint {
            for i in 0..<240 { samples[Int(hit * Self.rate) + i] += noise() * 0.0235 }
        }
        var heard: [Double] = []
        listen(samples, from: 0) { _, new, _ in heard += new }
        XCTAssertEqual(heard.count, faint.count)
        for (mine, hit) in zip(heard, faint) { XCTAssertEqual(mine, hit, accuracy: 0.03) }
        XCTAssertLessThan(ClapFinder.onsets(samples: samples, sampleRate: Self.rate, startTime: 0).count, faint.count)
    }

    func testABreakInTheSoundMovesTheTimes() {
        var listener = HitListener(sampleRate: Self.rate)
        var heard = listener.add(sound([2], seconds: 5), at: 0).map(\.t)
        heard += listener.add(sound([2], seconds: 5, seed: 2), at: 100).map(\.t)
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

    func testAQuietKnockDoesNotCount() {
        // Every third knock is louder than the others.
        let samples = sound([5, 10, 15, 20], seconds: 25)
        func heard(_ change: (inout HitListener) -> Void) -> [HitListener.Hit] {
            var listener = HitListener(sampleRate: Self.rate)
            // Changed on the way, as by a player who tries the settings.
            _ = listener.add([Float](repeating: 0.001, count: 16), at: -0.001)
            change(&listener)
            return listener.add(samples, at: 0)
        }
        let all = heard { _ in }
        XCTAssertEqual(all.map(\.t), [5, 10, 15, 20].map { $0 }, accuracy: 0.02)
        let limit = (all[0].loudness + all[1].loudness) / 2
        XCTAssertEqual(heard { $0.minLoudness = limit }.map(\.t), [5, 20], accuracy: 0.02)
        XCTAssertEqual(heard { $0.ratio = 1e9 }, [])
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

    /// The swings of the Watch come seconds late, newest first, again and again, and some of the messages get lost.
    func testTheGateAgreesWithTheFinderAboutSwings() {
        for seed in UInt64(1)...12 {
            var random = SplitMix64(seed: seed)
            let end = 400.0
            let hits = randomHits(until: end, seed: seed + 200).filter { !(100..<300).contains($0) }
            let strokes = randomHits(until: end, seed: seed + 300).filter { Int($0 / 40) % 2 == 0 }
            // Nobody is ever seen, which must not count against a swing.
            let looks = stride(from: 0.25, to: end, by: 1).map { (t: $0, sees: false) }
            let plays = PlayFinder.plays(hits: hits, strokes: strokes, looks: looks, from: 0, to: end)

            var gate = PlayGate(from: 0)
            var waiting: [Double] = [], strokesUntil = 0.0, longest = 0.0, dropped = 0
            var (nextHit, nextLook, isLost) = (0, 0, false)
            for step in 1...Int(end * 10) {
                let now = Double(step) / 10
                waiting.append(now - 0.05)
                while nextHit < hits.count, hits[nextHit] < now { gate.hit(hits[nextHit]); nextHit += 1 }
                while nextLook < looks.count, looks[nextLook].t < now { gate.look(looks[nextLook].t, sees: false); nextLook += 1 }
                if step % 30 == 0 {
                    // Never two in a row.
                    isLost = !isLost && random.next() % 3 == 0
                    if !isLost {
                        let news = RecentSwings(strokes.filter { $0 < now - 1 }, until: now - 1.5)
                        news.times.reversed().forEach { gate.stroke($0) }
                        strokesUntil = news.until
                    }
                }
                while let frame = waiting.first {
                    let verdict = gate.verdict(frame, heardUntil: now, strokesUntil: strokesUntil)
                    if verdict == .wait { break }
                    XCTAssertEqual(verdict == .keep, frame < 60 || plays.contains { $0.startT <= frame && frame <= $0.endT }, "seed \(seed), frame \(frame)")
                    if verdict == .drop { dropped += 1 }
                    waiting.removeFirst()
                }
                longest = max(longest, now - (waiting.first ?? now))
            }
            XCTAssertGreaterThan(dropped, 100)
            XCTAssertLessThan(longest, 3 + 1.5 + 6 + 0.2, "one lost message still leaves time before the limit of the memory")
        }
    }

    func testTheLastSwingsAreToldAgain() throws {
        var counter = SwingCounter()
        XCTAssertNil(counter.knownUntil)
        counter.add(still(30, from: 100, swings: [102, 119, 125, 129.95]))
        XCTAssertEqual(try XCTUnwrap(counter.knownUntil), 129.95, accuracy: 0.05, "the last one may still give way to a faster one")
        let swings = RecentSwings(counter.times, until: try XCTUnwrap(counter.knownUntil)).moved(by: 1_000)
        XCTAssertEqual(swings.until, 1_129.95, accuracy: 0.05)
        XCTAssertEqual(swings.times.map { ($0 * 10).rounded() / 10 }.prefix(2), [1_119, 1_125])
        XCTAssertGreaterThan(swings.times.count, 1)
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

private func XCTAssertEqual(_ a: [Double], _ b: [Double], accuracy: Double, line: UInt = #line) {
    XCTAssertEqual(a.count, b.count, line: line)
    for (one, other) in zip(a, b) { XCTAssertEqual(one, other, accuracy: accuracy, line: line) }
}
