import Foundation
import Observation
import TennisCore

struct CurvePoint: Identifiable, Equatable, Sendable {
    /// Seconds from the stroke, negative before it.
    var time: Double
    var dps: Double
    var id: Double { time }
}

/// One session on screen. Edits go to `labels.json` and `outcomes.json` at once; model results are never touched.
@MainActor
@Observable
final class ReviewModel {
    let app: AppModel
    let sessionID: String
    private(set) var bundle: SessionBundle?
    private(set) var items: [StrokeItem] = []
    private(set) var rows: [ShotRow] = []
    private(set) var rejected: [StrokeItem] = []
    private(set) var loadFailed = false
    var error: String?

    init(app: AppModel, sessionID: String) {
        self.app = app
        self.sessionID = sessionID
    }

    var state: AnalysisState? { app.analysis.states[sessionID] }
    var videoURL: URL? { bundle?.hasVideo == true ? app.repository.videoURL(sessionID) : nil }
    var videoStart: Double { bundle?.videoStart ?? 0 }
    var lastMinute: Double { items.last?.minute ?? 0 }

    func item(_ id: String) -> StrokeItem? { items.first { $0.id == id } ?? rejected.first { $0.id == id } }

    func load() async {
        do {
            let result = try await Self.read(app.repository, sessionID)
            bundle = result.bundle
            items = result.items
            rows = result.rows
            rejected = result.rejected
            loadFailed = false
        } catch {
            loadFailed = true
        }
    }

    nonisolated private static func read(_ repository: SessionRepository, _ id: String) async throws
        -> (bundle: SessionBundle, rows: [ShotRow], items: [StrokeItem], rejected: [StrokeItem]) {
        let bundle = try await repository.bundle(id)
        let rows = bundle.rows
        return (bundle, rows, StrokeItem.build(bundle, rows: rows), StrokeItem.rejected(bundle))
    }

    // MARK: Labels

    func setKind(_ kind: StrokeKind, for items: [StrokeItem]) async {
        let labels = items.map { StrokeLabel(eventID: $0.id, tWatch: $0.tWatch, kind: kind, author: "player") }
        await edit { repository, id in try await repository.saveLabels(labels, session: id) }
    }

    func reject(_ item: StrokeItem) async {
        await edit { repository, id in
            if item.isAdded {
                _ = try await repository.removeLabel(item.id, session: id)
                _ = try await repository.saveOutcome(nil, eventID: item.id, tWatch: item.tWatch, session: id)
            } else {
                let label = StrokeLabel(eventID: item.id, tWatch: item.tWatch, kind: .none, deleted: true, author: "player")
                _ = try await repository.saveLabel(label, session: id)
            }
        }
    }

    func add(at tVideo: Double, kind: StrokeKind) async -> Bool {
        guard let sync = bundle?.sync, sync.status != .failed else { return false }
        let label = StrokeLabel(eventID: UUID().uuidString.lowercased(), tWatch: sync.toWatch(tVideo), kind: kind, author: "player")
        return await edit { repository, id in _ = try await repository.saveLabel(label, session: id) }
    }

    /// Changes the screen at once: with hundreds of strokes to go through, reading the session again after each tap is too slow.
    func setOutcome(_ outcome: ShotOutcome?, for item: StrokeItem) async {
        do {
            bundle?.outcomes = try await app.repository.saveOutcome(outcome, eventID: item.id, tWatch: item.tWatch, session: sessionID)
            if let index = items.firstIndex(where: { $0.id == item.id }) { items[index].outcome = outcome }
            if let index = rows.firstIndex(where: { $0.eventID == item.id }) {
                rows[index].outcome = outcome
                rows[index].recordedAt = bundle?.outcomes.first { $0.eventID == item.id }?.updatedAt
            }
        } catch {
            self.error = Self.notSaved
        }
    }

    private static let notSaved = "Chưa lưu được thay đổi. Kiểm tra bộ nhớ của máy rồi thử lại."

    @discardableResult
    private func edit(_ change: @Sendable (SessionRepository, String) async throws -> Void) async -> Bool {
        do {
            try await change(app.repository, sessionID)
        } catch {
            self.error = Self.notSaved
            return false
        }
        await load()
        return true
    }

    // MARK: Position questions

    func answerWearer(_ replies: [WearerReply]) async {
        await app.analysis.release(sessionID)
        guard await edit({ repository, id in try await repository.answerWearer(replies, session: id) }) else { return }
        app.analysis.start(sessionID)
    }

    /// "Đây không phải tôi" at a video time (`StrokeItem.tVideo`). Returns the place to open `WearerPickView` with, `nil` when
    /// nothing was saved. The question also stays in the banner until it is answered.
    func denyWearer(at tVideo: Double) async -> Double? {
        await app.analysis.release(sessionID)
        guard await edit({ repository, id in _ = try await repository.denyWearer(at: tVideo, session: id) }) else { return nil }
        await app.analysis.refresh(sessionID)
        return bundle?.work.askingAt
    }

    func skipPositions() async {
        await edit { repository, id in try await repository.updateWork(id) { $0.positionsSkipped = true } }
        await app.analysis.refresh(sessionID)
    }

    /// A new calibration makes every later position wrong, so those are worked out again.
    func calibrate(_ record: CalibrationRecord) async {
        await app.analysis.release(sessionID)
        await edit { repository, id in
            try await repository.appendCalibration(record, session: id)
            let isFirst = (try await repository.bundle(id)).calibrations.count == 1
            let from = isFirst ? -Double.infinity : record.validFrom
            try await repository.updateWork(id) { work in
                work.positionsDone = false
                work.positionsSkipped = false
                work.askingAt = nil
                work.unsure.removeAll { $0.tVideo >= from }
                work.wearer.removeAll { $0.tVideo >= from }
                work.locatedUntil = isFirst ? nil : work.locatedUntil.map { min($0, record.validFrom) }
            }
        }
        app.analysis.start(sessionID)
    }

    // MARK: Repairs

    func setClock(_ sync: SyncRecord) async -> Bool {
        await app.analysis.release(sessionID)
        let saved = await edit { repository, id in try await repository.setClock(sync, session: id) }
        app.analysis.start(sessionID)
        return saved
    }

    func setHands(racket: Hand, watch: Hand) async -> Bool {
        await app.analysis.release(sessionID)
        let saved = await edit { repository, id in try await repository.setHands(racket: racket, watch: watch, session: id) }
        app.analysis.start(sessionID)
        return saved
    }

    // MARK: Curve

    /// Wrist speed around one instant of the Watch clock.
    func curve(around tWatch: Double) async -> [CurvePoint] {
        let samples = try? await app.repository.motion(sessionID, from: tWatch - ClipPlanner.before, to: tWatch + ClipPlanner.after)
        return (samples ?? []).map { CurvePoint(time: $0.t - tWatch, dps: $0.gyroDPS) }
    }
}
