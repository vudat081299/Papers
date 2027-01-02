import Foundation
import XCTest
@testable import TennisCore

/// What the phone does with a correction made on the web page (SPEC section 8).
final class EditMergeTests: XCTestCase {
    private typealias Done = EditMerge.Done
    private typealias Clash = EditMerge.Clash

    /// The session starts at 100 on the clock of the Watch, the stroke `a` is 10 s into it.
    private let startT = 100.0
    /// 2026-01-03T08:00:00Z, when the correction was made.
    private let noon = 1_767_427_200.0

    private func stroke(_ id: String, _ t: Double = 110, _ kind: StrokeKind = .forehand) -> StrokeEvent {
        StrokeEvent(eventID: id, tWatch: t, tVideo: nil, peakDPS: 900, kind: kind, confidence: 1)
    }

    private func label(_ id: String, _ kind: StrokeKind, at time: Double, t: Double = 110) -> StrokeLabel {
        StrokeLabel(eventID: id, tWatch: t, kind: kind, deleted: kind == .none, author: "player", updatedAt: time)
    }

    private func result(_ id: String, _ outcome: ShotOutcome, at time: Double, t: Double = 110) -> OutcomeRecord {
        OutcomeRecord(eventID: id, tWatch: t, outcome: outcome, updatedAt: time)
    }

    private func edit(_ field: String, _ value: String?, was: String? = nil, stroke: String = "a", t: Double = 10, id: String = "e1", later: Double = 0) -> StrokeEdit {
        StrokeEdit(sessionID: "s", strokeID: stroke, field: field, value: value, was: was, tS: t, editID: id,
                   updatedAt: Timestamp.string(Date(timeIntervalSince1970: noon + later)))
    }

    private func merge(_ edits: [StrokeEdit], strokes: [StrokeEvent]? = nil, labels: [StrokeLabel] = [], outcomes: [OutcomeRecord] = [],
                       told: [[StrokeWord]] = [], done: [String: Done] = [:], clashes: [Clash] = []) -> EditMerge {
        EditMerge(edits, strokes: strokes ?? [stroke("a")], labels: labels, outcomes: outcomes, startT: startT, told: told, done: done, clashes: clashes)
    }

    // MARK: 1, 2. Which edits are looked at

    func testAnEditFromANewerPageIsLeftForANewerApp() {
        for strange in [edit("spin", "top"), edit("outcome", "let"), edit("kind", "drop_shot"), edit("kind", "none"), edit("kind", "unknown")] {
            let merge = merge([strange], outcomes: [result("a", .in, at: 0)])
            XCTAssertEqual(merge.settled, [], strange.field)
            XCTAssertEqual(merge.done, [:])
            XCTAssertEqual(merge.labels, [])
            XCTAssertEqual(merge.outcomes, [result("a", .in, at: 0)])
        }
    }

    /// The player cleared the result after the phone had taken it. The edit, heard of once more, must not bring it back.
    func testAnEditIsTakenOnce() {
        for one in [edit("outcome", "net"), edit("kind", "backhand")] {
            let first = merge([one])
            XCTAssertEqual(first.done, ["a \(one.field)": Done(editID: "e1", value: one.value, at: noon)])
            let second = merge([one], done: first.done)
            XCTAssertEqual(second.settled, [one], "the server may still have to be told")
            XCTAssertEqual(second.labels, [])
            XCTAssertEqual(second.outcomes, [])
        }
    }

    func testTwiceIsLikeOnce() {
        let edits = [edit("outcome", "net", later: 5), edit("kind", "backhand", was: "forehand", id: "e2"), edit("outcome", "in", stroke: "gone", t: 80, id: "e3")]
        let first = merge(edits, labels: [label("a", .overhead, at: noon - 60)], outcomes: [result("a", .out, at: noon + 60)])
        XCTAssertEqual(first.clashes.count, 2)
        let second = merge(edits, labels: first.labels, outcomes: first.outcomes, done: first.done, clashes: first.clashes)
        XCTAssertEqual(second, first)
        // The app was closed between the files of the strokes and its own notes, which had got the clashes before.
        let resumed = merge(edits, labels: first.labels, outcomes: first.outcomes, clashes: first.clashes)
        XCTAssertEqual(resumed, first)
    }

    // MARK: 5. Who wins

    func testTheSameValueChangesNothing() {
        let (labels, outcomes) = ([label("a", .backhand, at: noon + 5)], [result("a", .net, at: noon - 5)])
        let edits = [edit("kind", "backhand", was: "forehand"), edit("outcome", "net", was: "in", id: "e2")]
        let merge = merge(edits, labels: labels, outcomes: outcomes)
        XCTAssertEqual(merge.labels, labels)
        XCTAssertEqual(merge.outcomes, outcomes)
        XCTAssertEqual(merge.clashes, [])
        XCTAssertEqual(merge.settled, edits)
        XCTAssertEqual(merge.done.count, 2)
    }

