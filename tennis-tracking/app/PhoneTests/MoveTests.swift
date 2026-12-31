import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A phone on a tripod: what it feels, what its pictures say, and what follows for the lines.
final class MoveTests: XCTestCase {
    // MARK: The map between two pictures

    /// What a camera turned by these angles sees of the same scene, in the pixels of Vision.
    private func turned(pitch: Double = 0, yaw: Double = 0, lens: CameraLens = .wide) -> [Double] {
        let focal = 960 / lens.halfWidth
        let (p, y) = (pitch * .pi / 180, yaw * .pi / 180)
        let up: [Double] = [1, 0, 0, 0, cos(p), -sin(p), 0, sin(p), cos(p)]
        let aside: [Double] = [cos(y), 0, sin(y), 0, 1, 0, -sin(y), 0, cos(y)]
        let toPixels: [Double] = [focal, 0, 960, 0, focal, 540, 0, 0, 1]
        let fromPixels: [Double] = [1 / focal, 0, -960 / focal, 0, 1 / focal, -540 / focal, 0, 0, 1]
        return multiply(multiply(toPixels, multiply(up, aside)), fromPixels)
    }

    private func multiply(_ a: [Double], _ b: [Double]) -> [Double] {
        var product = Array(repeating: 0.0, count: 9)
        for cell in 0..<9 {
            let (row, column) = (cell / 3 * 3, cell % 3)
            for step in 0..<3 { product[cell] += a[row + step] * b[step * 3 + column] }
        }
        return product
    }

    private func shift(_ warp: [Double]) -> CameraShift { CameraShift(warp: warp, width: 1920, height: 1080) }

    func testAPictureThatStayedIsStill() {
        XCTAssertEqual(shift(turned()).pixels ?? -1, 0, accuracy: 1e-9)
        XCTAssertEqual(shift(turned()).verdict, .still)
        XCTAssertEqual(shift(turned(pitch: 0.1)).verdict, .still)
    }

    func testOneDegreeIsSeen() {
        // The numbers of SPEC section 4.
        let pixels = [turned(pitch: 1, lens: .ultraWide), turned(yaw: 1, lens: .ultraWide), turned(pitch: 1), turned(yaw: 1)].map { shift($0).pixels ?? 0 }
        for (seen, expected) in zip(pixels, [14.0, 19, 25, 28]) { XCTAssertEqual(seen, expected, accuracy: 0.5) }
        for lens in CameraLens.allCases {
            XCTAssertEqual(shift(turned(pitch: 1, lens: lens)).verdict, .moved)
            XCTAssertEqual(shift(turned(yaw: -1, lens: lens)).verdict, .moved)
        }
        XCTAssertEqual(shift([1, 0, 6, 0, 1, 0, 0, 0, 1]).verdict, .unsure, "between the two limits")
        XCTAssertEqual(shift(turned(pitch: 1).map { $0 * -3 }).verdict, .moved, "a map is known up to a factor")
    }

    func testAMapThatMakesNoSenseSaysNothing() {
        let nonsense: [[Double]] = [
            [], Array(repeating: 0, count: 9), Array(repeating: .nan, count: 9),
            [-1, 0, 1920, 0, 1, 0, 0, 0, 1], // mirrored
            [2, 0, 0, 0, 2, 0, 0, 0, 1], // twice as large
            [1, 0, 3000, 0, 1, 0, 0, 0, 1], // far outside
            [1, 0, 0, 0, 1, 0, -0.001, 0, 1], // partly seen from behind
        ]
        for warp in nonsense { XCTAssertEqual(shift(warp).verdict, .unsure, "\(warp)") }
    }

    // MARK: A whole session, second by second

    /// Plays the part of `MoveGuard`: ten readings a second, one question a second.
    private struct Phone {
        var judge = MoveJudge(at: 0)
        var feel: CameraStillness? = CameraStillness()
        var now = 0.0
        var looks: [Double] = []
        private var hasReference = false

