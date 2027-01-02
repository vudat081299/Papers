import Foundation
import XCTest
@testable import TennisCore

/// What a phone does with the row that another one wrote for the same session (SPEC section 8).
final class RowMergeTests: XCTestCase {
    private typealias Word = StrokeWord

    /// Three strokes the app found, at 10, 20 and 30 s; the session starts at 100 on the clock of the Watch.
    private let strokes = [110.0, 120, 130].enumerated().map { StrokeEvent(eventID: "\($0)", tWatch: $1, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 1) }

    /// The files of a phone that says `words`.
    private func files(_ words: [Word]) -> (labels: [StrokeLabel], outcomes: [OutcomeRecord]) {
        (words.compactMap { word in word.kind.flatMap(StrokeKind.init(rawValue:)).map { StrokeLabel(eventID: word.id, tWatch: 100 + word.t, kind: $0, deleted: $0 == .none, author: "player", updatedAt: 5) } },
         words.compactMap { word in word.outcome.flatMap(ShotOutcome.init(rawValue:)).map { OutcomeRecord(eventID: word.id, tWatch: 100 + word.t, outcome: $0, updatedAt: 5) } })
    }

    private func row(_ words: [Word], found: [StrokeEvent]? = nil) -> WebSession {
        var info = SessionInfo(sessionID: "s", playerID: "p", racketHand: .right, watchWrist: .right)
        info.startedAt = "2026-01-01T08:00:00Z"
        let (labels, outcomes) = files(words), found = found ?? strokes
        let added = labels.filter { label in !label.deleted && !found.contains { $0.eventID == label.eventID } }.map { StrokeEvent.manual($0, samples: [], sync: nil) }
        var web = WebSession(info: info, manifest: nil, found: found, events: found + added, labels: labels, outcomes: outcomes, positions: [], sync: nil, blocks: [], samples: [], synthetic: false)
        // Without a manifest the first stroke counts as the start.
        for index in web.strokes.indices { web.strokes[index].t += 10 }
        web.rejected = web.rejected?.map { WebRejection(id: $0.id, t: $0.t + 10) }
        return web
    }

    private func merge(_ web: WebSession, told: [[Word]], here: [Word], strokes: [StrokeEvent]? = nil, clashes: [EditMerge.Clash] = []) -> RowMerge {
        let files = files(here)
        return RowMerge(web, told: told, strokes: strokes ?? self.strokes, labels: files.labels, outcomes: files.outcomes, startT: 100, clashes: clashes)
    }

    /// What the phone says afterwards, as "id kind outcome".
    private func said(_ merge: RowMerge) -> [String] {
        let kinds = Dictionary(merge.labels.map { ($0.eventID, ($0.deleted ? .none : $0.kind).rawValue) }) { $1 }
        let results = Dictionary(merge.outcomes.map { ($0.eventID, $0.outcome.rawValue) }) { $1 }
        return Set(kinds.keys).union(results.keys).sorted().map { "\($0) \(kinds[$0] ?? "-") \(results[$0] ?? "-")" }
    }

    private func asked(_ merge: RowMerge) -> [String] { merge.clashes.map { "\($0.strokeID) \($0.here ?? "-") \($0.web ?? "-")" } }

    func testTheWordsOfARow() {
        let words = [Word(id: "0", t: 10, outcome: "net"), Word(id: "1", t: 20, kind: "backhand", outcome: "in"), Word(id: "mine", t: 25, kind: "overhead"), Word(id: "2", t: 30, kind: "none")]
        XCTAssertEqual(row(words).words, words)
        XCTAssertEqual(row([]).rejected, [], "an older app leaves it out")
    }

    /// One field of one stroke: `old` is what both sides knew last.
    func testWhoHasChangedIt() {
        // old, here, web, then what holds and the two values of the question.
        let cases: [(String?, String?, String?, String?, Bool)] = [
            ("net", "net", "in", "in", false), ("net", "net", nil, nil, false), (nil, nil, "in", "in", false),
            ("net", "in", "net", "in", false), ("net", nil, "net", nil, false), (nil, "in", nil, "in", false),
            ("net", "in", "in", "in", false), ("net", "net", "net", "net", false), ("net", nil, nil, nil, false),
            ("net", "in", "out", "in", true), (nil, "in", "out", "in", true), ("net", "in", nil, "in", true), ("net", nil, "out", nil, true)
        ]
        for (old, here, web, holds, asks) in cases {
            func words(_ value: String?) -> [Word] { value.map { [Word(id: "0", t: 10, outcome: $0)] } ?? [] }
            let name = "\(old ?? "-") \(here ?? "-") \(web ?? "-")"
            let merge = merge(row(words(web)), told: [words(old)], here: words(here))
            XCTAssertEqual(merge.outcomes.map(\.outcome.rawValue), [holds].compactMap { $0 }, name)
            XCTAssertEqual(asked(merge), asks ? ["0 \(here ?? "-") \(web ?? "-")"] : [], name)
            XCTAssertEqual(merge.isAhead, holds != web, name)
            // The phone has sent what it says, and then the same row comes again.
            XCTAssertEqual(said(self.merge(row(words(holds)), told: [words(holds)], here: words(holds))), said(merge), name)
        }
    }

