import Foundation
import Observation
import TennisCore

/// Goes through the strokes without a result, one after another, and says how much closer each one brings the answer.
@MainActor
@Observable
final class OutcomeWalk {
    enum Purpose: Hashable, Sendable {
        case forehands, marked, others
        /// The strokes of a trial.
        case trial(Set<String>)

        var title: String {
            switch self {
            case .forehands: return "Cú thuận tay"
            case .marked: return "Cú đã đánh dấu"
            case .others: return "Các cú còn lại"
            case .trial: return "Cú của thử nghiệm"
            }
        }
    }

    enum Stage: Equatable {
        case opening, unreadable
        case asking(StrokeItem)
        /// Past the last stroke, or nothing to go through.
        case done
    }

    /// How long a tapped button stays filled before the next stroke comes.
    static let pause = Duration.milliseconds(150)

    let review: ReviewModel
    private(set) var purpose: Purpose
    /// `nil` until the session is read. Fixed then, so a recorded stroke can still be gone back to.
    private(set) var ids: [String]?
    private(set) var index = 0
    /// The result just tapped, until the next stroke comes.
    private(set) var chosen: ShotOutcome?
    /// The answer when the walk started, and now.
    private var before: MissReport?
    private var report: MissReport?
    private var hasUsable = false
    /// All sessions as they were when the walk started.
    @ObservationIgnored private var sessions: [SessionRows] = []

    init(review: ReviewModel, purpose: Purpose) {
        self.review = review
        self.purpose = purpose
    }

    /// `nil` at the end.
    var item: StrokeItem? { ids.flatMap { $0.indices.contains(index) ? review.item($0[index]) : nil } }
    var left: Int { (ids?.count ?? 0) - index }
    var canGoBack: Bool { index > 0 }

    var stage: Stage {
        if let item { return .asking(item) }
        if ids != nil { return .done }
        return review.loadFailed ? .unreadable : .opening
    }

    /// Of all strokes this walk is about, also those given a result on another day.
    var share: Double {
        let open = (ids ?? []).filter { review.item($0)?.outcome == nil }.count
        let recorded = tally.recorded
        return recorded + open == 0 ? 0 : Double(recorded) / Double(recorded + open)
    }

    /// Strokes of any kind that could be recorded once this walk is over.
    var others: Int { purpose == .others ? 0 : queue(.others).count }

    /// What has been recorded of the strokes this walk is about, for its end.
    var tally: OutcomeTally {
        OutcomeTally(review.items.filter { item in purpose == .forehands ? item.kind == .forehand : ids?.contains(item.id) == true })
    }

    var note: String {
        guard let report, let before else { return "" }
        guard purpose == .forehands else { return "Kết quả lưu ngay khi bấm." }
        guard hasUsable else {
            return "Các cú này chưa có vị trí trên sân, nên chỉ dùng cho tỷ lệ vào sân, chưa giúp trả lời “hỏng khi nào”."
        }
        return OutcomeQueue.note(report, before: before)
    }

    /// Usable forehands on the way to the next answer. `nil` when recording more is not what is missing.
    var goal: (done: Int, total: Int)? {
        guard purpose == .forehands, hasUsable, let report, report.verdict != .tooManyUnsure, let next = report.nextLook else { return nil }
        let done = report.available + report.unfinished
        return done < next ? (done, next) : nil
    }

    func open() async {
        if review.bundle == nil { await review.load() }
        guard review.bundle != nil, ids == nil else { return }
        start(purpose)
        let all = await review.app.allRows()
        before = await Self.compute(all)
        sessions = all
        await count()
    }

    func start(_ purpose: Purpose) {
        self.purpose = purpose
        hasUsable = review.rows.contains { $0.outcome == nil && OutcomeQueue.countsForMisses($0) }
        ids = queue(purpose)
        index = 0
    }

    /// Only strokes that can be watched: nobody remembers the others, and "not clear" for all of them would hold back the answer.
    private func queue(_ purpose: Purpose) -> [String] { waiting(purpose).filter { review.item($0).map(review.isFilmed) ?? false } }

    private func waiting(_ purpose: Purpose) -> [String] {
        switch purpose {
        case .forehands: return OutcomeQueue.forehands(review.rows)
        case .marked: return OutcomeQueue.open(review.rows, among: Set(review.items.filter(\.isMarked).map(\.id)))
        case .others: return OutcomeQueue.open(review.rows, among: Set(review.rows.map(\.eventID)))
        case .trial(let strokes): return OutcomeQueue.open(review.rows, among: strokes)
        }
    }

    /// Again after every result, because each one can finish a session or tip the share of unclear ones.
    func count() async {
        guard let place = sessions.firstIndex(where: { $0.info.sessionID == review.sessionID }) else { return }
        sessions[place].rows = review.rows
        let result = await Self.compute(sessions)
        if !Task.isCancelled { report = result }
    }

    nonisolated private static func compute(_ sessions: [SessionRows]) async -> MissReport { MissAnalysis.run(sessions.flatMap(\.rows)) }

    func next() { index += 1 }
    func back() { index = max(0, index - 1) }

    /// Shows the tapped button for a moment, then records. Returns what VoiceOver says about it.
    func choose(_ outcome: ShotOutcome) async -> String? {
        guard chosen == nil, let item else { return nil }
        chosen = outcome
        try? await Task.sleep(for: Self.pause)
        chosen = nil
        guard self.item?.id == item.id else { return nil }
        record(outcome)
        return "Đã chấm \(outcome.title). " + (left > 0 ? "Còn \(left) cú." : "Đã đi hết.")
    }

    /// The next stroke comes at once; saving goes on meanwhile.
    func record(_ outcome: ShotOutcome) {
        guard let item else { return }
        next()
        Task { await review.setOutcome(outcome, for: item) }
    }

    /// `nil`: not a stroke at all.
    func change(to kind: StrokeKind?) async {
        guard let item else { return }
        if let kind { await review.setKind(kind, for: [item]) } else { await review.reject(item) }
        guard review.error == nil else { return }
        if kind == nil, item.isAdded, let place = ids?.firstIndex(of: item.id) {
            // Nothing is left of a stroke added by hand, so there is nothing to come back to.
            ids?.remove(at: place)
            if place < index { index -= 1 }
        } else if purpose == .forehands || kind == nil {
            // A volley renamed here still belongs to the marked strokes; a forehand walk has no more use for it.
            next()
        }
    }
}