        /// `pitch`, `yaw`: degrees over time. `sees`: what a picture would say, when it is not what the angles say.
        mutating func live(until end: Double, pitch: (Double) -> Double = { _ in 0 }, yaw: (Double) -> Double = { _ in 0 }, reference: Double = 0,
                           sees: ((Double) -> CameraShift.Verdict)? = nil) -> [MoveJudge.Finding] {
            var findings: [MoveJudge.Finding] = []
            while now < end {
                let before = now
                now += 0.1
                let speed = hypot(pitch(now) - pitch(before), yaw(now) - yaw(before)) / 0.1
                let angle = pitch(now) * .pi / 180
                feel?.add(gravity: Vec3(x: 0, y: Float(-cos(angle)), z: Float(sin(angle))), turning: speed, at: now)
                guard Int((now * 10).rounded()) % 10 == 0, judge.wantsPicture(feel, at: now) else { continue }
                looks.append(now)
                guard hasReference else {
                    hasReference = true
                    judge.begin(at: now, isSure: true)
                    feel?.trust(upTo: now)
                    continue
                }
                let off = max(abs(pitch(now) - reference), abs(yaw(now)))
                guard let finding = judge.take(sees?(now) ?? (off < 0.2 ? .still : .moved), at: now, feel) else { continue }
                feel?.trust(upTo: now)
                findings.append(finding)
            }
            return findings
        }
    }

    func testAQuietPhoneIsRarelyLookedAt() {
        var phone = Phone()
        let findings = phone.live(until: 3600)
        XCTAssertEqual(findings, Array(repeating: .still, count: findings.count))
        XCTAssertGreaterThanOrEqual(findings.count, 11)
        XCTAssertLessThanOrEqual(phone.looks.count, 25, "two pictures every five minutes")
    }

    func testAKnockThatMovesThePhone() throws {
        for isSideways in [false, true] {
            var phone = Phone()
            let knock = { (t: Double) in t < 1000 ? 0 : t < 1000.4 ? (t - 1000) * 5 : 2 }
            let findings = isSideways ? phone.live(until: 1015, yaw: knock) : phone.live(until: 1015, pitch: knock)
            guard case .moved(let from, let settled) = try XCTUnwrap(findings.last) else { return XCTFail("\(findings)") }
            XCTAssertEqual(from, 1000, accuracy: 0.2)
            XCTAssertGreaterThanOrEqual(settled, 1000.3)
            XCTAssertLessThan(settled, 1003)
            XCTAssertEqual(findings.filter { $0 != .still }.count, 1)
        }
    }

    func testAKnockThatChangesNothing() {
        var phone = Phone()
        let findings = phone.live(until: 1200, yaw: { $0 > 1000 && $0 < 1000.6 ? sin(($0 - 1000) * 20) * 2 : 0 })
        XCTAssertFalse(findings.contains { $0 != .still })
        XCTAssertTrue(phone.looks.contains { $0 > 1001 && $0 < 1006 }, "looked at right away")
        XCTAssertNil(phone.judge.doubt)
    }

    func testAClampThatSinksSlowly() throws {
        var phone = Phone()
        let findings = phone.live(until: 1200, pitch: { max(0, $0 - 600) / 600 })
        let moved = try XCTUnwrap(findings.first { $0 != .still })
        guard case .moved(let from, let settled) = moved else { return XCTFail("\(moved)") }
        // 0.3 degrees are reached after 180 s.
        XCTAssertEqual(from, 780, accuracy: 10)
        XCTAssertGreaterThanOrEqual(settled, from)
    }

    func testATurnNobodyFeltIsFoundByTheNextLook() throws {
        var phone = Phone()
        phone.feel = nil
        let findings = phone.live(until: 1300, yaw: { $0 < 1000 ? 0 : 2 })
        guard case .moved(let from, let settled) = try XCTUnwrap(findings.last) else { return XCTFail("\(findings)") }
        XCTAssertLessThan(from, 1000, "since the last picture that agreed")
        XCTAssertGreaterThan(from, 690)
        XCTAssertGreaterThan(settled, 1000)
    }

    func testWindDoesNotCostAPictureEverySecond() {
        var phone = Phone()
        // A gust every ten seconds for an hour.
        let findings = phone.live(until: 3600, yaw: { $0.truncatingRemainder(dividingBy: 10) < 1 ? sin($0 * 30) * 0.5 : 0 }, sees: { _ in .still })
        XCTAssertFalse(findings.contains { $0 != .still })
        XCTAssertLessThan(phone.looks.count, 40)
        // One that never stops.
        phone = Phone()
        _ = phone.live(until: 3600, yaw: { sin($0 * 30) * 0.5 }, sees: { _ in .still })
        XCTAssertGreaterThan(phone.looks.count, 10, "looked at although it never rests")
        XCTAssertLessThan(phone.looks.count, 60)
    }