    func testKindsRejectionsAndAddedStrokes() {
        let old = [Word(id: "0", t: 10, kind: "backhand"), Word(id: "1", t: 20, kind: "none"), Word(id: "mine", t: 25, kind: "overhead", outcome: "in")]
        // Back to the guess, no stroke after all, a stroke after all, and the added one is gone.
        let taken = merge(row([Word(id: "2", t: 30, kind: "none")]), told: [old], here: old)
        XCTAssertEqual(said(taken), ["2 none -"])
        XCTAssertFalse(taken.isAhead)
        XCTAssertEqual(asked(taken), [])
        // The same the other way round: only this phone has changed something.
        let kept = merge(row(old), told: [old], here: [Word(id: "2", t: 30, kind: "none")])
        XCTAssertEqual(said(kept), ["2 none -"])
        XCTAssertTrue(kept.isAhead)
        // Removed there, and scored here meanwhile.
        let scored = Array(old.prefix(2)) + [Word(id: "mine", t: 25, kind: "overhead", outcome: "net")]
        let both = merge(row(Array(old.prefix(2))), told: [old], here: scored)
        XCTAssertEqual(said(both), ["0 backhand -", "1 none -", "mine overhead net"])
        XCTAssertEqual(asked(both), ["mine overhead none"])
        // Taken away here, and there nothing was said about it since, or something was.
        XCTAssertEqual(said(merge(row(old), told: [old], here: Array(old.prefix(2)))), ["0 backhand -", "1 none -"])
        let back = merge(row(scored), told: [old], here: Array(old.prefix(2)))
        XCTAssertEqual(said(back), said(merge(row(scored), told: [], here: scored)))
        XCTAssertEqual(asked(back), [])
        // Rejected there, named here.
        XCTAssertEqual(asked(merge(row([Word(id: "0", t: 10, kind: "none")]), told: [[]], here: [Word(id: "0", t: 10, kind: "backhand")])), ["0 backhand none"])
    }

    /// The app was installed again, or comes from a version that noted nothing.
    func testWithoutAnAgreementAValueWinsOverNone() {
        let web = row([Word(id: "0", t: 10, kind: "backhand", outcome: "net"), Word(id: "1", t: 20, kind: "none"), Word(id: "mine", t: 25, kind: "overhead")])
        let merge = merge(web, told: [], here: [Word(id: "0", t: 10, outcome: "in"), Word(id: "2", t: 30, outcome: "out")])
        XCTAssertEqual(said(merge), ["0 backhand in", "1 none -", "2 - out", "mine overhead -"])
        XCTAssertEqual(asked(merge), ["0 in net"])
        XCTAssertTrue(merge.isAhead)
        XCTAssertEqual(Set(merge.labels.map(\.author)), ["web"])
        XCTAssertEqual(merge.labels.first?.updatedAt, Timestamp.date("2026-01-01T08:00:00Z")!.timeIntervalSince1970 + 10, "the stroke is all that tells a time")
    }

    /// The answer never came, so nobody knows whether the row had arrived.
    func testARowOfItsOwnSaysNothingNew() {
        let sent = [Word(id: "0", t: 10, outcome: "net")]
        let merge = merge(row(sent + [Word(id: "1", t: 20, outcome: "in")]), told: [[], sent], here: [])
        XCTAssertEqual(said(merge), ["1 - in"], "the net was cleared here since")
        XCTAssertTrue(merge.isAhead)
    }

