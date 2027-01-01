import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// What the pages of the answers and the trials say, from plain values.
final class AnswersTests: XCTestCase {
    private func report(_ verdict: MissVerdict, running: Int = 91, standing: Int = 152, available: Int = 371, nextLook: Int? = 480, unfinished: Int = 0,
                        withoutPosition: Int = 0, rates: (Double, Double)? = nil) -> MissReport {
        MissReport(verdict: verdict, n: running + standing, runningCount: running, standingCount: standing, sessions: 7, droppedSessions: 0, unsureCount: 0,
                   recordedCount: 400, runningRate: rates?.0, standingRate: rates?.1, available: available, nextLook: nextLook,
                   withoutPosition: withoutPosition, unfinished: unfinished)
    }

    private func row(_ id: Int, _ outcome: ShotOutcome?, depth: Double? = 1, kind: StrokeKind = .forehand) -> ShotRow {
        ShotRow(eventID: "\(id)", sessionID: "s", kind: kind, swingDPS: 1000, runMPS: 0, depthM: depth, minute: 0, outcome: outcome)
    }

    private func session(_ day: Int, _ rows: [ShotRow], places: [Point2] = [], drill: String? = nil, wrist: Hand = .right, filmed: Set<String>? = nil) -> SessionRows {
        SessionRows(info: SessionInfo(sessionID: "s\(day)", playerID: "p", racketHand: .right, watchWrist: wrist,
                                      startedAt: "2026-01-\(day < 10 ? "0" : "")\(day)T08:00:00Z", drill: drill), rows: rows, places: places, filmed: filmed)
    }

    /// Usable forehands: `running` of them while running. Every fourth one is missed.
    private func usable(running: Int, standing: Int, outcome: Bool = true) -> [ShotRow] {
        (0..<running + standing).map { index in
            var row = row(index, outcome ? (index % 4 == 0 ? .out : .in) : nil)
            row.runMPS = index < running ? 3 : 0
            return row
        }
    }

    // MARK: When the player misses

    func testAnAnswerAlwaysSaysThatALinkIsNoCause() {
        let answer = MissAnswer(report(.moreMisses, rates: (0.37, 0.2)))
        XCTAssertEqual(answer.state, .found(running: .init(strokes: 91, missed: 0.37), standing: .init(strokes: 152, missed: 0.2)))
        XCTAssertEqual(answer.scope, "243 cú, 7 buổi. Đi cùng nhau, chưa chắc cái nào gây ra.")
        XCTAssertNotEqual(answer.headline, MissAnswer(report(.fewerMisses, rates: (0.2, 0.37))).headline)
    }

    func testNothingSeenAndTooFewStrokesLookDifferent() {
        let same = MissAnswer(report(.noDifferenceSeen))
        XCTAssertEqual(same.state, .noDifference(running: 91, standing: 152))
        let few = MissAnswer(report(.notEnough, running: 12, standing: 59, available: 71, nextLook: 240, unfinished: 9))
        XCTAssertEqual(few.headline, "Cần thêm 169 cú")
        guard case .waiting(let waiting) = few.state else { return XCTFail() }
        XCTAssertEqual(waiting.strokes.text, "71/240")
        XCTAssertEqual(waiting.conditions.map(\.text), ["đủ", "12/30", "đủ"])
    }

    func testTheHeadlineNamesWhatIsReallyMissing() {
        func headline(running: Int, standing: Int, sessions: Int, nextLook: Int?) -> String {
            MissAnswer(MissReport(verdict: .notEnough, n: running + standing, runningCount: running, standingCount: standing, sessions: sessions, droppedSessions: 0,
                                  unsureCount: 0, recordedCount: 400, available: running + standing, nextLook: nextLook)).headline
        }
        XCTAssertEqual(headline(running: 12, standing: 250, sessions: 5, nextLook: nil), "Cần thêm 18 cú lúc chạy")
        XCTAssertEqual(headline(running: 250, standing: 20, sessions: 5, nextLook: nil), "Cần thêm 10 cú lúc đứng")
        XCTAssertEqual(headline(running: 100, standing: 160, sessions: 3, nextLook: nil), "Cần thêm 1 buổi")
        XCTAssertEqual(headline(running: 100, standing: 160, sessions: 5, nextLook: 480), "Cần cả cú vào lẫn cú hỏng")
        XCTAssertEqual(headline(running: 0, standing: 0, sessions: 0, nextLook: 240), "Cần thêm 240 cú")
    }

    func testAPlayerWhoIsNotSeenIsTold() {
        XCTAssertNil(MissAnswer(report(.notEnough, withoutPosition: 200)).warning)
        XCTAssertNotNil(MissAnswer(report(.notEnough, withoutPosition: 201)).warning)
    }

