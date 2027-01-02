import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Which swings a swing is shown among, and the file that keeps their curves.
@MainActor
final class SwingCompanyTests: XCTestCase {
    private let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())

    private func item(_ id: String, at t: Double, kind: StrokeKind = .forehand) -> StrokeItem {
        StrokeItem(id: id, tWatch: t, kind: kind, peakDPS: 900, minute: 0, isCorrected: false)
    }

    private func swing(_ id: String, at t: Double, _ speed: Int = 500) -> Swing {
        Swing(id: id, tWatch: t, peakDPS: Double(speed), curve: [Int?](repeating: speed, count: 101))
    }

    /// A session on disk with a stroke every ten seconds. Each goes along the y axis of a Watch whose hand hangs down, and is jolted 0.02 s after its fastest moment.
    /// Every other one goes a little further, as no two strokes are the same.
    @discardableResult
    private func store(_ id: String, day: Int, kinds: [StrokeKind], speed: Double = 600, watch: Hand = .right, placement: DeviceInfo.Placement = .rightWrist) throws -> SessionInfo {
        let info = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: watch, startedAt: "2026-01-0\(day)T08:00:00Z")
        let samples = (0..<(kinds.count + 1) * 1000).map { (index: Int) -> MotionSample in
            let t = Double(index) / 100, stroke = max(1, (t / 10).rounded()), away = t - stroke * 10
            let push = (stroke.truncatingRemainder(dividingBy: 2) == 0 ? 143 : 157) * away * exp(-pow(away / 0.075, 2) / 2)
            let jolt = abs(away - 0.02) < 0.005 && t > 5 ? 8.0 : 0
            return MotionSample(t: t, seq: UInt32(index), acc: Vec3(x: 0, y: Float(push + jolt), z: 0), gyro: .zero, gravity: Vec3(x: 0.6, y: 0, z: -0.8), quat: .zero)
        }
        var device = DeviceInfo.appleWatch(id: "w", model: nil, os: nil, wrist: .right, readsHeart: false)
        device.placement = placement
        let data = MotionFile.encode(samples, chunkIndex: 0)
        let manifest = MotionManifest(sessionID: id, sampleRate: 100, sampleCount: samples.count, firstT: 0, lastT: samples.last!.t, gaps: [], marks: [],
                                      chunks: [try MotionFile.info(data)], device: device)
        let strokes = kinds.enumerated().map { StrokeEvent(eventID: "\(id)-\($0)", tWatch: 10 * Double($0 + 1), tVideo: nil, peakDPS: speed, kind: $1, confidence: 1) }
        let store = repository.store
        try store.write(info, SessionStore.File.session, session: id)
        try store.write(manifest, SessionStore.File.manifest, session: id)
        try store.write(StrokeFile(modelVersion: "m", strokes: strokes), SessionStore.File.strokes, session: id)
        try data.write(to: store.url(SessionStore.File.chunk(0), session: id))
        return info
    }

    private func company(_ id: String, of stroke: Int) async throws -> SwingCompany? {
        let bundle = try await repository.bundle(id)
        let items = StrokeItem.build(bundle, rows: bundle.rows)
        return await SwingHistory(library: SessionLibrary(own: repository, copies: CopyStore(folder: SessionFixture.temporary()))).company(of: items[stroke], in: bundle)
    }

    private func kept(_ id: String) throws -> CurveFile? { try repository.store.read(CurveFile.self, SessionStore.File.curves, session: id) }

    // MARK: Which ones

    private let some = SwingCompany.Standing.group(letter: "A", state: .split, count: 50, isOnly: false)

    func testOnlyTheLastFiveBeforeTheStroke() {
        let session = (0..<8).map { swing("\($0)", at: Double($0)) }
        let late = SwingCompany(some, of: item("6", at: 6), snapS: 0, session: session, before: [swing("old", at: 100)])
        XCTAssertEqual(late.earlier.map(\.id), ["1", "2", "3", "4", "5"])
        // The time of another session says nothing here: it runs on its own clock.
        let early = SwingCompany(some, of: item("1", at: 1), snapS: 0, session: session, before: [swing("old", at: 100)])
        XCTAssertEqual(early.earlier.map(\.id), ["old", "0"])
    }

    func testUsualNeedsEnoughStrokes() {
        let few = (0..<29).map { swing("\($0)", at: Double($0), 500 + $0) }
        XCTAssertFalse(SwingCompany(some, of: item("9", at: 9), snapS: 0, session: few, before: []).hasUsual)
        let enough = (0...40).map { swing("\($0)", at: Double($0), 500 + $0) }
        // Also for the first stroke, which has none before it.
        let company = SwingCompany(some, of: item("0", at: 0), snapS: 0, session: enough, before: [])
        XCTAssertTrue(company.earlier.isEmpty)
        XCTAssertEqual(company.low[50], 510)
        XCTAssertEqual(company.high[50], 530)
        XCTAssertNil(company.peaks)
    }

    func testEarlierSessionsFillUp() async throws {
        try store("a", day: 1, kinds: [.forehand, .forehand, .forehand, .forehand], speed: 700)
        try store("b", day: 2, kinds: [.backhand, .forehand], speed: 800)
        // Neither the swing of the racket arm, nor of the wrist.
        try store("c", day: 3, kinds: [.forehand], watch: .left)
        try store("d", day: 4, kinds: [.forehand], placement: .racketHandle)
        try store("e", day: 5, kinds: [.forehand, .backhand, .forehand, .overhead])
        try store("later", day: 6, kinds: [.forehand])
        let forehand = try await company("e", of: 2)
        XCTAssertEqual(forehand?.earlier.map(\.id), ["a-1", "a-2", "a-3", "b-1", "e-0"])
        XCTAssertEqual(forehand?.peaks, 600...800)
        XCTAssertEqual(try XCTUnwrap(forehand?.snapS), 0.02, accuracy: 0.001)
        XCTAssertEqual(forehand?.standing, .group(letter: "A", state: .few, count: 8, isOnly: true), "a later session counts, but its strokes are not earlier ones")
        XCTAssertEqual(forehand?.peers, ["e-0", "e-2"])
        let backhand = try await company("e", of: 1)
        XCTAssertEqual(backhand?.earlier.map(\.id), ["b-0"])
        let first = try await company("e", of: 3)
        XCTAssertEqual(first?.earlier, [])
        XCTAssertEqual(first?.note(.overhead), "Chưa có cú giao bóng, đập nào khác để so.")
        let other = try await company("c", of: 0)
        XCTAssertNil(other)
        let racket = try await company("d", of: 0)
        XCTAssertEqual(racket?.earlier, [])
    }

    /// The shared answers of `groups.json`, laid out as three sessions of forehands.
    func testAStrokeIsSeenAmongItsOwnGroup() async throws {
        struct Expected: Decodable { let letters: [String?] }
        struct Case: Decodable { let wrists: [String]; let ends: [Int]; let expected: Expected }
        struct Fixture: Decodable { let cases: [Case] }
        let fixtures = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("fixtures")
        let two = try TennisJSON.read(Fixture.self, from: fixtures.appendingPathComponent("groups.json")).cases[0]
        var begin = 0
        for (day, end) in two.ends.enumerated() {
            let id = "s\(day)"
            try store(id, day: day + 1, kinds: [StrokeKind](repeating: .forehand, count: end - begin))
            let records = (begin..<end).map { index in
                CurveFile.Record(eventID: "\(id)-\(index - begin)", tWatch: 10 * Double(index - begin + 1), curve: [Int?](repeating: index, count: 101),
                                 path: WristRecord(snapS: 0, wrist: two.wrists[index]))
            }
            try repository.store.write(CurveFile(curves: records), SessionStore.File.curves, session: id)
            begin = end
        }
        let names = zip(two.ends.indices, zip([0] + two.ends, two.ends)).flatMap { day, span in (0..<(span.1 - span.0)).map { "s\(day)-\($0)" } }
        let last = two.ends[1]..<two.ends[2]
        for letter in ["A", "B"] {
            let own = try XCTUnwrap(last.last { two.expected.letters[$0] == letter })
            let found = try await company("s2", of: own - last.lowerBound)
            let alike = names.indices.filter { two.expected.letters[$0] == letter }
            XCTAssertEqual(found?.earlier.map(\.id), alike.filter { $0 < own }.suffix(5).map { names[$0] })
            XCTAssertEqual(found?.standing, .group(letter: letter, state: .split, count: alike.count, isOnly: false))
        }
        let odd = try XCTUnwrap(last.first { two.expected.letters[$0] == nil } ?? names.indices.first { two.expected.letters[$0] == nil })
        let day = try XCTUnwrap(two.ends.firstIndex { odd < $0 })
        let alone = try await company("s\(day)", of: odd - (day == 0 ? 0 : two.ends[day - 1]))
        XCTAssertEqual(alone?.standing, .odd)
        XCTAssertEqual(alone?.earlier, [])
        XCTAssertNil(alone?.peers)
    }

    func testWithoutAJoltOrAPathNothingIsCompared() async throws {
        try store("a", day: 1, kinds: [.forehand, .forehand, .forehand])
        var file = try await repository.curves(try await repository.bundle("a"))
        file?.curves[1].path.snapS = nil
        file?.curves[2].path = WristRecord()
        try repository.store.write(try XCTUnwrap(file), SessionStore.File.curves, session: "a")
        let missed = try await company("a", of: 1), unknown = try await company("a", of: 2)
        XCTAssertEqual(missed, SwingCompany(.noJolt))
        XCTAssertEqual(unknown, SwingCompany(.noPath))
    }

    func testARenamedStrokeCountsAsItsNewKind() async throws {
        try store("a", day: 1, kinds: [.forehand, .forehand])
        _ = try await repository.saveLabel(StrokeLabel(eventID: "a-0", tWatch: 10, kind: .overhead, author: "player"), session: "a")
        _ = try await repository.saveLabel(StrokeLabel(eventID: "a-1", tWatch: 20, kind: .none, deleted: true, author: "player"), session: "a")
        try store("b", day: 2, kinds: [.forehand, .overhead])
        let forehand = try await company("b", of: 0)
        XCTAssertEqual(forehand?.earlier, [])
        let overhead = try await company("b", of: 1)
        XCTAssertEqual(overhead?.earlier.map(\.id), ["a-0"])
    }

    // MARK: The file

    func testCorrectedHandsTurnTheKeptRollAround() async throws {
        try store("a", day: 1, kinds: [.forehand, .forehand])
        let before = await repository.curves(try await repository.bundle("a"))
        XCTAssertNotEqual(before?.curves.first?.path.rollDeg ?? 0, 0)
        try await repository.setHands(racket: .left, watch: .left, session: "a")
        let turned = await repository.curves(try await repository.bundle("a"))
        try FileManager.default.removeItem(at: repository.store.url(SessionStore.File.curves, session: "a"))
        let made = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(turned, made)
        XCTAssertNotEqual(turned, before)
    }

    func testTheCurvesAreWorkedOutOnce() async throws {
        try store("a", day: 1, kinds: [.forehand, .none])
        let made = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(made?.curves.map(\.eventID), ["a-0"])
        XCTAssertEqual(try kept("a"), made)
        // Read from the file: there is nothing else left.
        await repository.releaseMotion()
        try FileManager.default.removeItem(at: repository.store.url(SessionStore.File.chunk(0), session: "a"))
        let again = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(again, made)
    }

    func testOldCurvesAreMadeAgain() async throws {
        try store("a", day: 1, kinds: [.forehand, .forehand])
        _ = await repository.curves(try await repository.bundle("a"))
        // Added by hand.
        _ = try await repository.saveLabel(StrokeLabel(eventID: "mine", tWatch: 15, kind: .backhand, author: "player"), session: "a")
        let added = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(added?.curves.map(\.eventID), ["a-0", "mine", "a-1"])
        XCTAssertEqual(try kept("a"), added)
        // Found again, a little later.
        try repository.store.write(StrokeFile(modelVersion: "n", strokes: [StrokeEvent(eventID: "a-0", tWatch: 10.01, tVideo: nil, peakDPS: 600, kind: .forehand, confidence: 1)]),
                                   SessionStore.File.strokes, session: "a")
        let moved = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(moved?.curves.first?.tWatch, 10.01)
        // Of a version that drew them differently.
        try repository.store.write(CurveFile(fromS: -2, curves: added!.curves), SessionStore.File.curves, session: "a")
        let redone = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(redone, moved)
    }

    func testCurvesFromBeforeThePathAreMadeAgainOnlyFromTheWholeRecording() async throws {
        try store("a", day: 1, kinds: [.forehand, .forehand])
        let made = await repository.curves(try await repository.bundle("a"))
        var old = try XCTUnwrap(made)
        (old.wristFromS, old.wristStepS) = (nil, nil)
        for index in old.curves.indices { old.curves[index].path = WristRecord() }
        try repository.store.write(old, SessionStore.File.curves, session: "a")
        let again = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(again, made)
        XCTAssertEqual(try kept("a"), made)

        // Its samples cannot be read any more, then they are gone: the old numbers stay.
        let chunk = repository.store.url(SessionStore.File.chunk(0), session: "a")
        try repository.store.write(old, SessionStore.File.curves, session: "a")
        await repository.releaseMotion()
        try Data([1, 2, 3]).write(to: chunk)
        let damaged = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(damaged, old)
        try FileManager.default.removeItem(at: chunk)
        let gone = await repository.curves(try await repository.bundle("a"))
        XCTAssertEqual(gone, old)
        XCTAssertEqual(try kept("a"), old)
    }

    func testALongerRecordingEndsTheOldCurves() async throws {
        try store("a", day: 1, kinds: [.forehand])
        let old = try await repository.bundle("a")
        _ = await repository.curves(old)
        var manifest = try XCTUnwrap(old.manifest)
        manifest.chunks.append(MotionChunkInfo(index: 1, count: 1, crc32: 1, bytes: 1))
        try await repository.saveManifest(TennisJSON.encode(manifest), session: "a")
        XCTAssertNil(try kept("a"))
        // The new part is still on its way, and nothing is kept for a recording that has changed meanwhile.
        let shown = await repository.curves(try await repository.bundle("a"))
        XCTAssertNotNil(shown)
        _ = await repository.curves(old)
        XCTAssertNil(try kept("a"))
    }

    // MARK: On the axis of the clip

    func testEveryLineHasItsJoltAtTheJoltOfTheStroke() throws {
        var rising = swing("old", at: 0)
        rising.curve = (0...100).map { $0 == 20 ? nil : $0 * 10 }
        var curve = ClipCurve(span: 9.5...14, points: [CurvePoint(time: 10, dps: 900)], strokes: [.init(id: "x", time: 10, kind: .forehand)], subject: "x")
        XCTAssertTrue(curve.earlierLines.isEmpty)
        XCTAssertNil(curve.jolt)
        curve.company = SwingCompany(some, of: item("x", at: 1), snapS: 0.1, session: [rising], before: [])
        XCTAssertEqual(try XCTUnwrap(curve.jolt), 10.1, accuracy: 1e-9)
        // The part before the first frame is left out.
        let line = try XCTUnwrap(curve.earlierLines.first)
        XCTAssertEqual(curve.earlierLines.count, 1)
        XCTAssertGreaterThanOrEqual(try XCTUnwrap(line.first).time, 9.5)
        XCTAssertEqual(try XCTUnwrap(line.first { abs($0.time - 10.1) < 0.001 }).dps, 500)
        curve.span = 8...12
        XCTAssertEqual(curve.earlierLines.map(\.count), [20, 80], "broken where nothing was recorded")
        XCTAssertEqual(curve.spokenCompany, ". 1 cú cùng kiểu trước đó: đỉnh 500 độ mỗi giây")
    }

    func testAFastSwingBeforeStaysInsideThePicture() {
        var curve = ClipCurve(span: 8...12, points: [CurvePoint(time: 10, dps: 500)], strokes: [.init(id: "x", time: 10, kind: .forehand)], subject: "x")
        curve.company = SwingCompany(some, of: item("x", at: 1), snapS: 0, session: [swing("old", at: 0, 2000)], before: [])
        XCTAssertEqual(curve.height(of: 2000), 1)
        XCTAssertEqual(curve.height(of: 500), 0.25)
    }
}