    /// The last try may have arrived or not, and the player has gone back to what held before it.
    func testWhatWasChosenAgainAfterALostAnswerIsNotGivenUp() {
        func words(_ value: String) -> [Word] { [Word(id: "0", t: 10, outcome: value)] }
        XCTAssertEqual(asked(merge(row(words("out")), told: [words("net"), words("in")], here: words("net"))), ["0 net out"])
        // Not arrived, or arrived and taken back there.
        XCTAssertEqual(asked(merge(row(words("net")), told: [words("net"), words("in")], here: words("in"))), ["0 in net"])
    }

    /// It replaces the row with what it has, without a look at what others said.
    func testAnOlderAppTakesNothingAway() {
        let here = [Word(id: "0", t: 10, kind: "backhand", outcome: "net"), Word(id: "1", t: 20, kind: "none"), Word(id: "mine", t: 25, kind: "overhead")]
        var web = row([Word(id: "2", t: 30, outcome: "in")])
        web.rejected = nil
        let merge = merge(web, told: [here], here: here)
        XCTAssertEqual(said(merge), ["0 backhand net", "1 none -", "2 - in", "mine overhead -"])
        XCTAssertEqual(asked(merge), ["0 backhand -", "0 net -", "1 none -", "mine overhead none"])
        XCTAssertTrue(merge.isAhead)
    }

    /// The analysis of each phone gives its own ids, and may miss a stroke.
    func testStrokesAreFoundByTheirTime() {
        let theirs = [110.1, 120.1, 140].enumerated().map { StrokeEvent(eventID: "new\($0)", tWatch: $1, tVideo: nil, peakDPS: 1, kind: .backhand, confidence: 1) }
        let old = [Word(id: "0", t: 10, outcome: "net"), Word(id: "2", t: 30, outcome: "in")]
        let merge = merge(row([Word(id: "new0", t: 10.1, outcome: "out"), Word(id: "new1", t: 20.1, kind: "none"), Word(id: "new2", t: 40, outcome: "in")], found: theirs), told: [old], here: old)
        XCTAssertEqual(said(merge), ["0 - out", "1 none -", "2 none in", "new2 backhand in"], "what was taken away there is rejected, what was not found here gets a name")
        XCTAssertEqual(asked(merge), [])
    }

    /// Found here, and the row of the other phone does not have it: it was not found there.
    func testAStrokeThatTheOtherPhoneMissed() {
        let missing = row([], found: Array(strokes.prefix(2))), scored = [Word(id: "2", t: 30, outcome: "in")], rejected = [Word(id: "2", t: 30, kind: "none")]
        for (told, here, holds, isAhead) in [([], scored, ["2 - in"], true), ([[]], scored, ["2 - in"], true), ([scored], scored, ["2 none in"], false),
                                             ([[]], rejected, ["2 none -"], false), ([rejected], rejected, ["2 none -"], false), ([scored], rejected, ["2 none -"], false)] {
            let merge = merge(missing, told: told, here: here)
            XCTAssertEqual(said(merge), holds, "\(told)")
            XCTAssertEqual(merge.isAhead, isAhead, "\(told) \(here)")
            XCTAssertEqual(asked(merge), [], "\(told)")
        }
        // Taken away there, and changed here meanwhile.
        let both = merge(missing, told: [[Word(id: "2", t: 30, outcome: "net")]], here: scored)
        XCTAssertEqual(said(both), ["2 - in"])
        XCTAssertEqual(asked(both), ["2 - none"])
        XCTAssertTrue(both.isAhead)
    }

    /// Not found here, and nobody has said anything about it there.
    func testAStrokeThatThisPhoneMissed() {
        // Taken away here before, or never heard of.
        for (told, isAhead) in [([], false), ([[Word(id: "2", t: 30, outcome: "in")]], true)] as [([[Word]], Bool)] {
            let merge = merge(row([]), told: told, here: [], strokes: Array(strokes.prefix(2)))
            XCTAssertEqual(said(merge), [])
            XCTAssertEqual(merge.isAhead, isAhead)
        }
    }

    func testAQuestionEndsWhenBothSayTheSame() {
        let old = EditMerge.Clash(strokeID: "0", field: "outcome", here: "in", hereAt: 1, web: "net", webAt: 2, tookWeb: false)
        let (here, net) = ([Word(id: "0", t: 10, outcome: "in")], [Word(id: "0", t: 10, outcome: "net")])
        XCTAssertEqual(merge(row(here), told: [net], here: here, clashes: [old]).clashes, [])
        XCTAssertEqual(merge(row(here), told: [here], here: here, clashes: [old]).clashes, [old], "that is only what this phone had sent")
    }
}