    func testTheTimeToAnAnswerNeedsPastSessions() {
        let one = session(1, usable(running: 10, standing: 14))
        XCTAssertNil(TimeToAnswer([], goal: 240))
        XCTAssertNil(TimeToAnswer([one], goal: 240), "one session is no pace")
        let two = [one, session(2, usable(running: 10, standing: 14))]
        XCTAssertEqual(TimeToAnswer(two, goal: 240), .sessions(8), "192 strokes at 24 in a session")
        // A session in which the player was never seen slows the pace down.
        XCTAssertEqual(TimeToAnswer(two + [session(3, [row(0, .in, depth: nil)])], goal: 240), .sessions(12))
        // Hardly any running: the strokes on the run take longest.
        let still = (1...3).map { session($0, usable(running: 1, standing: 99)) }
        XCTAssertEqual(TimeToAnswer(still, goal: 240), .sessions(27))
        let filmed = (1...4).map { session($0, usable(running: 20, standing: 50, outcome: false)) }
        XCTAssertEqual(TimeToAnswer(filmed, goal: 240), .recordingIsEnough)
        XCTAssertNil(TimeToAnswer((1...4).map { session($0, usable(running: 20, standing: 50)) }, goal: 240), "nothing is left to wait for")
    }

    func testMilestonesDouble() {
        let few = Milestones(available: 120, next: 240)
        XCTAssertEqual(few.marks, [240, 480, 960, 1920])
        XCTAssertEqual(few.position(120), 0.125)
        XCTAssertEqual(few.position(720), 0.625)
        XCTAssertFalse(few.isPassed(240))
        let some = Milestones(available: 371, next: 480)
        XCTAssertEqual(some.marks.filter(some.isPassed), [240])
        XCTAssertEqual(Milestones(available: 2000, next: 3840).marks, [480, 960, 1920, 3840])
        XCTAssertEqual(some.position(9999), 1)
    }

    func testMissesAreCountedBeforeTheyAreAShare() {
        let few = MissedForehands([session(1, [row(0, .out), row(1, .net), row(2, .in), row(3, .out, kind: .backhand)])])
        XCTAssertEqual([few.dots.out, few.dots.net], [1, 1])
        XCTAssertFalse(few.isShare)
        let many = MissedForehands([session(1, (0..<20).map { row($0, .out) }), session(2, (0..<11).map { row($0, .net) }), session(3, [row(0, .in)])])
        XCTAssertEqual([many.dots.out, many.dots.net], [65, 35])
        XCTAssertEqual(many.sessions, 2)
        XCTAssertTrue(many.scope.contains("31 cú, 2 buổi"))
    }

    func testMissedStrokesAreFoundWhereTheyCanBeWatched() {
        let missed = MissedForehands([session(1, usable(running: 4, standing: 4)), session(2, usable(running: 4, standing: 8)),
                                      session(3, usable(running: 4, standing: 4), filmed: [])])
        XCTAssertEqual(missed.all.sessions.map(\.id), ["s2", "s1"], "newest first")
        XCTAssertEqual(missed.running.sessions.map(\.count), [1, 1])
        XCTAssertEqual(missed.standing.sessions.map(\.count), [2, 1])
        XCTAssertEqual(MissedForehands([session(1, usable(running: 4, standing: 4))]).running.route, .strokes(SessionStrokes(id: "s1", date: missed.all.sessions[1].date, count: 1), .running))
        XCTAssertNil(MissedForehands([session(3, usable(running: 4, standing: 4), filmed: [])]).all.route)
    }

    // MARK: The other questions

    func testTirednessCarriesItsCaution() {
        func question(_ verdict: MissVerdict, sessions: Int = 7, nextLook: Int? = 480) -> PlayerQuestion {
            .tiredness(FatigueReport(verdict: verdict, drill: "chéo sân", n: 243, sessions: sessions, available: 120, nextLook: nextLook))
        }
        for verdict in [MissVerdict.moreMisses, .fewerMisses, .noDifferenceSeen] {
            XCTAssertTrue(question(verdict).scope.contains("Chỉ đúng khi cả buổi tập một bài"), "\(verdict)")
            XCTAssertFalse(question(verdict).isWaiting)
        }
        XCTAssertTrue(question(.notEnough, sessions: 1).scope.contains("“chéo sân” có 1"))
        XCTAssertTrue(question(.notEnough, nextLook: 240).scope.contains("đang có 120"))
    }