    func testAnUntouchedStrokeTakesTheEdit() {
        let merge = merge([edit("kind", "backhand", was: "forehand"), edit("outcome", "net", id: "e2")])
        XCTAssertEqual(merge.labels, [StrokeLabel(eventID: "a", tWatch: 110, kind: .backhand, author: "web", updatedAt: noon)])
        XCTAssertEqual(merge.outcomes, [result("a", .net, at: noon)])
        XCTAssertEqual(merge.clashes, [])
    }

    /// The phone still has what the page showed when it was corrected, whatever its clock says.
    func testAValueThePageHasSeenGivesWay() {
        for skew in [-3600.0, 3600] {
            let merge = merge([edit("kind", "overhead", was: "backhand"), edit("outcome", "net", was: "in", id: "e2")],
                              labels: [label("a", .backhand, at: noon + skew)], outcomes: [result("a", .in, at: noon + skew)])
            XCTAssertEqual(merge.labels.map(\.kind), [.overhead])
            XCTAssertEqual(merge.outcomes.map(\.outcome), [.net])
            XCTAssertEqual(merge.clashes, [])
        }
    }

    /// The phone has said since what the page had in view by chance, or as the guess of the app.
    func testTheSameValueChosenAnewOnThePhoneIsAskedAbout() {
        let (edits, mine) = ([edit("kind", "overhead", was: "forehand"), edit("outcome", "net", was: "in", id: "e2")], [result("a", .in, at: noon + 60)])
        let named = [label("a", .forehand, at: noon + 60)]
        for (words, asks) in [([], true), ([StrokeWord(id: "a", t: 10, kind: "forehand", outcome: "in")], false), ([StrokeWord(id: "old", t: 10.1, kind: "forehand", outcome: "in")], false)] {
            let merge = merge(edits, labels: named, outcomes: mine, told: [words])
            XCTAssertEqual(merge.clashes.map(\.here), asks ? ["forehand", "in"] : [])
            XCTAssertEqual(merge.outcomes.map(\.outcome), [asks ? .in : .net])
        }
        // Taken from the page once, changed here, and chosen here again.
        let first = merge([edit("outcome", "net")], told: [[]])
        let again = merge([edit("outcome", "out", was: "in", id: "e2")], outcomes: [result("a", .net, at: noon + 60)], told: [[StrokeWord(id: "a", t: 10, outcome: "in")]], done: first.done)
        XCTAssertEqual(again.clashes.map(\.here), ["net"])
    }

    /// The player took the stroke away on the phone, and the page did not know.
    func testAStrokeThatIsScoredThereComesBack() {
        let merge = merge([edit("outcome", "net", stroke: "mine", t: 50)], told: [[StrokeWord(id: "mine", t: 50, kind: "overhead")]])
        XCTAssertEqual(merge.labels, [StrokeLabel(eventID: "mine", tWatch: 150, kind: .overhead, author: "web", updatedAt: noon)])
        XCTAssertEqual(merge.outcomes, [result("mine", .net, at: noon, t: 150)])
    }

    /// A second correction before the phone has sent the first: `was` is still the value from before both.
    func testAValueTakenFromThePageGivesWayToTheNextOne() {
        let first = merge([edit("kind", "overhead", was: "forehand"), edit("outcome", "net", id: "e2")])
        let second = merge([edit("kind", "backhand", was: "forehand", id: "e3", later: -3600), edit("outcome", "out", id: "e4", later: -3600)],
                           labels: first.labels, outcomes: first.outcomes, done: first.done)
        XCTAssertEqual(second.labels.map(\.kind), [.backhand])
        XCTAssertEqual(second.outcomes.map(\.outcome), [.out])
        XCTAssertEqual(second.clashes, [])
    }

    func testWhenBothSidesChangedItTheLaterOneWinsAndTheOtherIsKept() {
        for (skew, tookWeb) in [(-3600.0, true), (3600, false), (0, false)] {
            let merge = merge([edit("kind", "overhead", was: "forehand"), edit("outcome", "net", was: "in", id: "e2")],
                              labels: [label("a", .backhand, at: noon + skew)], outcomes: [result("a", .out, at: noon + skew)])
            XCTAssertEqual(merge.labels.map(\.kind), [tookWeb ? .overhead : .backhand])
            XCTAssertEqual(merge.labels.map(\.author), [tookWeb ? "web" : "player"])
            XCTAssertEqual(merge.outcomes.map(\.outcome), [tookWeb ? .net : .out])
            XCTAssertEqual(merge.clashes, [
                Clash(strokeID: "a", field: "kind", here: "backhand", hereAt: noon + skew, web: "overhead", webAt: noon, tookWeb: tookWeb),
                Clash(strokeID: "a", field: "outcome", here: "out", hereAt: noon + skew, web: "net", webAt: noon, tookWeb: tookWeb)
            ])
            XCTAssertEqual(merge.settled.count, 2)
        }
    }

