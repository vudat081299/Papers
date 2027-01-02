import Foundation
import Observation
import TennisCore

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
    /// `nil` until the parts with a ball in play were looked for.
    private(set) var plays: PlayTimeline?
    private(set) var loadFailed = false
    /// A stroke is being added; a second tap would add it twice.
    private(set) var isAdding = false
    var error: String?
    /// Changes with every edit and every new reading, so that what was read before is not shown after it.
    @ObservationIgnored private var round = 0
    @ObservationIgnored let swings: SwingHistory

    init(app: AppModel, sessionID: String) {
        self.app = app
        self.sessionID = sessionID
        swings = SwingHistory(library: app.library)
    }

    /// Only what the web has of the session: there is nothing here to change.
    var isReadOnly: Bool { bundle?.isCopy == true }
    var state: AnalysisState? { app.analysis.states[sessionID] }
    var videoURL: URL? { bundle?.hasVideo == true ? app.repository.videoURL(sessionID) : nil }
    var videoStart: Double { bundle?.videoStart ?? 0 }
    var duration: Double { bundle?.videoDuration ?? 0 }
    var lastMinute: Double { items.last?.minute ?? 0 }

    /// The film may go while the numbers stay: nothing more is to be learned from it, or the app cannot. Otherwise it waits for an answer, or is at work.
    func canDeleteVideo(_ state: AnalysisState?) -> Bool {
        guard videoURL != nil else { return false }
        switch state {
        case .done: return true
        case .blocked, .failed: return bundle?.strokes != nil
        default: return false
        }
    }

    func item(_ id: String) -> StrokeItem? { items.first { $0.id == id } ?? rejected.first { $0.id == id } }

    // MARK: Video

    /// In movie seconds, as everything here that is about the video.
    func videoTime(of item: StrokeItem) -> Double? { item.tVideo.map { $0 - videoStart } }

    /// `nil` when the stroke was not filmed.
    func clip(of item: StrokeItem) -> ClosedRange<Double>? {
        guard bundle != nil, let time = videoTime(of: item) else { return nil }
        return ClipPlanner.clip(id: item.id, at: time, duration: duration)?.span
    }

    func reel(_ items: [StrokeItem]) -> [ClipRange] {
        ClipPlanner.merged(items.compactMap { item in videoTime(of: item).map { (id: item.id, time: $0) } }, duration: duration)
    }

    func load() async {
        round += 1
        do {
            var current: Int, result: Reading
            repeat {
                current = round
                result = try await Self.read(app.library, sessionID)
            } while current != round
            bundle = result.bundle
            items = result.items
            rows = result.rows
            rejected = result.rejected
            plays = result.plays
            loadFailed = false
        } catch {
            Log.fail(.data, "read a session", error)
            // A copy whose session was deleted on the web: what is on screen stays until its page is closed.
            loadFailed = !isReadOnly
        }
    }

    private typealias Reading = (bundle: SessionBundle, rows: [ShotRow], items: [StrokeItem], rejected: [StrokeItem], plays: PlayTimeline?)

    nonisolated private static func read(_ library: SessionLibrary, _ id: String) async throws -> Reading {
        let bundle = try await library.bundle(id)
        let rows = bundle.rows
        return (bundle, rows, StrokeItem.build(bundle, rows: rows), StrokeItem.rejected(bundle), bundle.copy.map { PlayTimeline($0) } ?? PlayTimeline(bundle))
    }

    // MARK: Labels

    @discardableResult
    func setKind(_ kind: StrokeKind, for items: [StrokeItem]) async -> Bool {
        let labels = items.map { StrokeLabel(eventID: $0.id, tWatch: $0.tWatch, kind: kind, author: "player") }
        return await edit { repository, id in try await repository.saveLabels(labels, session: id) }
    }

    @discardableResult
    func reject(_ item: StrokeItem) async -> Bool {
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

    /// The player's own kind goes, and the one the app found holds again.
    @discardableResult
    func useGuess(for item: StrokeItem) async -> Bool {
        await edit { repository, id in _ = try await repository.removeLabel(item.id, session: id) }
    }

    func add(at tVideo: Double, kind: StrokeKind) async -> Bool {
        guard !isReadOnly, !isAdding, let sync = bundle?.sync, sync.status != .failed else { return false }
        if items.contains(where: { item in item.isAdded && item.tVideo.map { abs($0 - tVideo) < TennisConfig.eventMatchSeconds } == true }) {
            error = "Bạn đã thêm một cú ở đúng chỗ này rồi."
            return false
        }
        isAdding = true
        defer { isAdding = false }
        let label = StrokeLabel(eventID: UUID().uuidString.lowercased(), tWatch: sync.toWatch(tVideo), kind: kind, author: "player")
        return await edit { repository, id in _ = try await repository.saveLabel(label, session: id) }
    }

    /// Changes the screen at once: with hundreds of strokes to go through, reading the session again after each tap is too slow.
    @discardableResult
    func setOutcome(_ outcome: ShotOutcome?, for item: StrokeItem) async -> Bool { await setOutcomes(outcome, for: [item]) }

    @discardableResult
    func setOutcomes(_ outcome: ShotOutcome?, for strokes: [StrokeItem]) async -> Bool {
        guard !isReadOnly else { return false }
        guard !strokes.isEmpty else { return true }
        let ids = Set(strokes.map(\.id))
        do {
            let saved = try await app.repository.saveOutcomes(outcome, strokes.map { ($0.id, $0.tWatch) }, session: sessionID)
            let recordedAt = Dictionary(saved.map { ($0.eventID, $0.updatedAt) }, uniquingKeysWith: { $1 })
            round += 1
            bundle?.outcomes = saved
            bundle?.work.clashes.removeAll { $0.field == StrokeEdit.Field.outcome && ids.contains($0.strokeID) }
            for index in items.indices where ids.contains(items[index].id) { items[index].outcome = outcome }
            for index in rows.indices where ids.contains(rows[index].eventID) {
                rows[index].outcome = outcome
                rows[index].recordedAt = recordedAt[rows[index].eventID]
            }
            app.cloud.changed()
            return true
        } catch {
            Log.fail(.data, "save an edit", error)
            self.error = Self.notSaved
            return false
        }
    }

    private static let notSaved = "Chưa lưu được thay đổi. Kiểm tra bộ nhớ của máy rồi thử lại."

    /// A change that the analysis has to follow.
    @discardableResult
    private func rework(_ change: @Sendable (SessionRepository, String) async throws -> Void) async -> Bool {
        await edit { repository, id in
            try await app.analysis.whilePaused(id) { try await change(repository, id) }
        }
    }

    @discardableResult
    private func edit(_ change: (SessionRepository, String) async throws -> Void) async -> Bool {
        guard !isReadOnly else { return false }
        do {
            try await change(app.repository, sessionID)
        } catch {
            Log.fail(.data, "save an edit", error)
            self.error = Self.notSaved
            return false
        }
        app.cloud.changed()
        await load()
        return true
    }

    // MARK: Position questions

    func answerWearer(_ replies: [WearerReply]) async {
        await rework { repository, id in try await repository.answerWearer(replies, session: id) }
    }

    /// "Đây không phải tôi" at a video time (`StrokeItem.tVideo`). Returns the place to open `WearerPickView` with, `nil` when
    /// nothing was saved. The question also stays in the banner until it is answered.
    func denyWearer(at tVideo: Double) async -> Double? {
        let isSaved = await rework { repository, id in _ = try await repository.denyWearer(at: tVideo, session: id) }
        return isSaved ? bundle?.work.askingAt : nil
    }

    func skipPositions() async {
        await rework { repository, id in try await repository.updateWork(id) { $0.positionsSkipped = true } }
    }

    func calibrate(_ record: CalibrationRecord) async {
        await rework { repository, id in try await repository.recalibrate(record, session: id) }
    }

    /// The lines from before an alarm still fit the picture at `tVideo`.
    func keepLines(at tVideo: Double) async {
        await rework { repository, id in try await repository.keepLines(at: tVideo, session: id) }
    }

    // MARK: Repairs

    func setClock(_ sync: SyncRecord) async -> Bool {
        await rework { repository, id in try await repository.setClock(sync, session: id) }
    }

    func setHands(racket: Hand, watch: Hand) async -> Bool {
        await rework { repository, id in try await repository.setHands(racket: racket, watch: watch, session: id) }
    }

    /// "Đã đúng": the hands of this session are not asked about again.
    func confirmHands() async {
        await edit { repository, id in try await repository.updateWork(id) { $0.handsConfirmed = true } }
    }
}