    func testPlacesOfMissesCountEachKindAlone() {
        XCTAssertTrue(PlayerQuestion.placesOfMisses([]).isWaiting)
        XCTAssertEqual(PlayerQuestion.placesOfMisses([session(1, [row(0, .in), row(1, .net)])]).answer, "Chưa đủ cú")
        let near = (0..<40).map { row($0, $0 % 5 == 0 ? .out : .in, depth: 0.5) }
        let deep = (40..<80).map { row($0, $0 % 2 == 0 ? .out : .in, depth: 2.5) }
        let halfDone = session(2, (0..<30).map { row($0, $0 < 10 ? .net : nil, depth: 0.5) })
        let question = PlayerQuestion.placesOfMisses([session(1, near + deep), halfDone])
        XCTAssertEqual(question.answer, "Hỏng 20% tới 50%, tuỳ chỗ")
        XCTAssertEqual(question.scope, "80 cú, chỉ đếm, chưa so", "a session with only its misses scored is left out")
    }

    func testARunningAnswerKeepsItsWarningInSight() {
        let missed = MissedForehands([])
        XCTAssertTrue(PlayerQuestion.running(MissAnswer(report(.notEnough)), missed).isWaiting)
        let found = PlayerQuestion.running(MissAnswer(report(.moreMisses, rates: (0.37, 0.2))), missed)
        XCTAssertTrue(found.scope.contains("chưa chắc cái nào gây ra"))
        XCTAssertEqual(found.page.figures.first?.picture, .misses([MissRate("Đang chạy", strokes: 91, share: 0.37), MissRate("Đã đứng lại", strokes: 152, share: 0.2)]))
        let blind = PlayerQuestion.running(MissAnswer(report(.moreMisses, withoutPosition: 201, rates: (0.37, 0.2))), missed)
        XCTAssertTrue(blind.scope.contains("201 trên"))
        XCTAssertNotNil(blind.warning, "the list says it too")
        XCTAssertNil(found.warning)
    }

    // MARK: Where the balls are lost

    /// Backhands from one to two metres behind the baseline are missed more often than all others.
    private func season(_ days: Int, weak: Bool = true) -> [SessionRows] {
        (1...days).map { day in
            session(day, (0..<60).map { index in
                let isBackhand = index % 2 == 1, isDeep = index % 4 > 1
                let misses = weak && isBackhand && isDeep ? index % 8 != 3 || index % 3 == 0 : (index * 7 + day) % 10 == 0
                var row = row(index, misses ? .out : .in, depth: isDeep ? 1.5 : 0.5, kind: isBackhand ? .backhand : .forehand)
                row.minute = Double(index)
                return row
            })
        }
    }

    func testTheAnswerNamesAPlaceAndTheSuggestionNoCause() throws {
        let advice = SeasonAdvice(season(8), ways: [:])
        let answer = LostAnswer(advice.lost)
        XCTAssertEqual(answer.headline, "Trái tay, sau vạch 1–2 m")
        XCTAssertTrue(answer.scope.contains("480 cú, 8 buổi") && answer.scope.contains("chưa chắc cái nào gây ra"))
        let suggestion = try XCTUnwrap(PracticeSuggestion(advice.practice))
        XCTAssertEqual(suggestion.title, "Buổi tới thử: đứng gần vạch hơn")
        XCTAssertTrue(suggestion.evidence.contains("trong 120 cú; ở chỗ khác hỏng"))
        XCTAssertTrue(suggestion.evidence.contains("chưa chắc cái nào gây ra"))
        XCTAssertEqual(suggestion.trial.change, .tactic)
        XCTAssertTrue(suggestion.trial.isComplete)
        XCTAssertEqual(advice.review("s8").map(\.reason).first, .lost)
        XCTAssertEqual(advice.review("another"), [])
    }

    func testWithoutAnAnswerThePageSaysWhatIsMissing() {
        func answer(_ sessions: [SessionRows]) -> LostAnswer { LostAnswer(SeasonAdvice(sessions, ways: [:]).lost) }
        // The top of the page and the card "Buổi tới tập gì" name the same number, however early it is.
        for sessions in [[], season(2), season(8, weak: false)] {
            let lost = SeasonAdvice(sessions, ways: [:]).lost
            XCTAssertEqual(LostAnswer(lost).headline, "Chưa đủ cú để biết")
            XCTAssertTrue(AdviceGoal.missing(lost.needed).hasSuffix(LostAnswer(lost).scope.prefix { $0 != "." } + "."))
        }
        XCTAssertEqual(answer([]).scope, "Cần thêm chừng 960 cú rõ kết quả. Chỉ tính loại cú đã chấm từ 80% số cú có hình trong buổi.")
        XCTAssertEqual(answer(season(8, weak: false)).headline, "Chưa đủ cú để biết")
        XCTAssertEqual(answer(season(8, weak: false)).scope, "Cần thêm chừng 480 cú rõ kết quả.")
        XCTAssertEqual(answer(season(16, weak: false)).headline, "Chưa thấy chỗ nào hỏng nhiều hơn hẳn", "960 strokes are enough to say so")
        XCTAssertEqual(answer([session(1, (0..<70).map { row($0, $0 % 5 == 0 ? .out : .in) })]).headline, "Chưa có gì để so")
        XCTAssertNil(PracticeSuggestion(.keep))
        XCTAssertNil(PracticeSuggestion(.record))
    }

