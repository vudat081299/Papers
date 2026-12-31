import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class SummaryTests: XCTestCase {
    private func item(_ id: Int, _ place: Point2?, kind: StrokeKind = .forehand, outcome: ShotOutcome? = nil, isFilmed: Bool = true) -> StrokeItem {
        StrokeItem(id: "\(id)", tWatch: Double(id), tVideo: 1, kind: kind, modelKind: kind, peakDPS: nil, minute: 0, outcome: outcome,
                   depth: place.map { Court.depth(x: $0.x) }, runMPS: nil, place: place, isFilmed: isFilmed, isCorrected: false)
    }

    private func all(_ items: [StrokeItem]) -> CourtMap {
        var choice = CourtChoice(for: items)
        choice.kind = nil
        return CourtMap(items, showing: choice)
    }

    func testEveryStrokeHasItsPlaceOnTheCourt() {
        let map = all([item(0, Point2(x: -1.1, y: 4)), item(1, Point2(x: 8, y: 5), kind: .forehandVolley), item(2, nil)])
        XCTAssertEqual(map.spots.map(\.id), ["0", "1"])
        XCTAssertEqual(map.withoutPlace.map(\.id), ["2"])
        XCTAssertEqual(map.spots[0].stroke.courtLabel, "Thuận tay, phút 0:00, chưa chấm, sau vạch cuối 1,1 m, cách biên trái 4,0 m")
        XCTAssertEqual(map.nearest(to: Point2(x: -1.5, y: 4.5))?.id, "0")
        XCTAssertNil(map.nearest(to: Point2(x: 3, y: 5)), "a tap far from every stroke picks nothing")
        XCTAssertEqual(all((0..<200).map { item($0, Point2(x: -1, y: 5)) }).spots.count, 200)
    }

    func testVoiceOverGoesFromStrokeToStroke() {
        let map = all((0..<3).map { item($0, Point2(x: -1, y: Double($0))) })
        XCTAssertEqual(map.neighbour(of: nil, by: 1)?.id, "0")
        XCTAssertEqual(map.neighbour(of: "0", by: 1)?.id, "1")
        XCTAssertEqual(map.neighbour(of: "2", by: 1)?.id, "2")
        XCTAssertNil(all([]).neighbour(of: nil, by: 1))
    }

    func testTheCourtShowsWhatIsChosen() {
        let place = Point2(x: -1, y: 4)
        let items = [item(0, place, outcome: .in), item(1, place, outcome: .net), item(2, place), item(3, place, kind: .backhand, outcome: .out), item(4, place, outcome: .unsure)]
        var choice = CourtChoice(for: items)
        XCTAssertEqual(choice.kind, .forehand)
        XCTAssertEqual(choice.apply(items).map(\.id), ["0", "1", "2", "4"])
        choice.result = .made
        XCTAssertEqual(choice.apply(items).map(\.id), ["0"])
        (choice.kind, choice.result) = (nil, .missed)
        XCTAssertEqual(choice.apply(items).map(\.id), ["1", "3"])
        XCTAssertNil(CourtChoice(for: [items[3]]).kind, "a session without forehands shows every kind")
    }

    func testChoosingDoesNotMoveTheCourt() {
        let items = [item(0, Point2(x: -5, y: 4)), item(1, Point2(x: 9, y: 4), kind: .backhand)]
        XCTAssertEqual(CourtMap(items, showing: CourtChoice(for: items)).window, all(items).window)
    }

    func testStrokesOutsideTheDrawingArePinnedToItsEdge() {
        let map = all([item(0, Point2(x: -9, y: -4)), item(1, Point2(x: 11.8, y: 16))])
        XCTAssertEqual(map.window.behind, 6)
        for spot in map.spots {
            XCTAssertTrue((-map.window.beside...Court.width + map.window.beside).contains(spot.centre.y))
            XCTAssertTrue((-map.window.behind...Court.length / 2).contains(spot.centre.x))
        }
        XCTAssertTrue(map.spots[0].stroke.courtLabel.hasSuffix("sau vạch cuối 9,0 m, ngoài biên trái 4,0 m"), "the words keep the true place")
    }

    func testTheCourtIsDrawnCloserWhenNobodyWentToTheNet() {
        let back = CourtMap.Window([Point2(x: -1, y: 3), Point2(x: 5.4, y: 8)])
        XCTAssertEqual(back.ahead, CourtMap.Window.closeView)
        XCTAssertGreaterThan(CourtMap.Window([Point2(x: 8, y: 8)]).ahead, Court.length / 2)
        XCTAssertGreaterThan(CourtMap.Window([Point2(x: -1, y: 12)]).beside, back.beside, "a stroke beside the court needs the ground there")
    }

    func testStagePlacesAndPreview() {
        let stage = CourtStage(CourtMap.Window([Point2(x: -1, y: 3)]), in: CGSize(width: 390, height: 334))
        let place = stage.place(Point2(x: -1.5, y: 7))
        let back = stage.point(at: place)
        XCTAssertEqual(back.x, -1.5, accuracy: 1e-9)
        XCTAssertEqual(back.y, 7, accuracy: 1e-9)
        XCTAssertGreaterThan(place.y, stage.place(Point2(x: 0, y: 7)).y, "behind the baseline is further down")
        let screen = CGRect(origin: .zero, size: stage.size)
        for stroke in [CGPoint(x: 5, y: 300), CGPoint(x: 385, y: 250), CGPoint(x: 200, y: 60)] {
            let box = stage.preview(CGSize(width: 200, height: 112), for: stroke)
            XCTAssertTrue(box.minX >= 0 && box.maxX <= screen.maxX && box.minY >= 0 && box.maxY <= screen.maxY)
            XCTAssertFalse(box.minY <= stroke.y && stroke.y <= box.maxY, "the preview does not hide its stroke")
        }
    }

    func testSquaresNeedEnoughStrokes() {
        let count = TennisConfig.positionMinStrokes
        let items = (0..<count).map { item($0, Point2(x: $0 % 3 == 0 ? 2.5 : -0.5, y: 5.5)) }
        XCTAssertNil(StandingSquares(Array(items.dropLast()) + [item(99, nil)]))
        let squares = StandingSquares(items)
        XCTAssertEqual(squares?.counts, [CourtCell(x: 2, y: 5): count / 3, CourtCell(x: -1, y: 5): count - count / 3])
    }

    func testMissesByPlaceNeedNearlyAllResults() throws {
        let places = (0..<40).map { item($0, Point2(x: $0 < 32 ? -1.5 : 1, y: 5), outcome: $0 % 4 == 0 ? .net : .in) }
        let misses = try XCTUnwrap(ZoneMisses(.forehand, of: places))
        XCTAssertEqual(misses.places.map(\.title), ["Trong sân", "Sau vạch 1–2 m"])
        XCTAssertEqual(misses.places.map(\.text), ["2 trên 8 cú", "25% của 32 cú"], "a share of eight strokes says nothing")
        let open = (40..<51).map { item($0, Point2(x: -1.5, y: 5)) }
        XCTAssertNil(ZoneMisses(.forehand, of: places + open), "whoever scores only a few picks the misses")
        XCTAssertNil(ZoneMisses(.backhand, of: places))
        let unseen = open.map { item in
            var item = item
            item.isDue = false
            return item
        }
        XCTAssertEqual(ZoneMisses(.forehand, of: places + unseen), misses, "nobody can score what was not filmed")
    }

    func testKindsAreNeverCountedTogether() {
        let few = OutcomeTally((0..<40).map { item($0, nil, outcome: $0 < 31 ? .in : nil) })
        XCTAssertNil(few.rate.share, "31 of 40 is not yet 80 percent")
        XCTAssertEqual(OutcomeTally((0..<40).map { item($0, nil, outcome: $0 < 32 ? .in : nil) }).rate.share, 1)
    }

    func testWhatASessionOffers() {
        var marked = item(0, nil, kind: .backhand)
        marked.isMarked = true
        let items = [marked, item(1, nil), item(2, nil, outcome: .net), item(3, nil, kind: .backhand, outcome: .out)]
        XCTAssertEqual(SessionAction.all(items), [.recordGround(2), .recordMarked(1), .watchMissedForehands(["2"]), .watchMisses(["2", "3"])])
        XCTAssertEqual(SessionAction.all([items[2]]), [.watchMissedForehands(["2"])])
        let unseen = items.map { item in
            var item = item
            item.isFilmed = false
            return item
        }
        XCTAssertEqual(SessionAction.all(unseen), [])
    }

    func testResults() {
        let few = OutcomeTally([item(0, nil, outcome: .net), item(1, nil, outcome: .out, isFilmed: false), item(2, nil, outcome: .in), item(3, nil, outcome: .unsure), item(4, nil)])
        XCTAssertEqual([few.recorded, few.missing, few.rate.known], [4, 1, 3])
        XCTAssertEqual(few.misses.map(\.id), ["0"], "a miss outside the film cannot be watched")
        XCTAssertNil(few.rate.share)
        let enough = OutcomeTally((0..<TennisConfig.unusualMinStrokes).map { item($0, nil, outcome: $0 % 3 == 0 ? .net : .in) } + [item(99, nil, outcome: .unsure)])
        XCTAssertEqual(enough.rate.share!, 2.0 / 3, accuracy: 1e-9)
    }

    func testSwingSpeeds() {
        func rows(_ kind: StrokeKind, _ count: Int, _ speed: Double) -> [ShotRow] {
            (0..<count).map { ShotRow(eventID: "\(kind)\($0)", sessionID: "s", kind: kind, swingDPS: speed + Double($0 % 5) * 20, runMPS: nil, depthM: nil, minute: 0, outcome: nil) }
        }
        let none = SwingSpeeds(rows(.forehand, 9, 1400) + rows(.backhand, 6, 1200), chosen: .forehand)
        XCTAssertNil(none.shown)
        XCTAssertEqual(none.most?.kind, .forehand)
        XCTAssertEqual(none.most?.count, 9)
        XCTAssertNil(SwingSpeeds([], chosen: nil).most)
        let strokes = rows(.forehand, 40, 1400) + rows(.overhead, 40, 1700) + rows(.backhand, 6, 1200)
        let some = SwingSpeeds(strokes, chosen: .overhead)
        XCTAssertEqual(some.shown?.kind, .overhead)
        XCTAssertEqual(some.shown?.values.count, 40)
        XCTAssertEqual(some.others.map(\.kind), [.forehand])
        XCTAssertEqual(SwingSpeeds(strokes, chosen: .backhand).shown?.kind, .forehand, "the chosen kind has too few")
    }

    func testDataQuality() {
        var bundle = SessionBundle(info: SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right))
        bundle.hasVideo = true
        bundle.sync = SyncRecord(a: 1, b: 0, status: .ok, holdoutErrorS: 0.02)
        XCTAssertTrue(DataQuality(bundle).concerns.isEmpty)
        bundle.sync?.status = .unverified
        bundle.work.reducedDetail = true
        bundle.work.stopReason = "Pin yếu"
        bundle.info.watchWrist = .left
        XCTAssertEqual(DataQuality(bundle).concerns.count, 4)
        bundle.positions = (0..<10).map { PositionRecord(tVideo: Double($0), point: $0 < 5 ? Point2(x: 0, y: 0) : nil) }
        XCTAssertEqual(DataQuality(bundle).concerns.count, 5)
    }

    func testTimeIsShownOnlyForTwoSessionsOnOneDay() {
        var calendar = Calendar(identifier: .gregorian)
        calendar.timeZone = TimeZone(identifier: "UTC")!
        let days = ["2026-01-12T08:00:00Z", "2026-01-12T17:00:00Z", "2026-01-11T08:00:00Z"].map { Timestamp.date($0)! }
        XCTAssertEqual(SessionListModel.sameDay([("a", days[0]), ("b", days[1]), ("c", days[2])], calendar: calendar), ["a", "b"])
    }
}
