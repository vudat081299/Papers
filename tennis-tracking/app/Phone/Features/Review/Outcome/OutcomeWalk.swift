import Foundation
import Observation
import TennisCore

/// Goes through the strokes without a result, one after another, and says how much closer each one brings the answer.
@MainActor
@Observable
final class OutcomeWalk {
    enum Purpose: Hashable, Sendable {
        /// Forehands, backhands and volleys: what the advice is worked out from.
        case ground
        case marked, others
        /// The strokes of a trial.
        case trial(Set<String>)

        var title: String {
            switch self {
            case .ground: return "Cú thuận, trái, vô-lê"
            case .marked: return "Cú đã đánh dấu"
            case .others: return "Các cú còn lại"
            case .trial: return "Cú của phiên thử"
            }
        }
    }

    enum Stage: Equatable {
        case opening, unreadable
        case asking(StrokeItem)
        /// Past the last stroke, or nothing to go through.
        case done
    }

    /// After a clip that nobody tapped: a ball that lands late still gets its tap, before the next stroke takes it.
    static let grace = Duration.milliseconds(900)
    /// How long a tapped button stays filled before the next stroke comes.
    static let pause = Duration.milliseconds(150)

    let review: ReviewModel
    private(set) var purpose: Purpose
    /// `nil` until the session is read. Fixed then, so a recorded stroke can still be gone back to.
    private(set) var ids: [String]?
    private(set) var index = 0
    /// The result just tapped, until the next stroke comes.
    private(set) var chosen: ShotOutcome?
    private(set) var taps = MissTaps()
    /// What `undo` takes back.
    private(set) var lastStep: WalkStep?
    /// A question lies over the clip: nothing goes on until it is answered.
    var isInterrupted = false
    /// Nobody can listen to the buttons before the next stroke comes.
    var needsEveryTap = false
    /// The answer when the walk started, and now.
    private(set) var before: ChaseReport?
    private(set) var report: ChaseReport?
    private(set) var hasUsable = false
    private(set) var advice: AdviceGoal?
    /// All sessions as they were when the walk started.
    @ObservationIgnored private(set) var sessions: [SessionRows] = []
    /// One result after the other, in the order of the taps.
    @ObservationIgnored private var saving: Task<Void, Never>?

    init(review: ReviewModel, purpose: Purpose) {
        self.review = review
        self.purpose = purpose
    }

    /// `nil` at the end.
    var item: StrokeItem? { ids.flatMap { $0.indices.contains(index) ? review.item($0[index]) : nil } }
    /// The stroke that a tap is for: the one on screen, or the one before while the ball of the new clip is still to be hit.
    var target: StrokeItem? { isLate ? earlier : item }
    var isLate: Bool { item != nil && taps.isForTheOneBefore && earlier != nil }
    private var earlier: StrokeItem? { ids.flatMap { $0.indices.contains(index - 1) ? review.item($0[index - 1]) : nil } }
    var left: Int { (ids?.count ?? 0) - index }
    var canGoBack: Bool { index > 0 }
    var goesOnByItself: Bool { taps.goesOnByItself }

    /// Not when some were filmed from the net, where the picture does not show the ball come down: leaving a stroke alone would claim
    /// that it was seen to go in.
    var canTapOnlyMisses: Bool { !(ids ?? []).compactMap(review.item).contains(where: review.isLandingUnseen) }

    /// Strokes that went by without a tap and still have no result.
    var untapped: [StrokeItem] { review.items.filter { taps.passed.contains($0.id) && $0.outcome == nil } }

    /// Closed in the middle, the strokes seen so far would be forgotten: they are asked about first.
    var asksBeforeClosing: Bool { item != nil && !untapped.isEmpty }

    var stage: Stage {
        if let item { return .asking(item) }
        if ids != nil { return .done }
        return review.loadFailed ? .unreadable : .opening
    }

    /// Strokes of any kind that could be recorded once this walk is over.
    var others: Int { purpose == .others ? 0 : queue(.others).count }

    func open() async {
        if review.bundle == nil { await review.load() }
        guard review.bundle != nil, ids == nil else { return }
        await start(purpose)
        let all = await review.app.allRows()
        before = await Self.compute(all)
        sessions = all
        await count()
    }

    func start(_ purpose: Purpose) async {
        // Otherwise the stroke tapped last would come up again.
        await saving?.value
        self.purpose = purpose
        hasUsable = review.rows.contains { $0.outcome == nil && OutcomeQueue.ground.contains($0.kind) && $0.depthM != nil }
        ids = queue(purpose)
        index = 0
        taps = MissTaps()
        // The other kinds have many strokes nobody plays into the court: each is looked at.
        tapOnlyMisses(purpose == .ground && !needsEveryTap)
    }

    /// Only strokes that can be watched: nobody remembers the others, and "not clear" for all of them would hold back the answer.
    private func queue(_ purpose: Purpose) -> [String] { waiting(purpose).filter { review.item($0)?.isFilmed == true } }

    private func waiting(_ purpose: Purpose) -> [String] {
        switch purpose {
        case .ground: return OutcomeQueue.ground(review.rows)
        case .marked: return OutcomeQueue.open(review.rows, among: Set(review.items.filter(\.isMarked).map(\.id)))
        case .others: return OutcomeQueue.open(review.rows, among: Set(review.rows.map(\.eventID)))
        case .trial(let strokes): return OutcomeQueue.open(review.rows, among: strokes)
        }
    }

