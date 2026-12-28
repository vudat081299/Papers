import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let answers: [GalleryPage] = [answerPages, trialPages].flatMap { $0 }

    private static let answerPages: [GalleryPage] = [
        GalleryPage("answers-found") { _ in page(.found, trials: [Samples.trial(played: 5)]) },
        GalleryPage("answers-same") { _ in page(.same) },
        GalleryPage("answers-few") { _ in page(.few) },
        GalleryPage("answers-unrecorded") { _ in page(.unrecorded) },
        GalleryPage("answers-none") { _ in page(.none) },
        GalleryPage("answers-real", seconds: 6) { data in AnswersView(app: data.app) },
        GalleryPage("answers-cards-early") { _ in cards { EarlyLookCard(look: Samples.early) } },
        GalleryPage("answers-cards-tired") { _ in
            cards { AnswerCard(answer: Samples.fatigue(.moreMisses)); AnswerCard(answer: Samples.fatigue(.tooManyUnsure)) }
        },
        GalleryPage("answers-cards-practice") { _ in cards { PracticeCard(suggestion: PracticeSuggestion(Samples.miss(.moreMisses))!); OpenQuestionsCard(questions: Samples.open) } },
        GalleryPage("answers-cards-weeks") { _ in
            cards { WeeklyLoadCard(load: Samples.load([310, 0, 96, 140])); WeeklyLoadCard(load: Samples.jump); WeeklyLoadCard(load: Samples.load([])) }
        },
    ]

    private static let trialPages: [GalleryPage] = [
        GalleryPage("trial-new") { _ in NavigationStack { TrialEditor() } },
        GalleryPage("trial-new-filled") { _ in NavigationStack { TrialEditor(PracticeSuggestion(Samples.miss(.moreMisses))!.trial) } },
        GalleryPage("trial-list") { _ in
            cards {
                TrialListCard(trials: [Samples.trial(played: 5), Samples.trial(played: 26)], outcomes: [:])
                TrialListCard(trials: Samples.over.map(\.trial), outcomes: Dictionary(uniqueKeysWithValues: Samples.over.map { ($0.trial.id, $0.answer) }))
                TrialListCard(trials: [], outcomes: [:])
            }
        },
        GalleryPage("trial-untouched") { _ in trial(played: 0, TrialProgress(ready: 0, planned: 26)) },
        GalleryPage("trial-running") { _ in trial(played: 9, TrialProgress(ready: 7, planned: 26), toRecord: [SessionStrokes(id: "s", date: Samples.day, count: 12)]) },
        GalleryPage("trial-empty-block") { _ in trial(played: 26, TrialProgress(ready: 24, planned: 26, void: [3, 9])) },
        GalleryPage("trial-works") { _ in trial(played: 26, Samples.finished(.works, old: 0.61, new: 0.78, p: 0.004)) },
        GalleryPage("trial-worse") { _ in trial(played: 26, Samples.finished(.worse, old: 0.72, new: 0.55, p: 0.02)) },
        GalleryPage("trial-unclear") { _ in trial(played: 26, Samples.finished(.unclear, old: 0.66, new: 0.7, p: 0.41)) },
    ]

    private static func page(_ results: Samples.State, trials: [Trial] = []) -> some View {
        NavigationStack {
            AnswersPage(results: Samples.results(results), trials: trials, onFilm: {}) { _ in }
                .screenBackground()
                .navigationTitle("Trả lời")
        }
    }

    private static func trial(played: Int, _ progress: TrialProgress, toRecord: [SessionStrokes] = []) -> some View {
        NavigationStack {
            TrialPage(trial: Samples.trial(played: played), progress: progress, toRecord: toRecord)
                .screenBackground()
                .navigationBarTitleDisplayMode(.inline)
        }
    }

    private static func cards<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
        let content = content()
        return NavigationStack {
            ScrollView { VStack(spacing: Space.l) { content }.padding(Space.l) }.screenBackground()
        }
    }
}

/// Made-up numbers, only to see the screens.
private enum Samples {
    enum State { case found, same, few, unrecorded, none }

    static let day = Date(timeIntervalSince1970: 1_768_200_000)
    static let next = SessionStrokes(id: "s", date: day, count: 21)
    static let early = EarlyLook(tally: [.in: 41, .net: 17, .out: 12, .unsure: 3],
                                 places: .init(landed: .init(strokes: 38, depth: 0.7, half: 0.2...1.3), missed: .init(strokes: 26, depth: 1.9, half: 1.1...2.6)),
                                 misses: SessionStrokes(id: "s", date: day, count: 9))
    static let firstLook = EarlyLook(tally: [.in: 8, .net: 4, .out: 2, .unsure: 1], misses: SessionStrokes(id: "s", date: day, count: 6))
    static let open = [OpenQuestionsCard.Question(text: "Cuối buổi tôi có hỏng nhiều hơn không?", need: "Cần 4 buổi cùng một bài đã ghi kết quả. Bài “chéo sân” có 1.")]

