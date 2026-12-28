import SwiftUI
import TennisCore
@testable import TennisTracking

extension Gallery {
    static let answers: [GalleryPage] = answerPages + questionPages + trialPages

    private static let answerPages: [GalleryPage] = [
        GalleryPage("answers-waiting") { _ in answers(.waiting) },
        GalleryPage("answers-first-day") { _ in answers(.nothing) },
        GalleryPage("answers-found") { _ in answers(.moreMisses) },
        GalleryPage("answers-found-less") { _ in answers(.fewerMisses) },
        GalleryPage("answers-same") { _ in answers(.same) },
        GalleryPage("answers-unsure") { _ in answers(.unsure) },
        GalleryPage("answers-scrolled") { _ in answers(.moreMisses, isScrolled: true) },
        GalleryPage("answers-questions") { _ in questions(Samples.known) },
        GalleryPage("answers-questions-waiting") { _ in questions(Samples.waiting) },
        GalleryPage("answers-real", seconds: 6) { data in AnswersView(app: data.app) },
        GalleryPage("answers-missed-sessions") { _ in
            NavigationStack { MissedSessionsView(group: .init(movement: .running, sessions: (0..<4).map { SessionStrokes(id: "\($0)", date: Samples.day, count: 14 - $0) })) }
        },
        GalleryPage("answers-weeks") { _ in
            ScrollView {
                VStack(spacing: Space.l) { WeeklyLoadCard(load: Samples.load([310, 0, 96, 140])); WeeklyLoadCard(load: Samples.jump); WeeklyLoadCard(load: Samples.load([])) }
                    .padding(Space.l)
            }
            .screenBackground()
        },
    ]

    private static let questionPages: [GalleryPage] = Samples.known.enumerated().map { index, question in
        GalleryPage("question-\(index + 1)") { _ in NavigationStack { QuestionPage(question: question) } }
    }

    private static let trialPages: [GalleryPage] = [
        GalleryPage("practice-none") { _ in NoTrialPage().mainBar() },
        GalleryPage("practice-untouched") { _ in trial(played: 0, TrialProgress(planned: 26)) },
        GalleryPage("practice-running") { _ in
            trial(played: 16, TrialProgress(ready: 14, planned: 26), toRecord: [SessionStrokes(id: "s", date: Samples.day, count: 8)], others: [Samples.trial(played: 26, name: "Giao bóng xoáy")])
        },
        GalleryPage("practice-to-record") { _ in trial(played: 26, TrialProgress(ready: 23, planned: 26), toRecord: [SessionStrokes(id: "s", date: Samples.day, count: 21)]) },
        GalleryPage("practice-empty-block") { _ in trial(played: 26, TrialProgress(ready: 24, planned: 26, void: [3, 9])) },
        GalleryPage("practice-analysing") { _ in trial(played: 26, TrialProgress(ready: 20, planned: 26)) },
        GalleryPage("practice-works") { _ in trial(played: 26, Samples.finished(new: [8, 7, 9, 8, 6, 8, 9, 7, 8, 9, 7, 8, 7], old: [6, 5, 7, 6, 8, 4, 6, 7, 5, 6, 7, 5, 7])) },
        GalleryPage("practice-worse") { _ in
            trial(played: 26, Samples.finished(new: [6, 5, 7, 6, 8, 4, 6, 7, 5, 6, 7, 5, 7], old: [8, 7, 9, 8, 6, 8, 9, 7, 8, 9, 7, 8, 7], unverified: 2))
        },
        GalleryPage("practice-unclear") { _ in trial(played: 26, Samples.finished(new: [7, 5, 6, 8, 7, 6, 7, 5, 8, 7, 6, 7, 6], old: [6, 7, 5, 7, 6, 8, 6, 5, 7, 6, 7, 6, 6], total: 9)) },
        GalleryPage("practice-real", seconds: 4) { data in PracticeView(app: data.app) },
        GalleryPage("trial-earlier") { _ in
            NavigationStack {
                page(Samples.trial(played: 5), TrialProgress(ready: 5, planned: 26), isMainPage: false) { EmptyView() }
                    .nightNavigation("Đến sớm, bước nhỏ").toolbar { TrialMenu {} }
            }
        },
        GalleryPage("trial-new") { _ in NavigationStack { TrialEditor() } },
        GalleryPage("trial-new-filled") { _ in NavigationStack { TrialEditor(PracticeSuggestion(Samples.miss(.moreMisses))!.trial) } },
    ]