    func testTooEarlyIsNotTheSameAsNothingToChange() {
        func said(_ days: Int) -> String {
            let advice = SeasonAdvice(season(days, weak: false), ways: [:])
            return PracticeSuggestion.instead(advice.practice, needed: advice.lost.needed)
        }
        XCTAssertEqual(said(3), "Chưa đủ cú để biết. Cần thêm chừng 780 cú rõ kết quả.")
        XCTAssertEqual(said(8), "Chưa đủ cú để biết. Cần thêm chừng 480 cú rõ kết quả.")
        XCTAssertEqual(said(16), PracticeSuggestion.keep)
    }

    func testTheGoalStopsWhereTheAdviceIsWorkedOut() {
        func goal(_ days: Int) -> [Int]? { AdviceGoal(SeasonAdvice(season(days, weak: false), ways: [:]).lost).map { [$0.done, $0.next] } }
        XCTAssertEqual(goal(1), [60, 240])
        XCTAssertEqual(goal(4), [240, 480])
        XCTAssertEqual(goal(9), [540, 960])
        XCTAssertNil(goal(16))
    }

    func testTheUsualPlaceCountsAllSessions() {
        let behind = (0..<20).map { _ in Point2(x: -0.5, y: 5) }
        let deep = (0..<12).map { _ in Point2(x: -30, y: 5) }
        XCTAssertTrue(PlayerQuestion.usualPlace([session(1, [], places: behind)]).isWaiting)
        let question = PlayerQuestion.usualPlace([session(1, [], places: behind), session(2, [], places: deep), session(3, [])])
        XCTAssertEqual(question.answer, "Sát vạch (0–1 m)")
        XCTAssertEqual(question.scope, "32 cú, 2 buổi")
        XCTAssertEqual(question.page.figures.first?.picture, .ground([CourtCell(x: -1, y: 5): 20, CourtCell(x: -6, y: 5): 12]), "far away is drawn at the edge")
    }

    func testTheSwingComesFromTheNewestSessionThatMeasuredIt() {
        let many = (0..<TennisConfig.swingMinStrokes).map { index in
            var row = row(index, nil)
            row.swingDPS = 1000 + Double(index)
            return row
        }
        let question = PlayerQuestion.swingSpeed([session(1, many), session(2, Array(many.prefix(5))), session(3, many, wrist: .left)])
        XCTAssertFalse(question.isWaiting)
        XCTAssertEqual(question.scope, "một nửa trong 30 cú thuận tay, buổi 1/1")
        XCTAssertTrue(PlayerQuestion.swingSpeed([session(2, Array(many.prefix(5)))]).scope.contains("nhiều nhất có 5"))
        XCTAssertEqual(PlayerQuestion.swingSpeed([session(3, many, wrist: .left)]).answer, "Không đo được")
    }

    func testAnUnusualLastSessionIsNamed() {
        func played(_ day: Int, landed: Int) -> SessionRows { session(day, (0..<40).map { row($0, $0 < landed ? .in : .out) }, drill: "chéo sân") }
        let before = (1...TennisConfig.unusualMinHistory).map { played($0, landed: 28 + $0 % 2) }
        XCTAssertEqual(PlayerQuestion.lastSession(before + [played(20, landed: 28)]).answer, "Chưa thấy khác thường")
        XCTAssertEqual(PlayerQuestion.lastSession(before + [played(20, landed: 4)]).answer, "Thuận tay vào sân ít hơn hay gặp")
        XCTAssertTrue(PlayerQuestion.lastSession(Array(before.prefix(4))).scope.contains("3 trên 10"))
        XCTAssertTrue(PlayerQuestion.lastSession([session(1, [])]).scope.contains("Đặt tên bài tập"))
        XCTAssertTrue(PlayerQuestion.lastSession([]).isWaiting)
    }

    // MARK: Trials