    static func miss(_ verdict: MissVerdict) -> MissReport {
        switch verdict {
        case .notEnough:
            return MissReport(verdict: verdict, n: 71, runningCount: 12, standingCount: 59, sessions: 2, droppedSessions: 0, unsureCount: 1, recordedCount: 80,
                              available: 71, nextLook: 240)
        case .moreMisses:
            return MissReport(verdict: verdict, n: 243, runningCount: 91, standingCount: 152, sessions: 7, droppedSessions: 1, unsureCount: 9, recordedCount: 420,
                              runningRate: 0.37, standingRate: 0.2, available: 371, nextLook: 480, withoutPosition: 40)
        default:
            return MissReport(verdict: verdict, n: 243, runningCount: 91, standingCount: 152, sessions: 7, droppedSessions: 0, unsureCount: 9, recordedCount: 420,
                              available: 371, nextLook: 480)
        }
    }

    static func fatigue(_ verdict: MissVerdict) -> FatigueAnswer {
        let sessions = verdict == .notEnough ? 1 : 7
        return FatigueAnswer(FatigueReport(verdict: verdict, drill: "chéo sân", n: 243, sessions: sessions, available: 371, nextLook: 480), unverified: 0)
    }

    static func load(_ counts: [Int]) -> WeeklyLoad {
        let sessions = counts.enumerated().map { (date: day.addingTimeInterval(-Double($0.offset) * 7 * 86_400 - 86_400), strokes: $0.element) }
        return WeeklyLoad(sessions, now: day)
    }

    /// Two sessions this week after three quiet weeks: enough for the warning.
    static let jump = WeeklyLoad([(1, 300), (3, 300), (9, 200), (15, 200), (25, 200), (40, 200)].map { (date: day.addingTimeInterval(-$0.0 * 86_400), strokes: $0.1) },
                                 now: day)

    static func results(_ state: State) -> AnswersModel.Results {
        switch state {
        case .found: return results(684, 12, .moreMisses, .noDifferenceSeen, early)
        case .same: return results(655, 12, .noDifferenceSeen, .noDifferenceSeen, early)
        case .few: return results(204, 3, .notEnough, .notEnough, firstLook)
        case .unrecorded: return results(24, 1, .notEnough, .notEnough, nil)
        case .none: return results(0, 0, .notEnough, .notEnough, nil)
        }
    }

    private static func results(_ strokes: Int, _ sessions: Int, _ verdict: MissVerdict, _ tired: MissVerdict, _ early: EarlyLook?) -> AnswersModel.Results {
        var report = miss(verdict)
        if early == nil {
            report = MissReport(verdict: .notEnough, n: 0, runningCount: 0, standingCount: 0, sessions: 0, droppedSessions: 0, unsureCount: 0, recordedCount: 0,
                                available: 0, nextLook: 240)
        }
        return AnswersModel.Results(strokes: strokes, sessions: sessions, miss: MissAnswer(report, unverified: 0), fatigue: fatigue(tired), early: early,
                                    practice: PracticeSuggestion(report), toRecord: next, load: load(strokes == 0 ? [] : [118, 96, 140, 62]))
    }

    static func trial(played: Int) -> Trial {
        var trial = Trial.draw(name: "Đánh sâu khi bị ép", oldWay: "Đánh như thường lệ", newWay: "Đánh bóng cao và sâu hơn", blocksPerArm: 13, strokesPerBlock: 10,
                               change: .technique, seed: 7, now: day)
        trial.id = "trial-\(played)"
        for index in 0..<played { trial.record(index: index, sessionID: "s") }
        return trial
    }

    /// One trial for each way it can end.
    static let over: [(trial: Trial, answer: TrialAnswer)] = [TrialVerdict.works, .worse, .unclear].map { verdict in
        var ended = trial(played: 26)
        ended.id += verdict.rawValue
        return (ended, finished(verdict, old: 0.61, new: 0.7, p: 0.04).answer(for: ended)!)
    }

    static func finished(_ verdict: TrialVerdict, old: Double, new: Double, p: Double) -> TrialProgress {
        let report = TrialReport(verdict: verdict, oldBlocks: 13, newBlocks: 13, oldStrokes: 128, newStrokes: 130, diff: new - old, p: p)
        return TrialProgress(ready: 26, planned: 26, report: report, shares: TrialShares(old: old, new: new))
    }
}