    func testOneBadPictureDecidesNothing() {
        var phone = Phone()
        let findings = phone.live(until: 1000, sees: { $0 > 302 && $0 < 303.5 ? .moved : .still })
        XCTAssertFalse(findings.contains { $0 != .still })
    }

    func testPicturesThatCannotBeCompared() throws {
        // The evening sun: nothing was felt, so only the player can tell.
        var phone = Phone()
        var findings = phone.live(until: 700, sees: { _ in .unsure })
        XCTAssertEqual(Set(findings.map { $0 == .unsure }), [true])
        // The phone lies on its back: gravity is enough.
        phone = Phone()
        findings = phone.live(until: 1010, pitch: { $0 < 1000 ? 0 : min(60, ($0 - 1000) * 100) }, sees: { $0 < 1000 ? .still : .unsure })
        guard case .moved(let from, _) = try XCTUnwrap(findings.last) else { return XCTFail("\(findings)") }
        XCTAssertEqual(from, 1000, accuracy: 0.2)
    }

    // MARK: Pauses, and the player at the phone

    func testAPhoneTurnedDuringAPauseWasMovedSinceThePause() throws {
        var phone = Phone()
        _ = phone.live(until: 500)
        phone.judge.leave(at: 500)
        phone.feel?.pause()
        phone.now = 700
        XCTAssertFalse(phone.judge.wantsPicture(phone.feel, at: 600))
        phone.judge.comeBack(at: 700)
        let findings = phone.live(until: 710, pitch: { _ in 2 })
        XCTAssertEqual(findings.count, 1)
        guard case .moved(let from, let settled) = try XCTUnwrap(findings.last) else { return XCTFail("\(findings)") }
        XCTAssertEqual(from, 500)
        XCTAssertEqual(settled, 700, accuracy: 1)
    }

    func testAPhoneLeftAloneInAPauseKeepsItsLines() {
        var phone = Phone()
        _ = phone.live(until: 500)
        phone.judge.leave(at: 500)
        phone.feel?.pause()
        phone.now = 700
        phone.judge.comeBack(at: 700)
        XCTAssertEqual(phone.live(until: 710), [.still])
        XCTAssertNil(phone.judge.doubt)
    }

    func testTheLastPicturesBeforeTheStop() {
        var judge = MoveJudge(at: 0)
        judge.begin(at: 100, isSure: true)
        // The hand on the phone, and the camera switched off.
        judge.leave(at: 200)
        var again = judge
        XCTAssertEqual(again.end([(.still, 192), (.still, 196)]), .still)
        XCTAssertEqual(again.doubt, 200, "what happens after the Stop is still unknown")
        again = judge
        XCTAssertEqual(again.end([(.moved, 192), (.moved, 196)]), .moved(from: 100, settled: 192))
        again = judge
        XCTAssertNil(again.end([(.still, 192), (.moved, 196)]))
        XCTAssertNil(again.end([]))
        XCTAssertEqual(again.doubt, 200)
    }

    func testMarkingAnewTellsSinceWhenTheOldPlaceWasUncertain() {
        var judge = MoveJudge(at: 0)
        judge.begin(at: 100, isSure: true)
        XCTAssertEqual(judge.mark(at: 160, nil), 100)
        XCTAssertEqual(judge.goodAt, 160)
        XCTAssertTrue(judge.wantsPicture(nil, at: 163), "the touches may have moved it")
    }

    // MARK: What the player reads

    func testTheWordsFitWhatIsKnown() {
        var state = FilmingState(move: .moved, hasLines: true)
        XCTAssertEqual(state.moveText, "Máy đã bị xê dịch")
        state.hasLines = false
        XCTAssertEqual(state.moveText, "Máy đã bị xê dịch")
        state.move = .unsure
        XCTAssertNil(state.moveText, "there are no lines to look at")
        state.hasLines = true
        XCTAssertNotNil(state.moveText)
        XCTAssertNil(MoveNote.unsure.afterStop(withoutWatch: false))
        XCTAssertEqual(MoveNote.moved.afterStop(withoutWatch: false), "Máy đã bị xê dịch. Mở buổi này để đánh dấu lại vạch.")
        XCTAssertEqual(MoveNote.moved.afterStop(withoutWatch: true), "Máy đã bị xê dịch.", "its page has nothing to mark")
        XCTAssertEqual(FilmingState(startedAt: Date(), move: .unsure, hasLines: true).scene(at: Date()), .filming(nil, nil), "never an alarm")
    }
}