    func testAStrokeRejectedOnThePhoneIsAValueOfItsOwn() {
        let mine = label("a", .none, at: noon - 60)
        let merge = merge([edit("kind", "overhead", was: "forehand")], labels: [mine])
        XCTAssertEqual(merge.labels, [StrokeLabel(eventID: "a", tWatch: 110, kind: .overhead, author: "web", updatedAt: noon)])
        XCTAssertEqual(merge.clashes.map(\.here), ["none"])
        let later = label("a", .none, at: noon + 60)
        XCTAssertEqual(self.merge([edit("kind", "overhead", was: "forehand")], labels: [later]).labels, [later])
    }

    func testAnswersToAnOldClash() {
        let old = Clash(strokeID: "a", field: "outcome", here: "out", hereAt: 1, web: "net", webAt: 2, tookWeb: true)
        let other = Clash(strokeID: "b", field: "outcome", here: "in", hereAt: 1, web: "net", webAt: 2, tookWeb: true)
        let mine = [result("a", .net, at: 2)]
        // The player has chosen anew, with the value of the phone in view.
        XCTAssertEqual(merge([edit("outcome", "in", was: "net")], outcomes: mine, clashes: [old, other]).clashes, [other])
        // The page says what the phone has: nothing is left to ask.
        XCTAssertEqual(merge([edit("outcome", "net")], outcomes: mine, clashes: [old, other]).clashes, [other])
        // Another one takes its place.
        let new = merge([edit("outcome", "in", was: "out")], outcomes: mine, clashes: [old, other]).clashes
        XCTAssertEqual(new, [other, Clash(strokeID: "a", field: "outcome", here: "net", hereAt: 2, web: "in", webAt: noon, tookWeb: true)])
    }

    // MARK: 6. Taking a correction back

    func testNullClearsAResult() {
        for outcomes in [[result("a", .in, at: noon + 60)], []] {
            let merge = merge([edit("outcome", nil, was: "in")], outcomes: outcomes)
            XCTAssertEqual(merge.outcomes, [])
            XCTAssertEqual(merge.clashes, [])
            XCTAssertEqual(merge.done, ["a outcome": Done(editID: "e1", value: nil, at: noon)])
        }
        let changed = merge([edit("outcome", nil, was: "in")], outcomes: [result("a", .out, at: noon + 60)])
        XCTAssertEqual(changed.outcomes.map(\.outcome), [.out])
        XCTAssertEqual(changed.clashes, [Clash(strokeID: "a", field: "outcome", here: "out", hereAt: noon + 60, web: nil, webAt: noon, tookWeb: false)])
    }

    func testNullGoesBackToTheGuessOfTheApp() {
        let merge = merge([edit("kind", nil, was: "backhand")], labels: [label("a", .backhand, at: 0), label("b", .overhead, at: 0, t: 130)])
        XCTAssertEqual(merge.labels.map(\.eventID), ["b"])
        XCTAssertEqual(merge.clashes, [])
    }

    /// Without its label such a stroke would be gone.
    func testNullLeavesAStrokeTheAppDidNotFind() {
        let labels = [label("a", .backhand, at: 0)]
        for strokes in [[], [stroke("a", 110, .none)]] {
            for was in ["backhand", "forehand"] {
                let one = edit("kind", nil, was: was)
                let merge = merge([one], strokes: strokes, labels: labels)
                XCTAssertEqual(merge.labels, labels)
                XCTAssertEqual(merge.clashes, [])
                XCTAssertEqual(merge.settled, [one])
            }
        }
    }

    // MARK: 3. Finding the stroke

    func testAStrokeWithANewIdIsFoundByItsTime() {
        let strokes = [stroke("x", 109.8), stroke("y", 110.1), stroke("z", 110.3)]
        let merge = merge([edit("kind", "backhand", stroke: "old"), edit("outcome", "net", stroke: "old", id: "e2")], strokes: strokes)
        XCTAssertEqual(merge.labels, [StrokeLabel(eventID: "y", tWatch: 110.1, kind: .backhand, author: "web", updatedAt: noon)])
        XCTAssertEqual(merge.outcomes, [result("y", .net, at: noon, t: 110.1)])
        XCTAssertEqual(Set(merge.done.keys), ["old kind", "old outcome"], "under the id of the page, which is what it will be asked with")
        // What the player added by hand counts, too.
        XCTAssertEqual(self.merge([edit("kind", "overhead", was: "backhand", stroke: "old")], strokes: [], labels: [label("mine", .backhand, at: 0, t: 110.2)]).labels.map(\.eventID), ["mine"])
    }

