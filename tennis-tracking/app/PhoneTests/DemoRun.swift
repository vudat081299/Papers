import Foundation
import TennisCore
#if canImport(PhoneLogic)
@testable import PhoneLogic
#elseif canImport(TennisTracking)
@testable import TennisTracking
#endif

/// The whole analysis on a rendered video whose answers are known (tools/demo-video): real video and sound decoding,
/// Apple's real person detector, the shipped model. Used by `DemoSessionTests` and, on the Mac itself, by tools/demo-video/analyse.sh.
struct DemoRun {
    struct Truth: Decodable {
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

    var state: AnalysisState
    var bundle: SessionBundle
    var truth: Truth
    var clockError: Double
    var found: Int
    var seenShare: Double
    var placed: Int
    /// Longest stretch, from the first sight on, without a position. The tracker calls the player lost after 1 s.
    var longestGap: Double
    /// Middle error of the run speed at the strokes, and how many fall on the other side: running instead of set, or the reverse.
    var runError: Double
    var swapped: Int
    var median: Double
    var summary: String

    /// What is wrong with the result; empty when everything is as it should be.
    var complaints: [String] {
        var all: [String] = []
        if state != .done { all.append("state \(state)") }
        if bundle.sync?.status != .ok { all.append("clock not matched") }
        if clockError >= 0.05 { all.append("clock off by \(clockError) s") }
        if Double(found) < 0.95 * Double(truth.strokes.count) { all.append("only \(found) of \(truth.strokes.count) strokes") }
        if seenShare <= 0.8 { all.append("player seen in \(seenShare) of the frames") }
        if placed < truth.strokes.count { all.append("only \(placed) strokes have a place") }
        if let count = bundle.plays?.plays.reduce(0, { $0 + $1.strokes }), count < found { all.append("only \(count) strokes lie in a play") }
        if bundle.plays?.hits.isEmpty ?? true { all.append("no ball heard") }
        if longestGap > 1.5 { all.append("nobody seen for \(longestGap) s") }
        if runError >= 0.5 { all.append("run speed off by \(runError) m/s") }
        if swapped > 0 { all.append("\(swapped) strokes on the wrong side of running and set") }
        if median >= 0.4 { all.append("median error \(median) m") }
        return all
    }

    /// Works on a copy of `source` in `root`, which then holds `Sessions` and `Work` as the app keeps them.
    static func run(_ source: URL, in root: URL) async throws -> DemoRun {
        let truth = try JSONDecoder().decode(Truth.self, from: Data(contentsOf: source.appendingPathComponent("truth.json")))
        let files = FileManager.default
        let sessions = root.appendingPathComponent("Sessions", isDirectory: true)
        try files.createDirectory(at: sessions, withIntermediateDirectories: true)
        try files.createDirectory(at: root.appendingPathComponent("Work"), withIntermediateDirectories: true)
        let folder = sessions.appendingPathComponent(truth.session_id, isDirectory: true)
        try files.copyItem(at: source, to: folder)
        // What the app must work out by itself.
        for name in [SessionStore.File.sync, SessionStore.File.strokes, SessionStore.File.positions, SessionStore.File.plays] {
            try? files.removeItem(at: folder.appendingPathComponent(name))
        }

        let repository = SessionRepository(sessions: sessions, work: root.appendingPathComponent("Work", isDirectory: true))
        // The demo is one film, so there is nothing to join.
        let pipeline = AnalysisPipeline(repository: repository) { _, _ in .keep(JoinRefusal(reason: .unreadable)) }
        let began = Date()
        let report: @Sendable (AnalysisStep, Double) -> Void = { step, share in Progress.shared.note(step, share) }
        var state = try await pipeline.run(truth.session_id, progress: report)
        var questions = 0
        while case .needsWearer(let times) = state, questions < 20 {
            questions += times.count
            let replies = times.map { WearerReply(askedAt: $0, answers: [.init(tVideo: $0, position: truth.place(at: $0))]) }
            try await repository.answerWearer(replies, session: truth.session_id)
            state = try await pipeline.run(truth.session_id, progress: report)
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
        var longestGap = 0.0
        for (one, next) in zip(seen, seen.dropFirst()) { longestGap = max(longestGap, next.tVideo - one.tVideo) }
        let runs: [(app: Double, real: Double)] = bundle.rows.compactMap { row in
            guard let speed = row.runMPS, let time = bundle.events.first(where: { $0.eventID == row.eventID })?.tVideo,
                  let real = TrackSmoother.runSpeed(at: time, t: truth.path.map { $0[0] }, points: truth.path.map { Point2(x: $0[1], y: $0[2]) })
            else { return nil }
            return (speed, real)
        }
        let runErrors = runs.map { abs($0.app - $0.real) }.sorted()
        let runError = runErrors.isEmpty ? Double.infinity : runErrors[runErrors.count / 2]
        let sides = runs.map { (TrackSmoother.movement($0.app), TrackSmoother.movement($0.real)) }.filter { $0.0 != .between && $0.1 != .between }
        let swapped = sides.filter { $0.0 != $0.1 }.count
        let summary = String(format: "DEMO state=%@ seconds=%.0f clock=%@ error=%.3fs strokes=%d/%d rows=%d placed=%d looked=%d seen=%d median=%.2fm p95=%.2fm questions=%d gap=%.1fs run=%.2fm/s swapped=%d/%d model=%@",
                     "\(state)", took, "\(bundle.sync?.status.rawValue ?? "none")", clockError, found, truth.strokes.count, bundle.rows.count, placed,
                     bundle.positions.count, seen.count, median, worst, questions, longestGap, runError, swapped, sides.count, bundle.strokes?.modelVersion ?? "none")
        print(summary)
        return DemoRun(state: state, bundle: bundle, truth: truth, clockError: clockError, found: found,
                       seenShare: Double(seen.count) / Double(max(1, bundle.positions.count)), placed: placed, longestGap: longestGap, runError: runError, swapped: swapped, median: median, summary: summary)
    }

    /// A line every tenth of a step, so a slow machine shows how slow.
    private final class Progress: @unchecked Sendable {
        static let shared = Progress()
        private let lock = NSLock()
        private let began = Date()
        private var last = ""

        func note(_ step: AnalysisStep, _ share: Double) {
            let line = "\(step) \(Int(share * 10) * 10)%"
            lock.withLock {
                guard line != last else { return }
                last = line
                print("DEMO \(line) after \(Int(Date().timeIntervalSince(began))) s")
                fflush(stdout)
            }
        }
    }
}