    private static func answers(_ state: Samples.State, isScrolled: Bool = false) -> some View {
        NavigationStack {
            ScrolledPage(isScrolled: isScrolled) { AnswersPage(results: Samples.results(state)) { _ in } }
                .mainBar()
                .toolbar(.hidden, for: .navigationBar)
        }
    }

    private static func questions(_ questions: [PlayerQuestion]) -> some View {
        NavigationStack {
            ScrollView { VStack(spacing: 0) { ForEach(questions) { QuestionRow(question: $0) } }.padding(Space.page) }
                .screenBackground()
                .bandNavigation("Các câu khác")
        }
    }

    private static func trial(played: Int, _ progress: TrialProgress, toRecord: [SessionStrokes] = [], others: [Trial] = []) -> some View {
        let trial = Samples.trial(played: played)
        return NavigationStack {
            page(trial, progress, toRecord: toRecord, isMainPage: true) {
                OtherTrialsPart(trials: others, answers: [:], offersNew: progress.result == nil)
            }
            .mainBar(filmsItself: trial.nextIndex != nil)
            .toolbar(.hidden, for: .navigationBar)
        }
    }

    private static func page<More: View>(_ trial: Trial, _ progress: TrialProgress, toRecord: [SessionStrokes] = [], isMainPage: Bool, @ViewBuilder more: () -> More) -> some View {
        TrialPage(trial: trial, stage: TrialStage(trial, progress), toRecord: toRecord, isMainPage: isMainPage, act: { _ in }, more: more)
    }
}

/// A page as it looks after some scrolling.
private struct ScrolledPage<Content: View>: View {
    let isScrolled: Bool
    @ViewBuilder let content: Content

    var body: some View { content.defaultScrollAnchor(isScrolled ? .bottom : nil) }
}

/// Made-up numbers, only to see the screens.
private enum Samples {
    enum State { case waiting, nothing, moreMisses, fewerMisses, same, unsure }

    static let day = Date(timeIntervalSince1970: 1_768_200_000)

    static func miss(_ state: State) -> MissReport {
        func report(_ verdict: MissVerdict, unsure: Int = 9, running: Double? = nil, standing: Double? = nil) -> MissReport {
            MissReport(verdict: verdict, n: 486, runningCount: 190, standingCount: 296, sessions: 8, droppedSessions: 1, unsureCount: unsure, recordedCount: 690,
                       runningRate: running, standingRate: standing, available: 690, nextLook: 960, withoutPosition: 40)
        }
        func few(_ running: Int, _ standing: Int, sessions: Int, withoutPosition: Int = 0) -> MissReport {
            let count = running + standing
            return MissReport(verdict: .notEnough, n: count, runningCount: running, standingCount: standing, sessions: sessions, droppedSessions: 0, unsureCount: 1,
                              recordedCount: count + withoutPosition, available: count, nextLook: 240, withoutPosition: withoutPosition)
        }
        switch state {
        case .waiting: return few(22, 49, sessions: 3, withoutPosition: 90)
        case .nothing: return few(0, 0, sessions: 0)
        case .moreMisses: return report(.moreMisses, running: 0.37, standing: 0.2)
        case .fewerMisses: return report(.fewerMisses, running: 0.09, standing: 0.31)
        case .same: return report(.noDifferenceSeen)
        case .unsure: return report(.tooManyUnsure, unsure: 104)
        }
    }

    static func results(_ state: State) -> AnswersModel.Results {
        let report = miss(state)
        let answer = MissAnswer(report, time: state == .waiting ? .sessions(7) : nil)
        let suggestion = PracticeSuggestion(report)
        let isEarly = state == .waiting || state == .nothing
        return AnswersModel.Results(miss: answer, missed: missed(isEarly ? (state == .nothing ? 0 : 17) : 381), suggestion: suggestion,
                                    toRecord: state == .nothing ? nil : SessionStrokes(id: "s", date: day, count: 21, total: 117),
                                    questions: (isEarly ? waiting : known) + (suggestion == nil ? [.noSuggestion(answer.state)] : []))
    }

    private static func missed(_ count: Int) -> MissedForehands {
        let sessions = (0..<11).map { session in
            sample(session, rows: (0..<count).filter { $0 % 11 == session }.map { index in
                ShotRow(eventID: "\(index)", sessionID: "\(session)", kind: .forehand, swingDPS: 1400, runMPS: index % 2 == 0 ? 3 : 0, depthM: 1, minute: 0,
                        outcome: index % 50 < 31 ? .out : .net)
            })
        }
        return MissedForehands(sessions)
    }

