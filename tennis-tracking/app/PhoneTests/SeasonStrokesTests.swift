import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The groups and the turn of every stroke, as the answers over the season take them: the same as on the web page.
final class SeasonStrokesTests: XCTestCase {
    private let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
    private var library: SessionLibrary { SessionLibrary(own: repository, copies: CopyStore(folder: SessionFixture.temporary())) }

    private struct Groups: Decodable {
        struct Case: Decodable {
            struct Expected: Decodable { let state: StrokeGroups.State; let letters: [String?] }
            let wrists: [String]; let ends: [Int]; let expected: Expected
        }
        let cases: [Case]
    }

    /// A session of forehands whose curves are already worked out.
    private func store(_ id: String, day: Int, _ paths: [WristRecord], curve: [Int?] = [Int?](repeating: 900, count: 101)) throws {
        let store = repository.store, t = paths.indices.map { 10 * Double($0 + 1) }
        try store.write(SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-0\(day)T08:00:00Z", drill: " Rally "), SessionStore.File.session, session: id)
        try store.write(MotionManifest(sessionID: id, sampleRate: 100, sampleCount: 1, firstT: 0, lastT: 1, gaps: [], marks: [], chunks: [],
                                       device: .appleWatch(id: "w", model: nil, os: nil, wrist: .right, readsHeart: false)), SessionStore.File.manifest, session: id)
        try store.write(StrokeFile(modelVersion: "m", strokes: t.indices.map { StrokeEvent(eventID: "\(id)-\($0)", tWatch: t[$0], tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 1) }),
                        SessionStore.File.strokes, session: id)
        try store.write(CurveFile(curves: t.indices.map { .init(eventID: "\(id)-\($0)", tWatch: t[$0], curve: curve, path: paths[$0]) }), SessionStore.File.curves, session: id)
    }

    private func season() async -> SeasonStrokes.Season {
        let library = library
        return await SeasonStrokes(library: library).season(SessionRows.all(in: library))
    }

    func testGroupsAreLearnedFromEverySessionButTheLongest() async throws {
        let fixtures = URL(fileURLWithPath: #filePath).deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("fixtures")
        let two = try TennisJSON.read(Groups.self, from: fixtures.appendingPathComponent("groups.json")).cases[0]
        for (day, span) in zip([0] + two.ends, two.ends).enumerated() {
            try store("s\(day)", day: day + 1, two.wrists[span.0..<span.1].map { WristRecord(snapS: 0, wrist: $0) })
        }
        // Too long for the export to carry its paths: here one group alone, which would change all the others.
        try store("long", day: 9, [WristRecord](repeating: WristRecord(snapS: 0, wrist: two.wrists[0]), count: TennisConfig.webWristMaxStrokes + 1))

        let season = await season(), strokes = season.sessions.flatMap(\.strokes)
        let groups = strokes.prefix(two.wrists.count).map(\.group)
        XCTAssertEqual(groups, two.expected.letters.map { $0.map { .letter($0) } ?? .odd })
        let counts = Dictionary(two.expected.letters.compactMap { $0.map { ($0, 1) } }, uniquingKeysWith: +)
        XCTAssertEqual(season.ways, [HandKind(hand: .right, kind: .forehand): KindWays(state: two.expected.state, usual: try XCTUnwrap(counts.max { $0.value < $1.value }?.key))])
        XCTAssertTrue(strokes.dropFirst(two.wrists.count).allSatisfy { $0.group == nil && $0.turnDPS == nil })
        XCTAssertEqual(strokes.first?.turnDPS, 900)
        XCTAssertEqual(season.sessions.first?.drill, "Rally")
        XCTAssertNil(season.adviceWays["long"])
        XCTAssertEqual(season.adviceWays["s0"]?["s0-0"], two.expected.letters[0].map { .group("right-forehand-\($0)") } ?? .odd)

        // The list of sessions and the page of a stroke say the same.
        let sessions = try await library.sessions().reversed()
        let listed = await StrokeWays(library: library).all(Array(sessions))
        XCTAssertEqual(listed, season.adviceWays)
        let own = try XCTUnwrap(two.expected.letters.prefix(two.ends[0]).firstIndex { $0 != nil }), letter = two.expected.letters[own]
        let company = try await company("s0", of: own)
        XCTAssertEqual(company?.standing, .group(letter: try XCTUnwrap(letter), state: two.expected.state, count: two.expected.letters.filter { $0 == letter }.count, isOnly: false))
        let long = try await self.company("long", of: 0)
        XCTAssertEqual(long, SwingCompany(.tooLong))
    }

    @MainActor
    private func company(_ id: String, of stroke: Int) async throws -> SwingCompany? {
        let bundle = try await repository.bundle(id)
        return await SwingHistory(library: library).company(of: StrokeItem.build(bundle, rows: bundle.rows)[stroke], in: bundle)
    }

    func testAStrokeWithoutAJoltHasNoGroupButIsNotForgotten() async throws {
        let paths = [WristRecord(snapS: 0, wrist: "AAAA"), WristRecord(snapS: nil, wrist: "AAAA"), WristRecord()]
        try store("s", day: 1, paths)
        let strokes = await season().sessions[0].strokes
        XCTAssertEqual(strokes.map(\.group), [nil, .blind, nil], "a path that cannot be read belongs to no group")
        XCTAssertEqual(strokes.map(\.turnDPS), [900, nil, nil])
    }

    func testNumbersAreRoundedAsInTheExport() {
        let row = ShotRow(eventID: "a", sessionID: "s", kind: .forehand, swingDPS: 900, runMPS: 1.997, depthM: 0.996, minute: 1.2345678, outcome: .in)
        let info = SessionInfo(sessionID: "s", playerID: "p", racketHand: .left, watchWrist: .left)
        let stroke = SessionRows(info: info, rows: [row]).season().strokes[0].stroke
        XCTAssertEqual(stroke.t, 74.074)
        XCTAssertEqual(stroke.hand, .left)
    }
}