    /// Again after every result, because each one can finish a session or bring a milestone.
    func count() async {
        guard let place = sessions.firstIndex(where: { $0.info.sessionID == review.sessionID }) else { return }
        sessions[place].rows = review.rows
        let result = await Self.compute(sessions)
        let goal = await Self.goal(sessions)
        if !Task.isCancelled { (report, advice) = (result, goal) }
    }

    /// Without the ways of playing, like `goal`: they change only how the difference is explained.
    nonisolated private static func compute(_ sessions: [SessionRows]) async -> ChaseReport {
        SeasonQuestions(sessions.sorted { $0.info.startedAt < $1.info.startedAt }.map { $0.season() }, ways: [:]).chase()
    }

    /// Without the ways of playing: they do not change how many strokes there are.
    nonisolated private static func goal(_ sessions: [SessionRows]) async -> AdviceGoal? {
        AdviceGoal(Advice.lost(sessions.sorted { $0.info.startedAt < $1.info.startedAt }.map { $0.adviceStrokes() }))
    }

    func next() {
        index += 1
        taps.wentOn()
    }

    func back() {
        index = max(0, index - 1)
        taps.cameBack()
    }

    /// Straight to the end, to answer for the strokes seen so far.
    func stop() { index = ids?.count ?? 0 }

    /// One stroke at a time, each with a tap, or only the misses.
    func tapOnlyMisses(_ isOn: Bool) { taps.isOn = isOn && canTapOnlyMisses }

    func ballWasHit() { taps.ballWasHit() }

    /// The clip on screen has ended. `isAtEnd`: it still stands there, so nobody plays it again or looks for a frame.
    func clipEnded(isAtEnd: () -> Bool = { true }) async {
        guard goesOnByItself, !isInterrupted, let item else { return }
        try? await Task.sleep(for: Self.grace)
        // A tap, a step back or a question in the meantime was about this stroke.
        guard !Task.isCancelled, goesOnByItself, !isInterrupted, isAtEnd(), chosen == nil, self.item?.id == item.id else { return }
        taps.pass([item.id])
        next()
    }

    /// The player says that every stroke without a tap went in.
    func confirmLanded() async {
        await saving?.value
        let strokes = untapped
        if await review.setOutcomes(.in, for: strokes) { lastStep = .landed(strokes) }
    }

    /// Or looks at some of them once more, with a tap for each. The others still wait to be asked about.
    func judge(_ strokes: [StrokeItem]) {
        ids = strokes.map(\.id)
        index = 0
        tapOnlyMisses(false)
    }

    /// Takes back what was written last, and shows that stroke again.
    func undo() async {
        guard let step = lastStep else { return }
        lastStep = nil
        await saving?.value
        switch step {
        case .one(let item, _):
            await review.setOutcome(item.outcome, for: item)
            if let place = ids?.firstIndex(of: item.id) { index = place }
            taps.cameBack()
        case .landed(let items):
            await review.setOutcomes(nil, for: items)
            // Asked about once more, also when another walk has begun since.
            taps.pass(items.map(\.id))
            stop()
        }
    }

    /// Shows the tapped button for a moment, then records. Returns what VoiceOver says about it.
    func choose(_ outcome: ShotOutcome) async -> String? {
        guard chosen == nil, let target else { return nil }
        let shown = item?.id
        chosen = outcome
        try? await Task.sleep(for: Self.pause)
        chosen = nil
        // Whatever came on screen in the meantime, the tap stays with its stroke.
        record(outcome, for: target, goesOn: target.id == shown && item?.id == shown)
        return "Đã chấm \(outcome.title). " + (left > 0 ? "Còn \(left) cú." : "Đã đi hết.")
    }

    /// The next stroke comes at once; saving goes on meanwhile.
    func record(_ outcome: ShotOutcome) {
        if let target { record(outcome, for: target, goesOn: !isLate) }
    }

    private func record(_ outcome: ShotOutcome, for stroke: StrokeItem, goesOn: Bool) {
        lastStep = .one(stroke, outcome)
        taps.answered(stroke.id)
        if goesOn { next() }
        let earlier = saving
        saving = Task {
            await earlier?.value
            await review.setOutcome(outcome, for: stroke)
        }
    }

    /// `nil`: not a stroke at all. `item`: the stroke that was asked about.
    func change(to kind: StrokeKind?, for item: StrokeItem) async {
        let isSaved = if let kind { await review.setKind(kind, for: [item]) } else { await review.reject(item) }
        guard isSaved else { return }
        if kind == nil, item.isAdded, let place = ids?.firstIndex(of: item.id) {
            // Nothing is left of a stroke added by hand, so there is nothing to come back to.
            ids?.remove(at: place)
            if place < index { index -= 1 }
        } else if (purpose == .ground && kind.map { !OutcomeQueue.ground.contains($0) } == true) || kind == nil, self.item?.id == item.id {
            // A volley renamed here still belongs to the marked strokes; a walk for the advice has no more use for a serve.
            next()
        }
    }
}
