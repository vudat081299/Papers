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

    /// Forehands and backhands in one rally after another, half of them on the run. `missed`: out of a hundred, on the run and standing.
    private func chasing(_ days: Int, missed: (running: Int, standing: Int), minutes: Double = 20, drill: String? = nil) -> [SessionRows] {
        (1...days).map { day in
            session(day, (0..<80).map { index in
                let runs = (index / 2 + day) % 2 == 0
                var row = row(index, (index * 37 + day * 53) % 100 < (runs ? missed.running : missed.standing) ? .out : .in, depth: Double((index * 13 + day) % 17) / 10,
                              kind: index % 2 == 0 ? .forehand : .backhand)
                row.runMPS = runs ? 2.5 : 0.5
                row.minute = minutes * Double(index) / 80
                return row
            }, drill: drill)
        }
    }

    private func running(_ sessions: [SessionRows]) -> PlayerQuestion {
        .running(SeasonQuestions(sessions.map { $0.season() }, ways: [:]).chase(), sessions, MissedForehands(sessions))
    }

    private func tiredness(_ sessions: [SessionRows]) -> PlayerQuestion { .tiredness(SeasonQuestions(sessions.map { $0.season() }, ways: [:]).tired()) }

    private func detail(_ question: PlayerQuestion) -> String { question.page.explanation.joined(separator: " ") }

    // MARK: When the player misses

    func testThePartsOfADifferenceAreNoCauses() {
        let all = [(0.064, 0.031), (0.004, 0.031), (0.064, nil), (nil, 0.031), (nil, nil)].map { PlayerQuestion.parts(style: $0.0, same: $0.1) }
        XCTAssertEqual(all[0], "Trong đó khoảng 6 điểm đi cùng việc đổi sang kiểu khác, khoảng 3 điểm vẫn có khi giữ nguyên kiểu.")
        XCTAssertTrue(all[1].contains("dưới 1 điểm") && !all[1].contains("khoảng dưới"))
        for text in all { XCTAssertFalse(text.contains(" do "), text) }
        XCTAssertEqual(ChangeWords.about(-0.064), "khoảng 6")
        XCTAssertEqual([1e30, -.infinity, .nan].map(ChangeWords.about), ["khoảng 1000000", "khoảng 1000000", "khoảng 0"], "no number may end the app")
    }

    func testEachPartOfADifferenceHasItsOwnDirection() {
        XCTAssertEqual(PlayerQuestion.parts(style: -0.17, same: 0.39), "Đánh kiểu khác khi chạy đi cùng việc hỏng ít hơn khoảng 17 điểm; giữ nguyên kiểu thì lúc chạy hỏng nhiều hơn khoảng 39 điểm.")
        XCTAssertEqual(PlayerQuestion.parts(style: -0.17, same: nil), "Đánh kiểu khác khi chạy đi cùng việc hỏng ít hơn khoảng 17 điểm.")
        XCTAssertEqual(PlayerQuestion.parts(style: nil, same: -0.004), "Giữ nguyên kiểu thì lúc chạy hỏng ít hơn dưới 1 điểm.")
    }

    /// One session knows nearly everything: the others hardly count, so how much sessions differ is not known.
    func testARangeThatSaysNothingIsNotToldAndDoesNotEndTheApp() {
        func one(_ index: Int, _ day: Int) -> ShotRow {
            var row = row(index, (index * 37 + day * 53) % 100 < 25 ? .net : .in, depth: Double((index * 13 + day) % 17) / 10)
            let runs = day == 1 ? index % 2 == 0 : day < 4 && index % 30 == 7
            row.runMPS = runs ? 2.5 : 0.5
            row.minute = Double(index) * (day == 1 ? 3 : 0.3)
            return row
        }
        let uneven = (1...16).map { day in session(day, (0..<80).map { one($0, day) }, drill: "Rally") }
        for question in [running(uneven), tiredness(uneven)] { XCTAssertTrue(detail(question).contains("(chưa đủ đều giữa các buổi để nêu khoảng)"), detail(question)) }
    }

    /// Swings are compared as logarithms, and told as shares.
    func testASofterSwingIsToldAsAShare() throws {
        func stroke(_ index: Int, _ day: Int) -> SeasonStroke {
            let t = Double(index) * 30, noise = Double((index * 37 + day * 53) % 11 - 5) / 100
            let fall = -0.5 * t / 600
            return SeasonStroke(AdviceStroke(id: "", t: t, kind: .forehand, outcome: nil), group: .letter("A"), turnDPS: 900 * exp(fall + noise))
        }
        let softer = (1...8).map { day -> SeasonSession in
            SeasonSession(startedAt: Date(timeIntervalSince1970: Double(day) * 86_400), drill: "Rally", strokes: (0..<80).map { stroke($0, day) })
        }
        let report = SeasonQuestions(softer, ways: [HandKind(hand: .right, kind: .forehand): KindWays(state: .split, usual: "A")]).tired()
        XCTAssertEqual(report.sign, .turn)
        XCTAssertEqual(try XCTUnwrap(report.change.d), -0.5, accuracy: 0.01)
        XCTAssertTrue(detail(.tiredness(report)).contains("vung nhẹ đi khoảng 39% (có thể từ 39 tới 39)."), detail(.tiredness(report)))
    }

    func testAnAnswerAlwaysSaysThatALinkIsNoCause() {
        let found = running(chasing(12, missed: (50, 15)))
        XCTAssertEqual(found.answer, "Nhiều hơn khi đang chạy")
        XCTAssertEqual(found.scope, "960 cú, 12 buổi. Đi cùng nhau, chưa chắc cái nào gây ra.")
        guard case .misses(let rates) = found.page.figures.first?.picture else { return XCTFail("\(found.page.figures)") }
        XCTAssertEqual(rates.map(\.strokes), [480, 480])
        XCTAssertGreaterThan(rates[0].share ?? 0, rates[1].share ?? 1)
        XCTAssertNotNil(rates[0].route)
        XCTAssertTrue(detail(found).contains("hỏng nhiều hơn khoảng") && detail(found).contains("960 cú trong 12 buổi"))
        XCTAssertTrue(detail(found).contains("chưa chia được phần nào đi cùng việc đổi kiểu"), "nothing told the ways of hitting apart")
        XCTAssertEqual(running(chasing(12, missed: (15, 50))).answer, "Ít hơn khi đang chạy")
    }

    func testAHintIsNotSaidLikeAConclusion() {
        let hint = running(chasing(5, missed: (50, 15)))
        XCTAssertEqual(hint.answer, "Có dấu hiệu nhiều hơn khi đang chạy", "five sessions are not enough to be sure")
        XCTAssertTrue(hint.scope.contains("Mới là dấu hiệu."))
    }

    func testNothingSeenAndTooFewStrokesLookDifferent() {
        let same = running(chasing(12, missed: (25, 25)))
        XCTAssertEqual(same.answer, "Chưa thấy khác biệt")
        XCTAssertFalse(same.isWaiting)
        XCTAssertTrue(detail(same).contains("chưa đủ chắc"))
        let few = running(chasing(8, missed: (25, 25)))
        XCTAssertEqual(few.answer, "Chưa đủ cú để biết")
        XCTAssertTrue(few.scope.hasSuffix("Cần thêm chừng 320 cú rõ kết quả."))
        XCTAssertEqual(few.progress?.text, "640/960")
        XCTAssertTrue(few.isWaiting)
    }

    func testTheHeadlineNamesWhatIsReallyMissing() {
        func still(_ sessions: [SessionRows], every count: Int) -> [SessionRows] {
            sessions.map { session in
                var session = session
                for index in session.rows.indices where index % count != 0 { session.rows[index].runMPS = 0 }
                return session
            }
        }
        let few = running(still(chasing(4, missed: (30, 30)), every: 20))
        XCTAssertEqual(few.answer, "Cần thêm cú lúc chạy")
        XCTAssertEqual(few.progress?.text, "4/30", "the fourth session waits for the next look")
        XCTAssertEqual(running(chasing(2, missed: (30, 30))).answer, "Cần thêm 1 buổi")
        let unscored = chasing(4, missed: (30, 30)).map { session in
            var session = session
            for index in session.rows.indices { session.rows[index].outcome = nil }
            return session
        }
        XCTAssertEqual(running(unscored).answer, "Chưa có cú nào đã chấm đủ")
        let partly = chasing(4, missed: (30, 30)).map { session in
            var session = session
            for index in session.rows.indices where session.rows[index].outcome == .in { session.rows[index].outcome = nil }
            return session
        }
        XCTAssertEqual(running(partly).answer, "Nhiều buổi chấm chưa đủ")
        XCTAssertEqual(running([]).answer, "Chưa biết lúc nào bạn chạy")
    }

    func testAPlayerWhoIsNotSeenIsTold() {
        func seen(_ share: Int) -> PlayerQuestion {
            running(chasing(12, missed: (50, 15)).map { session in
                var session = session
                for index in session.rows.indices where index % 10 >= share { session.rows[index].runMPS = nil }
                return session
            })
        }
        XCTAssertNil(seen(5).warning)
        let blind = seen(4)
        XCTAssertNotNil(blind.warning, "the list says it too")
        XCTAssertTrue(blind.scope.contains("576 trên 960 cú"))
    }

    func testAnUncheckedClockIsNamed() {
        var sessions = chasing(12, missed: (50, 15))
        for index in [1, 2] { sessions[index].isUnverified = true }
        XCTAssertTrue(detail(running(sessions)).contains("2 buổi chưa kiểm được giờ"))
    }

    func testTheTimeToAnAnswerNeedsPastSessions() {
        func time(_ sessions: [SessionRows], _ missing: Int) -> TimeToAnswer? { TimeToAnswer(sessions, missing: missing) { $0.kind == .forehand } }
        let one = session(1, usable(running: 10, standing: 14))
        XCTAssertNil(time([], 240))
        XCTAssertNil(time([one], 240), "one session is no pace")
        let two = [one, session(2, usable(running: 10, standing: 14))]
        XCTAssertEqual(time(two, 192), .sessions(8), "192 strokes at 24 in a session")
        // A session that gave nothing slows the pace down.
        XCTAssertEqual(time(two + [session(3, [row(0, .in, kind: .backhand)])], 192), .sessions(12))
        let filmed = (1...4).map { session($0, usable(running: 20, standing: 50, outcome: false)) }
        XCTAssertEqual(time(filmed, 240), .recordingIsEnough)
        XCTAssertEqual(time(filmed.map { SessionRows(info: $0.info, rows: $0.rows, filmed: []) }, 240), nil, "nobody can score what is not filmed")
        XCTAssertNil(time(two, 0), "nothing is left to wait for")
    }

    func testMilestonesGoOnEvery960() {
        let few = Milestones(available: 120, next: 240)
        XCTAssertEqual(few.marks, [240, 480, 960, 1920])
        XCTAssertEqual(few.position(120), 0.125)
        XCTAssertEqual(few.position(720), 0.625)
        XCTAssertFalse(few.isPassed(240))
        XCTAssertEqual(few.remark, "Tính lần đầu khi có 240 cú, đang có 120.")
        let some = Milestones(available: 371, next: 480)
        XCTAssertEqual(some.marks.filter(some.isPassed), [240])
        XCTAssertEqual(Milestones(available: 2000, next: 2880).marks, [480, 960, 1920, 2880])
        XCTAssertEqual(some.position(9999), 1)
        XCTAssertEqual(Milestones(available: 300, next: 240).remark, "Đủ cú cho lần tính đầu, còn thiếu buổi.")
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
        func late(_ share: Double) -> [SessionRows] {
            chasing(8, missed: (20, 20), minutes: 45, drill: "chéo sân").map { session in
                var session = session
                let day = Int(session.info.sessionID.dropFirst()) ?? 0
                for index in session.rows.indices {
                    session.rows[index].outcome = Double((index * 37 + day * 53) % 100) < 10 + share * Double(index) ? .net : .in
                }
                return session
            }
        }
        let tired = tiredness(late(0.7)), same = tiredness(late(0))
        XCTAssertEqual(tired.answer, "Càng về cuối càng hỏng")
        XCTAssertTrue(detail(tired).contains("Cứ thêm 10 phút thì phần cú hỏng tăng khoảng"))
        XCTAssertEqual(same.answer, "Chưa thấy đuối về cuối buổi")
        XCTAssertTrue(detail(same).contains("(có thể từ ") && detail(same).contains("chưa đủ chắc để nói là có khác"), "how large it may still be")
        for question in [tired, same] {
            XCTAssertTrue(question.scope.contains("6 buổi bài “chéo sân”. Chỉ đúng khi cả buổi tập một bài"), "the last look was at 480 strokes")
            XCTAssertFalse(question.isWaiting)
        }
        XCTAssertTrue(tiredness(Array(late(0).prefix(1))).scope.contains("“chéo sân” có 1"))
        XCTAssertTrue(tiredness(chasing(8, missed: (20, 20), minutes: 45)).scope.contains("Đặt tên bài tập"))
        let short = tiredness(chasing(8, missed: (20, 20), minutes: 15, drill: "chéo sân"))
        XCTAssertTrue(short.isWaiting && short.scope.contains("20 phút"))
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

    func testPlacesOfAKindThatIsMostlyHalfScoredAreNotCounted() {
        func played(_ day: Int, isWhole: Bool) -> SessionRows {
            session(day, (0..<80).map { index in
                let isBackhand = index % 2 == 1
                return row(index, index % 10 < 2 ? .out : isWhole || !isBackhand ? .in : nil, depth: 0.5, kind: isBackhand ? .backhand : .forehand)
            })
        }
        let half = (1...5).map { played($0, isWhole: $0 < 3) }, question = PlayerQuestion.placesOfMisses(half)
        XCTAssertEqual(question.page.figures.map(\.title), ["Thuận tay"])
        XCTAssertTrue(detail(question).hasPrefix("Trái tay: nhiều buổi mới chấm một phần"))
        let backhands = half.map { session in
            var session = session
            session.rows.removeAll { $0.kind == .forehand }
            return session
        }
        XCTAssertEqual(PlayerQuestion.placesOfMisses(backhands).answer, "Nhiều buổi chấm chưa đủ")
        XCTAssertEqual(PlayerQuestion.placesOfMisses([session(1, (0..<80).map { row($0, .in, depth: nil) })]).answer, "Chưa biết bạn đứng đâu")
    }

    func testStrokesOutsideTheFilmNeedNoResultAnywhere() {
        let rows = (0..<60).map { index in
            var row = row(index, index < 40 ? .in : nil)
            row.filmed = index < 40
            return row
        }
        XCTAssertEqual(SessionRows.rates(of: rows).map(\.share), [1], "without the film these would be 20 open strokes")
        XCTAssertEqual(session(1, rows).rates, SessionRows.rates(of: rows))
    }

    func testPlacesOfMissesUseTheSessionsOfTheAdvice() {
        func played(_ day: Int, hand: Hand = .right) -> SessionRows {
            var session = session(day, (0..<80).map { row($0, $0 % 4 == 0 ? .out : .in, depth: 0.5) })
            session.info.racketHand = hand
            return session
        }
        XCTAssertEqual(PlayerQuestion.placesOfMisses((1...5).map { played($0) }).scope, "240 cú, chỉ đếm, chưa so", "the next look is at 480")
        let both = PlayerQuestion.placesOfMisses([played(1), played(2, hand: .left), played(3)])
        XCTAssertEqual(both.page.figures.map(\.title), ["Thuận tay (vợt tay phải)", "Thuận tay (vợt tay trái)"])
        guard case .misses(let right) = both.page.figures[0].picture else { return XCTFail() }
        XCTAssertEqual(right.map(\.strokes), [160])
    }

    func testTheAdviceNamesTheHandOfAPlayerWhoUsesBoth() {
        let left = season(16).enumerated().map { index, session in
            var session = session
            if index % 2 == 1 { session.info.racketHand = .left }
            return session
        }
        let title = LostAnswer(SeasonAdvice(left, ways: [:]).lost).headline
        XCTAssertTrue(title.hasPrefix("Trái tay (vợt tay "), title)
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