    private static func sample(_ index: Int, rows: [ShotRow] = [], places: [Point2] = []) -> SessionRows {
        SessionRows(info: SessionInfo(sessionID: "\(index)", playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-\(10 + index)T08:00:00Z"),
                    rows: rows, places: places)
    }

    private static let look = EarlyLook(tally: [.in: 681, .net: 145, .out: 236, .unsure: 21],
                                        places: .init(landed: .init(strokes: 681, depth: 0.8, half: 0.3...1.4), missed: .init(strokes: 381, depth: 1.4, half: 0.7...2.1)))

    private static let session = sample(2, rows: (0..<118).map { index in
        let wave = sin(Double(index) * 1.7) * cos(Double(index) * 0.31)
        return ShotRow(eventID: "\(index)", sessionID: "2", kind: .forehand, swingDPS: 1540 + 260 * wave, runMPS: nil, depthM: nil, minute: 0, outcome: nil)
    }, places: (0..<900).map { index in
        let (across, back) = (sin(Double(index) * 2.3) + sin(Double(index) * 0.7), sin(Double(index) * 1.1) + cos(Double(index) * 0.43))
        return Point2(x: -0.6 + back * 1.3, y: 5.5 + across * 2.2)
    })

    private static let usual = SessionComparison(metric: .inRate, date: day, current: .init(sessionID: "s", date: day, value: 0.68, count: 118),
                                                 earlier: [0.66, 0.71, 0.64, 0.7, 0.68, 0.62, 0.72, 0.67, 0.74, 0.69].map { .init(sessionID: "\($0)", date: day, value: $0, count: 90) },
                                                 verdict: .usual, usual: 0.53...0.8)

    /// Every question with an answer.
    static let known: [PlayerQuestion] = [
        .placesOfMisses(look),
        .usualPlace([session]),
        .tiredness(FatigueReport(verdict: .noDifferenceSeen, drill: "Thuận tay chéo sân", n: 486, sessions: 8, available: 690, nextLook: 960)),
        .lastSession(day: "12/1", [usual]),
        .swingSpeed([session]),
        .method(MissAnswer(miss(.moreMisses))),
    ]

    /// The same questions while they wait.
    static let waiting: [PlayerQuestion] = [
        .placesOfMisses(EarlyLook(tally: [.in: 8, .net: 4, .out: 2, .unsure: 1])),
        .usualPlace([]),
        .tiredness(FatigueReport(verdict: .notEnough, drill: "Thuận tay chéo sân", n: 71, sessions: 1, available: 71, nextLook: 240)),
        .lastSession([]),
        .swingSpeed([]),
        .method(MissAnswer(miss(.waiting))),
    ]

    static func load(_ counts: [Int]) -> WeeklyLoad {
        let sessions = counts.enumerated().map { (date: day.addingTimeInterval(-Double($0.offset) * 7 * 86_400 - 86_400), strokes: $0.element) }
        return WeeklyLoad(sessions, now: day)
    }

    /// Two sessions this week after three quiet weeks: enough for the warning.
    static let jump = WeeklyLoad([(1, 300), (3, 300), (9, 200), (15, 200), (25, 200), (40, 200)].map { (date: day.addingTimeInterval(-$0.0 * 86_400), strokes: $0.1) },
                                 now: day)

    static func trial(played: Int, name: String = "Đến sớm, bước nhỏ") -> Trial {
        var trial = Trial.draw(name: name, oldWay: "Đánh như thường lệ", newWay: "Đến sớm, bước nhỏ chỉnh chỗ đứng, giữ thăng bằng khi đánh", blocksPerArm: 13, strokesPerBlock: 10,
                               change: .technique, seed: 7, now: day)
        for index in 0..<played { trial.record(index: index, sessionID: "s") }
        return trial
    }

    /// Balls in of every block.
    static func finished(new: [Int], old: [Int], total: Int = 10, unverified: Int = 0) -> TrialProgress {
        let blocks = new.map { TrialBlock(arm: "new", in: $0, total: total) } + old.map { TrialBlock(arm: "old", in: $0, total: total) }
        let (report, chance) = TrialAnalysis.compare(blocks, seed: 7)
        return TrialProgress(ready: 26, planned: 26, unverifiedSessions: unverified, result: .init(report: report, blocks: blocks, chance: chance))
    }
}
