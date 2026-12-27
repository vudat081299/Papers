import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The whole analysis on a rendered video whose answers are known (tools/demo-video): real video and sound decoding,
/// Apple's real person detector, the shipped model. Skipped unless TENNIS_DEMO names a session folder.
final class DemoSessionTests: XCTestCase {
    private struct Truth: Decodable {
        struct Clock: Decodable { let a, b: Double }
        struct Stroke: Decodable { let t_watch: Double }
        let session_id: String
        let clock: Clock
        let strokes: [Stroke]
        let path: [[Double]]

        func place(at t: Double) -> Point2 {
            let next = min(max(1, path.firstIndex { $0[0] >= t } ?? path.count - 1), path.count - 1)
            let (a, b) = (path[next - 1], path[next])
            let share = min(1, max(0, (t - a[0]) / (b[0] - a[0])))
            return Point2(x: a[1] + share * (b[1] - a[1]), y: a[2] + share * (b[2] - a[2]))
        }
    }

    func testRenderedSession() async throws {
        guard let path = ProcessInfo.processInfo.environment["TENNIS_DEMO"], !path.isEmpty else { throw XCTSkip("TENNIS_DEMO is not set") }
        let source = URL(fileURLWithPath: path, isDirectory: true)
        let truth = try JSONDecoder().decode(Truth.self, from: Data(contentsOf: source.appendingPathComponent("truth.json")))
        let files = FileManager.default
        let root = files.temporaryDirectory.appendingPathComponent("demo-\(UUID().uuidString)", isDirectory: true)
        defer { try? files.removeItem(at: root) }
        let sessions = root.appendingPathComponent("Sessions", isDirectory: true)
        try files.createDirectory(at: sessions, withIntermediateDirectories: true)
        try files.createDirectory(at: root.appendingPathComponent("Work"), withIntermediateDirectories: true)
        let folder = sessions.appendingPathComponent(truth.session_id, isDirectory: true)
        try files.copyItem(at: source, to: folder)
        // What the app must work out by itself.
        for name in [SessionStore.File.sync, SessionStore.File.strokes, SessionStore.File.positions] {
            try? files.removeItem(at: folder.appendingPathComponent(name))
        }

        let repository = SessionRepository(sessions: sessions, work: root.appendingPathComponent("Work", isDirectory: true))
        let pipeline = AnalysisPipeline(repository: repository)
        let began = Date()
        var state = try await pipeline.run(truth.session_id) { _, _ in }
        var questions = 0
        while case .needsWearer(let times) = state, questions < 20 {
            questions += times.count
            let replies = times.map { WearerReply(askedAt: $0, answers: [.init(tVideo: $0, position: truth.place(at: $0))]) }
            try await repository.answerWearer(replies, session: truth.session_id)
            state = try await pipeline.run(truth.session_id) { _, _ in }
        }
        let took = Date().timeIntervalSince(began)
        let bundle = try await repository.bundle(truth.session_id)

        let middle = truth.strokes[truth.strokes.count / 2].t_watch
        let clockError = abs((bundle.sync?.toVideo(middle) ?? .infinity) - (truth.clock.a * middle + truth.clock.b))
        let found = truth.strokes.filter { stroke in bundle.events.contains { abs($0.tWatch - stroke.t_watch) < 0.25 } }.count
        let seen = bundle.positions.filter(\.seen)
        let errors = seen.compactMap { record in record.point.map { $0.distance(to: truth.place(at: record.tVideo)) } }.sorted()
        let median = errors.isEmpty ? Double.infinity : errors[errors.count / 2]
        let worst = errors.isEmpty ? Double.infinity : errors[min(errors.count - 1, errors.count * 95 / 100)]
        let placed = bundle.rows.filter { $0.depthM != nil }.count
        print(String(format: "DEMO state=%@ seconds=%.0f clock=%@ error=%.3fs strokes=%d/%d rows=%d placed=%d looked=%d seen=%d median=%.2fm p95=%.2fm questions=%d model=%@",
                     "\(state)", took, "\(bundle.sync?.status.rawValue ?? "none")", clockError, found, truth.strokes.count, bundle.rows.count, placed,
                     bundle.positions.count, seen.count, median, worst, questions, bundle.strokes?.modelVersion ?? "none"))

        XCTAssertEqual(state, .done)
        XCTAssertEqual(bundle.sync?.status, .ok)
        XCTAssertLessThan(clockError, 0.05)
        XCTAssertGreaterThanOrEqual(Double(found), 0.95 * Double(truth.strokes.count))
        XCTAssertGreaterThan(Double(seen.count), 0.8 * Double(bundle.positions.count))
        XCTAssertLessThan(median, 0.4)
    }
}