    private func blocks(new: Int, old: Int, total: Int = 10) -> [TrialBlock] {
        (0..<26).map { TrialBlock(arm: $0 % 2 == 0 ? "new" : "old", in: $0 % 2 == 0 ? new : old, total: total) }
    }

    func testTheSharesOfATrialDifferByWhatTheTestSaw() throws {
        let blocks = (0..<26).map { index in TrialBlock(arm: index % 2 == 0 ? "new" : "old", in: index % 2 == 0 ? 8 : 6 - index % 3, total: 10 - index % 2) }
        let shares = try XCTUnwrap(TrialShares(blocks))
        let (report, chance) = TrialAnalysis.compare(blocks, seed: 1)
        XCTAssertEqual(shares.new - shares.old, try XCTUnwrap(report.diff), accuracy: 1e-12)
        let answer = TrialAnswer(.init(report: report, blocks: blocks, chance: chance))
        XCTAssertEqual(answer.arms.map(\.strokes), [130, 117])
        XCTAssertTrue(answer.cautions.contains(TrialAnswer.countsOnlyIn))
        XCTAssertNil(TrialShares(blocks.filter { $0.arm == "new" }))
    }

    func testTheGainIsSaidInBalls() {
        XCTAssertEqual(TrialAnswer.gain(0.17), "gần 2 cú mỗi 10 cú")
        XCTAssertEqual(TrialAnswer.gain(-0.22), "hơn 2 cú mỗi 10 cú")
        XCTAssertEqual(TrialAnswer.gain(0.2), "2 cú mỗi 10 cú")
        XCTAssertEqual(TrialAnswer.gain(0.06), "6 cú mỗi 100 cú")
    }

    func testAnUnclearTrialNamesNoGain() {
        let blocks = blocks(new: 7, old: 7)
        let (report, chance) = TrialAnalysis.compare(blocks, seed: 1)
        let answer = TrialAnswer(.init(report: report, blocks: blocks, chance: chance))
        XCTAssertEqual(answer.verdict, .unclear)
        XCTAssertEqual(answer.answer, "Chưa rõ, chênh lệch có thể do may")
        XCTAssertEqual(answer.chance?.title, "Có thể chỉ do may")
    }

    func testBlocksStandOverTheirBallsIn() {
        let whole = BlockDots(blocks(new: 8, old: 6), strokesPerBlock: 10)
        XCTAssertEqual(whole.new, [8: 13])
        XCTAssertFalse(whole.isByShare)
        XCTAssertGreaterThanOrEqual(whole.numbers.count, 6)
        XCTAssertTrue(whole.numbers.contains(6) && whole.numbers.contains(8))
        let part = BlockDots(blocks(new: 5, old: 0, total: 5), strokesPerBlock: 10)
        XCTAssertEqual([part.new, part.old], [[10: 13], [0: 13]])
        XCTAssertTrue(part.isByShare)
        XCTAssertEqual(part.numbers, 0...10)
        XCTAssertEqual(BlockDots(blocks(new: 5, old: 5, total: 5), strokesPerBlock: 5).numbers, 0...5)
    }

    func testThePageIsAboutTheTrialThatIsNotOver() {
        func trial(_ id: String) -> Trial {
            var trial = Trial.draw(name: id, oldWay: "a", newWay: "b", blocksPerArm: 13, strokesPerBlock: 10, seed: 1)
            trial.id = id
            return trial
        }
        let trials = [trial("newest"), trial("older")]
        XCTAssertEqual(PracticeModel.current(trials, over: ["newest"])?.id, "older")
        XCTAssertEqual(PracticeModel.current(trials, over: ["newest", "older"])?.id, "newest")
        XCTAssertNil(PracticeModel.current([], over: []))
    }

    func testATrialGoesThroughItsStages() {
        var trial = Trial.draw(name: "n", oldWay: "a", newWay: "b", blocksPerArm: 13, strokesPerBlock: 10, seed: 1)
        XCTAssertEqual(TrialStage(trial, nil), .reading)
        let progress = TrialProgress(planned: 26)
        XCTAssertEqual(TrialStage(trial, progress), .playing(next: 0, progress))
        for index in trial.order.indices { trial.record(index: index, sessionID: "s") }
        XCTAssertEqual(trial.blocksLeft, 0)
        XCTAssertEqual(TrialStage(trial, progress), .unfinished(progress))
    }

    func testATrialSaysWhatItCosts() {
        var draft = TrialDraft()
        XCTAssertEqual([draft.blocks, draft.strokes, draft.minutes], [26, 260, 50])
        (draft.blocksPerArm, draft.strokesPerBlock) = (30, 20)
        XCTAssertEqual(draft.minutes, 180)
    }
}
