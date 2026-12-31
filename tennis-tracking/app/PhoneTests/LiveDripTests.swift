import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The way from lumps to an even picture, for every interval: packets on time, late, one lost, and twenty seconds of silence.
final class LiveDripTests: XCTestCase {
    /// The clocks of the two devices have nothing in common.
    private static let ahead = 1000.0

    private struct Frame {
        let now: Double
        let edge: Double
        /// The newest sample the picture has, and whether it has the one at its edge.
        let newest: Double
        let isFilled: Bool
    }

    private struct Run {
        var frames: [Frame] = []
        var parts: [(at: Double, samples: [MotionSample])] = []
    }

    private static func samples(_ range: Range<Int>) -> [MotionSample] {
        range.map { MotionSample(t: Double($0) / 100, seq: UInt32($0), acc: .zero, gyro: .zero, gravity: .zero, quat: .zero) }
    }

    /// As `LiveModel` does it, at 50 looks a second. `trip`: seconds a packet takes, `nil` when it never comes.
    private func play(_ every: LiveInterval, seconds: Double, trip: (Int) -> Double?) -> Run {
        let size = Int(every.seconds * 100)
        var packets: [(at: Double, samples: [MotionSample])] = []
        for index in 0..<Int(seconds / every.seconds) {
            guard let trip = trip(index) else { continue }
            let end = Double(index + 1) * every.seconds
            packets.append((max(packets.last?.at ?? 0, Self.ahead + end + trip), Self.samples((index * size)..<((index + 1) * size))))
        }
        var (head, drip, run, next) = (LivePlayhead(every: every), LiveDrip(), Run(), 0)
        var got = Set<Int>()
        for tick in 0..<Int(seconds * 50) {
            let now = Self.ahead + Double(tick) / 50
            while next < packets.count, packets[next].at <= now {
                head.note(newest: packets[next].samples.last!.t, at: now)
                drip.add(packets[next].samples)
                next += 1
            }
            guard let edge = head.time(at: now) else { continue }
            while let part = drip.next(reached: every == .fifth ? .infinity : edge + 0.2) {
                run.parts.append((now, part))
                got.formUnion(part.map { Int($0.seq) })
            }
            guard let newest = run.parts.last?.samples.last?.t, edge >= 0 else { continue }
            run.frames.append(Frame(now: now, edge: edge, newest: newest, isFilled: got.contains(Int(edge * 100))))
        }
        return run
    }

    /// Never back, never a jump, never faster or slower than anybody would see.
    private func checkPace(_ run: Run, _ every: LiveInterval, _ what: String) {
        let most = every == .fifth ? 0.21 : 0.11
        for (a, b) in zip(run.frames, run.frames.dropFirst()) {
            let pace = (b.edge - a.edge) / (b.now - a.now)
            XCTAssertEqual(pace, 1, accuracy: most, "\(every), \(what), at \(b.now)")
        }
    }

    private func delays(_ run: Run) -> [Double] { run.frames.map { $0.now - Self.ahead - $0.edge } }

    /// What the settings promise.
    private static let promised: [LiveInterval: ClosedRange<Double>] = [.fifth: 0...1, .second: 1...2, .twoSeconds: 2...4, .fiveSeconds: 5...10]

    func testPacketsOnTimeAreHandedOverEvenly() throws {
        for every in LiveInterval.allCases {
            let run = play(every, seconds: 60) { _ in 0.15 }
            checkPace(run, every, "on time")
            XCTAssertTrue(run.frames.allSatisfy(\.isFilled), "\(every)")
            XCTAssertTrue(delays(run).allSatisfy(Self.promised[every]!.contains), "\(every): \(delays(run).max() ?? 0)")
            XCTAssertEqual(run.parts.flatMap(\.samples).map(\.seq), Array(0..<UInt32(run.parts.count * 20)), "every sample once, in order")
            for (a, b) in zip(run.parts, run.parts.dropFirst()).dropFirst(every == .fifth ? 0 : 5) {
                XCTAssertEqual(b.at - a.at, 0.2, accuracy: 0.0201, "\(every)")
            }
        }
    }

    func testTheShortestIntervalIsNoSlowerThanBefore() {
        let run = play(.fifth, seconds: 60) { _ in 0.15 }
        XCTAssertLessThan(delays(run).max() ?? 9, 0.5)
        XCTAssertTrue(zip(run.frames, run.frames.dropFirst()).allSatisfy { $1.newest >= $0.newest })
    }

    func testPacketsThatAreLateWithinReason() {
        var random = SplitMix64(seed: 7)
        for every in LiveInterval.allCases {
            let spread = min(1.5, every == .fifth ? 0.1 : 0.4 * every.seconds)
            let run = play(every, seconds: 120) { _ in 0.1 + Double(random.next() % 1000) / 1000 * spread }
            checkPace(run, every, "late")
            XCTAssertTrue(run.frames.allSatisfy(\.isFilled), "\(every)")
            XCTAssertTrue(delays(run).allSatisfy(Self.promised[every]!.contains), "\(every): \(delays(run).max() ?? 0)")
        }
    }

    func testOneLostPacketLeavesAHoleOfItsOwnLength() {
        for every in LiveInterval.allCases {
            let lost = Int(30 / every.seconds)
            let run = play(every, seconds: 70) { $0 == lost ? nil : 0.15 }
            checkPace(run, every, "one lost")
            let empty = run.frames.filter { !$0.isFilled }
            XCTAssertTrue(empty.allSatisfy { $0.edge >= Double(lost) * every.seconds - 0.03 && $0.edge <= Double(lost + 1) * every.seconds + 0.03 }, "\(every)")
            XCTAssertTrue(delays(run).allSatisfy(Self.promised[every]!.contains), "\(every)")
        }
    }

    func testTwentySecondsWithoutASignal() {
        for every in LiveInterval.allCases {
            let gone = 30.0..<50.0
            let run = play(every, seconds: 100) { gone.contains(Double($0) * every.seconds) ? nil : 0.15 }
            checkPace(run, every, "silence")
            XCTAssertTrue(run.frames.filter { $0.edge < 29.9 || $0.edge > 50.1 }.allSatisfy(\.isFilled), "\(every): what came is drawn")
            XCTAssertTrue(delays(run).allSatisfy(Self.promised[every]!.contains), "\(every)")
        }
    }
}
