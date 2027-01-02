import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class HomeTests: XCTestCase {
    private func info(_ id: String) -> SessionInfo { SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right) }

    private func card(_ id: String) -> SessionCard {
        SessionCard(info: info(id), hasVideo: true, hasMotion: true, videoSeconds: 60, strokeCount: 40, recordedCount: 0, bytes: 1)
    }

    /// `recorded` of the strokes are in; places and speeds let the miss analysis use them.
    private func rows(_ id: String, _ count: Int, recorded: Int, kind: StrokeKind = .forehand, marked: Set<String> = [], filmed: Set<String>? = nil) -> SessionRows {
        let rows = (0..<count).map { index in
            ShotRow(eventID: "\(id)\(index)", sessionID: id, kind: kind, swingDPS: 1000, runMPS: 0, depthM: 1, minute: Double(index), outcome: index < recorded ? .in : nil)
        }
        return SessionRows(info: info(id), rows: rows, marked: marked, filmed: filmed)
    }

    // MARK: What to do next

    func testAQuestionComesBeforeResults() {
        let cards = [card("new"), card("old")]
        let rows = [rows("old", 40, recorded: 0), rows("new", 40, recorded: 0)]
        XCTAssertEqual(NextTask(cards: cards, states: ["old": .needsWearer([3, 9])], rows: rows), .answer(.wearer(places: 2), cards[1]))
        XCTAssertEqual(NextTask(cards: cards, states: ["old": .blocked(""), "new": .needsCalibration], rows: rows), .answer(.courtLines, cards[0]))
    }

    func testABegunSessionComesBeforeAnUntouchedOne() {
        let cards = [card("new"), card("old")]
        let task = NextTask(cards: cards, states: [:], rows: [rows("old", 40, recorded: 10), rows("new", 40, recorded: 0)])!
        XCTAssertEqual(task, .recordGround(open: 30, of: 40, cards[1]))
        XCTAssertEqual(task.share, 0.25)
        XCTAssertEqual(task.title(isNewest: true), "Buổi này còn 30 cú chưa chấm")
        XCTAssertEqual(task.remark, "Đã chấm 10 trên 40 cú thuận, trái, vô-lê")
    }

    func testMarkedStrokesThenTheWatchThenNothing() {
        let cards = [card("new")]
        let marked = rows("new", 4, recorded: 1, kind: .overhead, marked: ["new0", "new2"])
        XCTAssertEqual(NextTask(cards: cards, states: [:], rows: [marked]), .recordMarked(open: 1, of: 2, cards[0]))
        let partlyFilmed = rows("new", 4, recorded: 1, kind: .overhead, marked: ["new0", "new2", "new3"], filmed: ["new0", "new1", "new2"])
        XCTAssertEqual(NextTask(cards: cards, states: [:], rows: [partlyFilmed]), .recordMarked(open: 1, of: 2, cards[0]))
        let waiting = NextTask(cards: cards, states: ["new": .waitingForWatch(received: 3, total: 12)], rows: [])
        XCTAssertEqual(waiting, .waitForWatch(received: 3, of: 12, cards[0]))
        XCTAssertEqual(waiting?.share, 0.25)
        XCTAssertNil(NextTask(cards: cards, states: ["new": .running(.locate, 0.5)], rows: [rows("new", 40, recorded: 40)]))
        XCTAssertNil(NextTask(cards: cards, states: [:], rows: [rows("new", 40, recorded: 0, filmed: [])]), "without a clip nobody can say what became of a stroke")
    }

    func testDigestOfARow() {
        XCTAssertEqual(SessionDigest(rows("a", 40, recorded: 10)).text, "còn 30 cú chưa chấm")
        XCTAssertEqual(SessionDigest(rows("a", 40, recorded: 40)).text, "thuận tay vào 100%")
        XCTAssertNil(SessionDigest(rows("a", 5, recorded: 5)).text, "too few for a share")
    }

    // MARK: The top

    func testASessionIsItsKindsBesideTheSameDrill() throws {
        func played(_ day: Int, forehandsIn: Int?, drill: String? = "Đấu tập") -> SessionRows {
            var info = info("s\(day)")
            (info.startedAt, info.drill) = ("2026-01-\(10 + day)T08:00:00Z", drill)
            func strokes(_ kind: StrokeKind, _ count: Int, _ landed: Int?) -> [ShotRow] {
                (0..<count).map { index in ShotRow(eventID: "\(kind)\(index)", sessionID: info.sessionID, kind: kind, swingDPS: 1000 + Double(day), runMPS: nil, depthM: nil, minute: 0,
                                          outcome: landed.map { index < $0 ? .in : .out }) }
            }
            return SessionRows(info: info, rows: strokes(.forehand, 40, forehandsIn) + strokes(.backhand, 32, nil) + strokes(.overhead, 9, nil))
        }
        let open = played(3, forehandsIn: nil)
        let swing = SessionResult(open, among: [played(1, forehandsIn: 20), played(2, forehandsIn: 20, drill: "Khác"), open])
        XCTAssertFalse(swing.isRate)
        XCTAssertNil(swing.headline)
        XCTAssertEqual(swing.rows.map(\.kind), [.forehand, .backhand], "nine serves are too few for a number")
        XCTAssertEqual(swing.rows[0].earlier, [1001])
        XCTAssertTrue(swing.legend.contains("1 buổi Đấu tập trước"))

        let done = played(3, forehandsIn: 30)
        let rate = SessionResult(done, among: [played(1, forehandsIn: 20), done])
        XCTAssertEqual(rate.headline, "Thuận tay vào 75%")
        XCTAssertEqual(rate.rows[0].earlier, [0.5])
        XCTAssertEqual(rate.remark(rate.rows[1]), "32 cú, chưa chấm đủ")
        XCTAssertEqual(rate.text(rate.rows[1]), "–")
        let nameless = played(3, forehandsIn: 30, drill: nil)
        XCTAssertTrue(SessionResult(nameless, among: [nameless]).legend.contains("Đặt tên bài tập"))
        XCTAssertTrue(SessionResult(nameless, among: [nameless], isCopy: true).legend.hasSuffix(CopyWords.noDrill))
    }

    func testTheRingCountsMinutesMissesAndMarks() {
        let items = [(0.5, ShotOutcome.in), (0.7, .out), (2.2, .net)].enumerated().map { index, stroke in
            StrokeItem(id: "\(index)", tWatch: 0, tVideo: nil, kind: .forehand, modelKind: nil, peakDPS: nil, minute: stroke.0, outcome: stroke.1,
                       depth: nil, runMPS: nil, place: nil, isCorrected: false)
        }
        let minutes = SessionMinutes(items: items, marks: [2.3], seconds: 180)
        XCTAssertEqual(minutes.series.ticks, [.init(strokes: 2, missed: 1), .init(strokes: 0), .init(strokes: 1, missed: 1)])
        XCTAssertEqual([minutes.strokes, minutes.missed, minutes.marks], [3, 2, 1])
        XCTAssertEqual(minutes.caption, "cú trong 3 phút")
    }

    func testWhatTheTopIsAbout() {
        let minutes = SessionMinutes(items: [], marks: [], seconds: 60)
        let locating = AnalysisStory(.running(.locate, 0.4), session: .init(hasVideo: true, strokes: 9, isClockMatched: true))
        XCTAssertEqual(HomeSubject(story: locating, minutes: minutes), .analysis(locating!, minutes))
        let lastQuestions = AnalysisStory(.needsWearer([5]), session: .init(hasVideo: true, strokes: 9, isClockMatched: true, isLocated: true))
        XCTAssertEqual(HomeSubject(story: lastQuestions, minutes: minutes), .result(minutes))
        XCTAssertEqual(HomeSubject(story: AnalysisStory(.noVideo, session: .init(strokes: 9)), minutes: minutes), .result(minutes))
        XCTAssertEqual(HomeSubject(story: nil, minutes: minutes), .result(minutes))
        XCTAssertEqual(HomeSubject(story: nil, minutes: nil), .unknown)
    }

    // MARK: The analysis

    func testStoryOfARunningAnalysis() {
        let session = AnalysisStory.Session(hasVideo: true, strokes: 214, isClockMatched: true, hasPlays: true)
        let locating = AnalysisStory(.running(.locate, 0.42), session: session, timeLeft: "Còn khoảng 4 phút")!
        XCTAssertEqual(locating.count.value, "42%")
        XCTAssertEqual(locating.count.caption, "còn khoảng 4 phút")
        XCTAssertEqual(locating.steps.map(\.progress), [.done, .done, .done, .running])
        XCTAssertEqual(locating.steps[1].detail, "214 cú")
        XCTAssertFalse(locating.isStopped)
        let finding = AnalysisStory(.running(.detect, 0.5), session: .init(hasVideo: true), timeLeft: "Còn khoảng 4 phút")!
        XCTAssertEqual(finding.count.caption, "bước 2 trên 4", "the end of an early step is not the end")
        XCTAssertEqual(finding.steps.map(\.progress), [.waiting, .running, .waiting, .waiting])
    }

    func testStoryOfAStoppedAnalysis() {
        let session = AnalysisStory.Session(hasVideo: true, strokes: 9, isClockMatched: true)
        let asking = AnalysisStory(.needsWearer([95]), session: session)!
        XCTAssertNil(asking.share, "nothing goes on while the app waits")
        XCTAssertEqual(asking.choices.map(\.request), [.pickWearer([95])])
        XCTAssertTrue(asking.canSkipPlaces && asking.isStopped)
        XCTAssertEqual(asking.steps[3].detail, "chờ bạn")
        XCTAssertEqual(AnalysisStory(.blocked("vì"), session: session)!.choices.map(\.request), [.matchClock, .start])
        XCTAssertFalse(AnalysisStory(.failed("vì"), session: .init(hasVideo: true))!.canSkipPlaces, "there are no strokes to look at yet")
        XCTAssertTrue(AnalysisStory(.waitingForWatch(received: 0, total: nil), session: session)!.choices.isEmpty)
        XCTAssertNil(AnalysisStory(.done, session: session))
    }

    func testStoryOfAFilmWithoutAWatch() {
        let session = AnalysisStory.Session(hasVideo: true, isFilmOnly: true)
        let story = AnalysisStory(.running(.plays, 0.4), session: session, timeLeft: "Còn khoảng 4 phút")!
        XCTAssertEqual(story.steps.map(\.kind), [.plays])
        XCTAssertEqual(story.count.caption, "còn khoảng 4 phút", "its only step is its last")
        XCTAssertNil(story.next, "there will be nothing to record")
        XCTAssertFalse(AnalysisStory(.queued, session: session)!.count.caption.contains("cú"))
        XCTAssertEqual(HomeSubject(story: nil, minutes: nil, isFilmOnly: true), .plays(nil))
        let waiting = AnalysisStory.Session(hasVideo: true, canDoWithoutWatch: true)
        XCTAssertEqual(AnalysisStory(.waitingForWatch(received: 0, total: nil), session: waiting)!.choices.map(\.request), [.doWithoutWatch])
        XCTAssertTrue(AnalysisStory(.waitingForWatch(received: 2, total: 9), session: waiting)!.choices.isEmpty, "the Watch is sending")
    }

    /// There is neither a Watch nor a picture.
    func testStoryOfAFilmWithoutAPicture() throws {
        let story = try XCTUnwrap(AnalysisStory(.noVideo, session: .init(isFilmOnly: true)))
        XCTAssertEqual([story.title, story.words], ["Buổi này không quay được hình nào", "Không có gì để xem. Bạn có thể xoá buổi này bằng nút ba chấm."])
        XCTAssertEqual(AnalysisStory(.noVideo, session: .init(strokes: 9))?.title, "No Video")
    }

    // MARK: Pointing at the player

    func testAZoomedPictureStillKnowsItsPoints() {
        let size = CGSize(width: 390, height: 220)
        let zoom = PictureZoom().pinched(by: 3, at: CGPoint(x: 60, y: -20), in: size)
        let point = CGPoint(x: 210, y: 90)
        let back = zoom.source(of: zoom.shown(point, in: size), in: size)
        XCTAssertEqual(back.x, point.x, accuracy: 1e-9)
        XCTAssertEqual(back.y, point.y, accuracy: 1e-9)
        let fixed = CGPoint(x: size.width / 2 + 60, y: size.height / 2 - 20)
        XCTAssertEqual(zoom.shown(fixed, in: size).x, fixed.x, accuracy: 1e-9, "what is under the fingers stays there")
    }
}
