import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class WebExportTests: XCTestCase {
    private struct Samples: Decodable { let t: [Double]; let gyro_x, gyro_y, gyro_z: [Float] }
    private struct Session: Decodable {
        let session: SessionInfo; let manifest: MotionManifest?; let sync: SyncRecord?; let strokes: StrokeFile?; let labels: [StrokeLabel]
        let outcomes: [OutcomeRecord]; let positions: [PositionRecord]; let blocks: [BlockRecord]; let samples: Samples?
        let film: FilmRecord?; let plays: PlayFile?
    }
    private struct Input: Decodable { let sessions: [Session] }
    private struct Fixture: Decodable { let input: Input; let expected: WebExport }

    private static func fixture() throws -> Fixture {
        let file = URL(fileURLWithPath: #filePath).deletingLastPathComponent().appendingPathComponent("../../fixtures/web-export.json")
        return try TennisJSON.read(Fixture.self, from: file)
    }

    /// The sessions of the shared fixture, as the app would have them on disk.
    private func makeRepository(_ sessions: [Session]) throws -> SessionRepository {
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        let store = repository.store
        for item in sessions {
            let id = item.session.sessionID
            try store.write(item.session, SessionStore.File.session, session: id)
            if let manifest = item.manifest { try store.write(manifest, SessionStore.File.manifest, session: id) }
            if let sync = item.sync { try store.write(sync, SessionStore.File.sync, session: id) }
            if let strokes = item.strokes { try store.write(strokes, SessionStore.File.strokes, session: id) }
            if let film = item.film { try store.write(film, SessionStore.File.film, session: id) }
            if let plays = item.plays { try store.write(plays, SessionStore.File.plays, session: id) }
            try store.write(item.labels, SessionStore.File.labels, session: id)
            try store.write(item.outcomes, SessionStore.File.outcomes, session: id)
            try store.write(item.positions, SessionStore.File.positions, session: id)
            try store.write(item.blocks, SessionStore.File.blocks, session: id)
            guard let gyro = item.samples else { continue }
            let samples = gyro.t.indices.map { i in
                MotionSample(t: gyro.t[i], seq: UInt32(i), acc: .zero, gyro: Vec3(x: gyro.gyro_x[i], y: gyro.gyro_y[i], z: gyro.gyro_z[i]),
                             gravity: .zero, quat: .zero)
            }
            try MotionFile.encode(samples, chunkIndex: 0).write(to: store.url(SessionStore.File.chunk(0), session: id))
        }
        return repository
    }

    func testWholeHistory() async throws {
        let fixture = try Self.fixture()
        let repository = try makeRepository(fixture.input.sessions)
        let ids = fixture.input.sessions.map(\.session.sessionID)
        // Not analysed yet, and damaged: neither may stop the rest.
        for id in ["waiting", "damaged"] {
            try await repository.create(SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right))
        }
        try Data("{".utf8).write(to: repository.folder("damaged").appendingPathComponent(SessionStore.File.strokes))

        // The trial whose blocks are in the fixture, and one that was only drawn.
        let block = try XCTUnwrap(fixture.expected.answers?.trials.first)
        var trial = Trial.draw(name: try XCTUnwrap(block.title), oldWay: "a", newWay: "b", blocksPerArm: 13, strokesPerBlock: 10, seed: 1)
        trial.id = block.trialID
        for (index, id) in ids.enumerated() { trial.record(index: index, sessionID: id) }
        let drawn = Trial.draw(name: "n", oldWay: "a", newWay: "b", blocksPerArm: 13, strokesPerBlock: 10, seed: 2)

        let folder = SessionFixture.temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        let output = try await WebExporter(repository: repository, trials: [drawn, trial]).write(into: folder) { done, total in
            XCTAssertLessThanOrEqual(done, total)
        }
        XCTAssertEqual([output.sessions, output.withoutStrokes, output.unreadable], [ids.count, 1, 1])
        XCTAssertNotNil(output.url.lastPathComponent.range(of: "^tennis-[0-9]{4}-[0-9]{2}-[0-9]{2}\\.json$", options: .regularExpression))

        let made = try TennisJSON.read(WebExport.self, from: output.url)
        XCTAssertEqual(made.source, "iphone")
        XCTAssertEqual(made.answers, fixture.expected.answers)
        XCTAssertEqual(made.sessions.map(\.distanceWatchM), fixture.expected.sessions.map(\.distanceWatchM))
        XCTAssertEqual(made.sessions.map(\.filmPausedS), fixture.expected.sessions.map(\.filmPausedS))
        // The numbers are compared one by one in the tests of TennisCore.
        XCTAssertEqual(made.sessions.map(\.sessionID), ids)
        XCTAssertEqual(output.strokes, fixture.expected.sessions.reduce(0) { $0 + $1.strokes.count })
        for (mine, theirs) in zip(made.sessions, fixture.expected.sessions) {
            XCTAssertEqual(mine.synthetic, theirs.synthetic)
            XCTAssertEqual(mine.plays, theirs.plays)
            XCTAssertEqual(mine.heart, theirs.heart)
            XCTAssertEqual(mine.devices, theirs.devices)
            XCTAssertEqual(mine.strokes.map(\.id), theirs.strokes.map(\.id))
            XCTAssertEqual(mine.strokes.map(\.marked), theirs.strokes.map(\.marked))
            XCTAssertEqual(mine.strokes.map(\.modelKind), theirs.strokes.map(\.modelKind))
            XCTAssertEqual(mine.strokes.map(\.curve), theirs.strokes.map(\.curve))
            XCTAssertEqual(mine.track?.x.count, theirs.track?.x.count)
        }
    }

    func testTheHeartMaxGoesWithTheAnswers() async throws {
        let repository = try makeRepository(Self.fixture().input.sessions)
        let folder = SessionFixture.temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        let output = try await WebExporter(repository: repository, trials: [], hrMax: 187).write(into: folder) { _, _ in }
        XCTAssertEqual(try TennisJSON.read(WebExport.self, from: output.url).answers?.hrMaxBpm, 187)
        XCTAssertFalse(try String(contentsOf: output.url, encoding: .utf8).contains("birth"))
    }

    func testKeptCurvesGiveTheSameNumbers() async throws {
        let sessions = try Self.fixture().input.sessions.filter { $0.session.measuresSwing && $0.samples != nil && $0.manifest != nil }
        XCTAssertFalse(sessions.isEmpty)
        let repository = try makeRepository(sessions)
        for item in sessions {
            let id = item.session.sessionID
            // The samples of the fixture are fewer than its manifest promises.
            var manifest = try XCTUnwrap(item.manifest)
            manifest.chunks = [MotionChunkInfo(index: 0, count: 1, crc32: 0, bytes: 1)]
            try repository.store.write(manifest, SessionStore.File.manifest, session: id)
            let before = repository.fingerprint(id)
            let first = try await repository.webSession(repository.bundle(id))
            XCTAssertNotNil(try repository.store.read(CurveFile.self, SessionStore.File.curves, session: id))
            XCTAssertEqual(repository.fingerprint(id), before, "a session is not sent again because its curves were kept")
            // Without its samples, so the numbers can only come from the kept file.
            await repository.releaseMotion()
            try FileManager.default.removeItem(at: repository.store.url(SessionStore.File.chunk(0), session: id))
            let second = try await repository.webSession(repository.bundle(id))
            XCTAssertEqual(first, second)
        }
    }

    func testOneSessionHasNoAnswers() async throws {
        let sessions = try Self.fixture().input.sessions
        let id = try XCTUnwrap(sessions.last).session.sessionID
        let folder = SessionFixture.temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        let output = try await WebExporter(repository: makeRepository(sessions), trials: []).write(only: id, into: folder) { _, _ in }
        let made = try TennisJSON.read(WebExport.self, from: output.url)
        XCTAssertEqual(made.sessions.map(\.sessionID), [id])
        XCTAssertNil(made.answers)
    }

    func testDamagedMotionCostsOnlyTheCurves() async throws {
        let item = try XCTUnwrap(Self.fixture().input.sessions.first)
        let repository = try makeRepository([item])
        let id = item.session.sessionID
        // Reads the speed of the strokes added by hand and keeps it, as when the session was on screen.
        _ = try await repository.bundle(id)
        await repository.releaseMotion()
        try Data([1, 2, 3]).write(to: repository.store.url(SessionStore.File.chunk(0), session: id))
        let folder = SessionFixture.temporary()
        defer { try? FileManager.default.removeItem(at: folder) }
        let output = try await WebExporter(repository: repository, trials: []).write(only: id, into: folder) { _, _ in }
        let strokes = try TennisJSON.read(WebExport.self, from: output.url).sessions[0].strokes
        XCTAssertFalse(strokes.isEmpty)
        XCTAssertTrue(strokes.allSatisfy { $0.curve == nil && $0.swingDPS != nil })
    }

    func testNothingIsLeftBehind() async throws {
        let repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        try await repository.create(SessionInfo(sessionID: "waiting", playerID: "p", racketHand: .right, watchWrist: .right))
        let exporter = WebExporter(repository: repository, trials: [])
        let folder = SessionFixture.temporary()
        do {
            _ = try await exporter.write(into: folder) { _, _ in }
            XCTFail("there is nothing to export")
        } catch {
            XCTAssertEqual(error as? WebExporter.Failure, .noStrokes)
        }
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.path))

        let stopped = Task { () async throws -> WebExporter.Output in
            // The run begins only once it is cancelled.
            while !Task.isCancelled { await Task.yield() }
            return try await exporter.write(into: folder) { _, _ in }
        }
        stopped.cancel()
        do {
            _ = try await stopped.value
            XCTFail("the run was cancelled")
        } catch {
            XCTAssertTrue(error is CancellationError)
        }
        XCTAssertFalse(FileManager.default.fileExists(atPath: folder.path))
    }

    @MainActor func testTheFileGoesWithTheScreen() async throws {
        let repository = try makeRepository(Self.fixture().input.sessions)
        let model = WebExportModel(exporter: WebExporter(repository: repository, trials: []), session: nil)
        model.start()
        for _ in 0..<600 where model.output == nil { try await Task.sleep(nanoseconds: 50_000_000) }
        let url = try XCTUnwrap(model.output).url
        XCTAssertTrue(FileManager.default.fileExists(atPath: url.path))
        model.close()
        XCTAssertFalse(FileManager.default.fileExists(atPath: url.path))
        XCTAssertEqual(model.phase, .idle)
    }

    func testAFullPhoneIsNamed() {
        XCTAssertTrue(WebExportModel.message(CocoaError(.fileWriteOutOfSpace)).contains("hết bộ nhớ"))
        XCTAssertFalse(WebExportModel.message(CocoaError(.fileReadCorruptFile)).contains("hết bộ nhớ"))
    }
}
