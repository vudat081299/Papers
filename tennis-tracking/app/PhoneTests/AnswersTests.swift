import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// What the cards of the answers and trial screens say, from plain values.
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

    private func session(_ day: Int, _ rows: [ShotRow], hasClips: Bool = true) -> SessionRows {
        SessionRows(info: SessionInfo(sessionID: "s\(day)", playerID: "p", racketHand: .right, watchWrist: .right, startedAt: "2026-01-0\(day)T08:00:00Z"),
                    rows: rows, hasClips: hasClips)
    }

    func testAnAnswerAlwaysSaysThatALinkIsNoCause() {
        let answer = MissAnswer(report(.moreMisses, rates: (0.37, 0.2)), unverified: 0)
        XCTAssertEqual(answer.state, .found)
        XCTAssertEqual(answer.rates.map(\.spoken), ["Đang chạy: hỏng 37%, 91 cú", "Đã đứng lại: hỏng 20%, 152 cú"])
        XCTAssertEqual(answer.cautions, ["Hai điều này đi cùng nhau, chưa chắc cái nào gây ra."])
        XCTAssertEqual(answer.goals, [AnswerGoal(title: "Lần tính tới", done: 371, goal: 480)])
    }

    func testNothingSeenAndTooFewStrokesLookDifferent() {
        let same = MissAnswer(report(.noDifferenceSeen), unverified: 0)
        let few = MissAnswer(report(.notEnough, running: 12, standing: 59, available: 71, nextLook: 240, unfinished: 9), unverified: 0)
        XCTAssertNotEqual(same.headline, few.headline)
        XCTAssertNotEqual(same.symbol, few.symbol)
        XCTAssertTrue(same.rates.isEmpty)
        XCTAssertTrue(few.rates.isEmpty)
        XCTAssertEqual(few.note, "Cần thêm ít nhất 160 cú thuận tay rõ kết quả.")
        XCTAssertEqual(few.goals.map(\.done), [71, 12], "the group that is large enough is not asked for")
    }

    func testAPlayerWhoIsNotSeenIsTold() {
        XCTAssertTrue(MissAnswer(report(.notEnough, withoutPosition: 200), unverified: 0).cautions.isEmpty)
        XCTAssertEqual(MissAnswer(report(.notEnough, withoutPosition: 201), unverified: 0).cautions.count, 1)
    }

    func testTirednessCarriesItsCaution() {
        func answer(_ verdict: MissVerdict, sessions: Int = 7, nextLook: Int? = 480) -> FatigueAnswer {
            FatigueAnswer(FatigueReport(verdict: verdict, drill: "chéo sân", n: 243, sessions: sessions, available: 120, nextLook: nextLook), unverified: 0)
        }
        for verdict in [MissVerdict.moreMisses, .fewerMisses, .noDifferenceSeen] {
            XCTAssertTrue(answer(verdict).cautions.contains { $0.contains("đổi bài giữa buổi") }, "\(verdict)")
        }
        XCTAssertTrue(answer(.notEnough, sessions: 1).note!.contains("“chéo sân” có 1"))
        XCTAssertTrue(answer(.notEnough, nextLook: 240).note!.contains("đang có 120"))
    }

    func testTheFirstSessionIsAlreadyDescribed() throws {
        XCTAssertNil(EarlyLook([session(1, [row(0, nil), row(1, .net, kind: .backhand)])]))
        let first = session(1, [row(0, .in), row(1, .net), row(2, .unsure), row(3, nil), row(4, .out, kind: .overhead)])
        let look = try XCTUnwrap(EarlyLook([first]))
        XCTAssertEqual(look.tally, [.in: 1, .net: 1, .unsure: 1])
        XCTAssertEqual(look.known, 2)
        XCTAssertNil(look.shareIn, "a share of two strokes says nothing")
        XCTAssertNil(look.places)
        XCTAssertEqual(look.misses?.id, "s1")
        XCTAssertEqual(look.misses?.count, 1)
        // The newest session whose strokes can be watched again.
        let later = [session(2, [row(0, .net), row(1, .out)]), session(3, [row(0, .net)], hasClips: false), session(4, [row(0, .in)])]
        XCTAssertEqual(EarlyLook([first] + later)?.misses?.id, "s2")
    }

    func testStandingPlacesNeedEnoughStrokes() throws {
        let landed = (0..<EarlyLook.minForPlace * 2).map { row($0, .in, depth: Double($0 % 3)) }
        func missed(_ count: Int) -> [ShotRow] { (0..<count).map { row(100 + $0, .out, depth: Double($0)) } + [row(999, .net, depth: nil)] }
        XCTAssertNil(EarlyLook([session(1, landed + missed(EarlyLook.minForPlace - 1))])?.places)
        let look = try XCTUnwrap(EarlyLook([session(1, landed + missed(EarlyLook.minForPlace))]))
        XCTAssertEqual(look.places, EarlyLook.Places(landed: .init(strokes: 20, depth: 1, half: 0...2), missed: .init(strokes: 10, depth: 4.5, half: 2.25...6.75)))
        XCTAssertEqual(try XCTUnwrap(look.shareIn), 20.0 / 31, accuracy: 1e-9)
    }

    func testTheSharesOfATrialDifferByWhatTheTestSaw() throws {
        let blocks = (0..<26).map { index in TrialBlock(arm: index % 2 == 0 ? "new" : "old", in: index % 2 == 0 ? 8 : 6 - index % 3, total: 10 - index % 2) }
        let shares = try XCTUnwrap(TrialShares(blocks))
        let report = TrialAnalysis.run(blocks, seed: 1)
        XCTAssertEqual(shares.new - shares.old, try XCTUnwrap(report.diff), accuracy: 1e-12)
        let answer = TrialAnswer(report, unverified: 0, shares: shares)
        XCTAssertEqual(answer.rates.map(\.strokes), [130, 117])
        XCTAssertTrue(answer.cautions.contains(TrialAnswer.countsOnlyIn))
        XCTAssertNil(TrialShares(blocks.filter { $0.arm == "new" }))
    }

    func testATrialSaysWhatItCosts() {
        var draft = TrialDraft()
        XCTAssertEqual([draft.blocks, draft.strokes, draft.minutes], [26, 260, 50])
        (draft.blocksPerArm, draft.strokesPerBlock) = (30, 20)
        XCTAssertEqual(draft.minutes, 180)
        XCTAssertEqual(PracticeSuggestion(report(.moreMisses))?.trial.change, .technique)
        XCTAssertEqual(PracticeSuggestion(report(.moreMisses))?.trial.isComplete, true)
    }
}