    /// Strokes are 0.8 s apart, so two ids this close are one stroke: another phone has sent the session in between.
    func testTwoIdsOfOneStroke() {
        for ids in [["old", "x"], ["x", "old"], ["a", "b"]] {
            let edits = [edit("kind", "backhand", stroke: ids[0], t: 10.01), edit("kind", "overhead", was: "backhand", stroke: ids[1], t: 10.1, id: "e2", later: 9)]
            for first in [[], [edits[0]]] {
                let before = merge(first, strokes: [stroke("x", 110)])
                let merge = merge(edits, strokes: [stroke("x", 110)], labels: before.labels, told: [before.labels.map { StrokeWord(id: $0.eventID, t: 10, kind: $0.kind.rawValue) }], done: before.done)
                XCTAssertEqual(merge.labels, [StrokeLabel(eventID: "x", tWatch: 110, kind: .overhead, author: "web", updatedAt: noon + 9)], "\(ids)")
                XCTAssertEqual(merge.settled, edits)
            }
        }
    }

    /// The row came from another phone, which finds a stroke that this one misses.
    func testAStrokeOfAnotherPhoneIsLeftForIt() {
        for one in [edit("outcome", "net", stroke: "theirs", t: 40), edit("kind", nil, stroke: "theirs", t: 40)] {
            let merge = merge([one])
            XCTAssertEqual(merge.settled, [], one.field)
            XCTAssertEqual(merge.done, [:])
            XCTAssertEqual(merge.outcomes, [])
        }
    }

    func testAStrokeThatIsGoneKeepsItsId() {
        let merge = merge([edit("kind", "backhand", stroke: "gone", t: 40), edit("outcome", "net", stroke: "gone", t: 40, id: "e2")])
        XCTAssertEqual(merge.labels, [StrokeLabel(eventID: "gone", tWatch: 140, kind: .backhand, author: "web", updatedAt: noon)])
        XCTAssertEqual(merge.outcomes, [result("gone", .net, at: noon, t: 140)])
    }

    /// `ShotTable` gives such a result to the nearest stroke, so it is what the player sees there.
    func testAResultUnderAnOldIdIsTheValueOfItsStroke() {
        let old = result("old", .out, at: noon + 60, t: 110.1)
        let kept = merge([edit("outcome", "net", was: "in")], outcomes: [old])
        XCTAssertEqual(kept.outcomes, [old])
        XCTAssertEqual(kept.clashes.map(\.here), ["out"])
        XCTAssertEqual(merge([edit("outcome", "net", was: "out")], outcomes: [old]).outcomes, [result("a", .net, at: noon)])
        XCTAssertEqual(merge([edit("outcome", nil, was: "out")], outcomes: [old]).outcomes, [])
    }

    /// Two pages of a list, and a change in between.
    func testTheNewestOfTwoEditsOfAStrokeCounts() {
        let merge = merge([edit("outcome", "out", id: "e2", later: 30), edit("outcome", "net")])
        XCTAssertEqual(merge.outcomes, [result("a", .out, at: noon + 30)])
        XCTAssertEqual(merge.done["a outcome"]?.editID, "e2")
    }

    // MARK: The row of the server

    func testAnEditAsTheServerSendsIt() throws {
        let json = #"{"session_id":"s","stroke_id":"a","field":"outcome","value":null,"was":"in","t_s":10.5,"edit_id":"e","updated_at":"2026-01-03T08:00:00.25+00:00","taken_at":null}"#
        let edit = try TennisJSON.decode(StrokeEdit.self, from: Data(json.utf8))
        XCTAssertNil(edit.value)
        XCTAssertNil(edit.takenAt)
        XCTAssertEqual(edit.time, noon + 0.25, accuracy: 1e-6)
        XCTAssertEqual(try TennisJSON.decode(StrokeEdit.self, from: TennisJSON.encode(edit)), edit)
        for (text, time) in [("2026-01-03T08:00:00+00:00", noon), ("2026-01-03T08:00:00.123456+00:00", noon + 0.123456), ("2026-01-03T08:00:00Z", noon), ("soon", 0)] {
            var edit = edit
            edit.updatedAt = text
            XCTAssertEqual(edit.time, time, accuracy: 1e-5, text)
        }
    }
}
