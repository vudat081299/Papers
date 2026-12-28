import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class SummaryTests: XCTestCase {
    private func item(_ id: Int, _ place: Point2?, kind: StrokeKind = .forehand, outcome: ShotOutcome? = nil, tVideo: Double? = 1) -> StrokeItem {
        StrokeItem(id: "\(id)", tWatch: Double(id), tVideo: tVideo, kind: kind, modelKind: kind, confidence: 1, peakDPS: nil, minute: 0, outcome: outcome,
                   depth: place.map { Court.depth(x: $0.x) }, runMPS: nil, place: place, isCorrected: false)
    }

    func testFewStrokesAreShownOneByOne() {
        let map = CourtMap([item(0, Point2(x: -1.1, y: 4)), item(1, Point2(x: 8, y: 5), kind: .forehandVolley), item(2, nil)])
        XCTAssertFalse(map.isDensity)
        XCTAssertEqual(map.spots.map(\.id), ["1", "0"], "from the net back")
        XCTAssertEqual(map.withoutPlace.map(\.id), ["2"])
        XCTAssertEqual(map.summary, "2 cú, 1 cú sau vạch cuối, 1 cú gần lưới")
        XCTAssertEqual(CourtMap.label(map.spots[1]), "Thuận tay, Sau vạch cuối 1,1 m, cách biên trái 4,0 m")
        XCTAssertEqual(map.nearest(to: Point2(x: -1.5, y: 4.5))?.id, "0")
        XCTAssertNil(map.nearest(to: Point2(x: 3, y: 5)), "a tap far from every stroke opens nothing")
    }

    func testManyStrokesAreCounted() {
        let count = TennisConfig.positionMinStrokes
        let map = CourtMap((0..<count).map { item($0, Point2(x: $0 % 3 == 0 ? 2.5 : -0.5, y: 5.5)) })
        XCTAssertTrue(map.isDensity)
        XCTAssertEqual(map.spots.map(\.strokes.count), [count / 3, count - count / 3])
        XCTAssertEqual(map.largest, count - count / 3)
        XCTAssertEqual(map.spots[0].centre, Point2(x: 2.5, y: 5.5))
    }

    func testStrokesOutsideTheDrawingArePinnedToItsEdge() {
        let map = CourtMap([item(0, Point2(x: -9, y: -4)), item(1, Point2(x: 11.8, y: 16))])
        XCTAssertEqual(map.window.behind, 6)
        XCTAssertEqual(map.strokes.count, 2)
        for spot in map.spots {
            XCTAssertTrue((-map.window.beside...Court.width + map.window.beside).contains(spot.centre.y))
            XCTAssertTrue((-map.window.behind...Court.length / 2).contains(spot.centre.x))
        }
        XCTAssertEqual(CourtMap.label(map.spots[1]), "Thuận tay, Sau vạch cuối 9,0 m, ngoài biên trái 4,0 m", "the words keep the true place")
    }

    func testTheCourtIsDrawnCloserWhenNobodyWentToTheNet() {
        let back = CourtMap.Window([Point2(x: -1, y: 3), Point2(x: 5.4, y: 8)])
        XCTAssertFalse(back.showsNet)
        XCTAssertLessThan(back.ahead, 5.485, "the service line is not cut off at the edge")
        XCTAssertEqual(CourtMap.Window([Point2(x: -1, y: 3)]).ahead, 2.5)
        XCTAssertTrue(CourtMap.Window([Point2(x: -1, y: 3), Point2(x: 5.5, y: 8)]).showsNet)
        XCTAssertTrue(CourtMap.Window([]).showsNet)
        let wide = CourtMap.Window([Point2(x: -1, y: 12)])
        XCTAssertGreaterThan(wide.beside, back.beside, "a stroke beside the court needs the ground there")
        XCTAssertEqual(wide.inside(Point2(x: -1, y: 12)), Point2(x: -1, y: 12))
    }

    func testChartMarksAreRoundAndInside() {
        for values in [[57, 84.0], [1395, 1505], [73], [0, 100], [1404, 1405.2]] {
            let scale = ChartScale(values, limits: 0...10_000)
            XCTAssertTrue((2...4).contains(scale.marks.count), "\(values) \(scale)")
            XCTAssertTrue(scale.marks.allSatisfy(scale.domain.contains))
            XCTAssertTrue(values.allSatisfy(scale.domain.contains))
        }
        XCTAssertEqual(ChartScale([57, 84], limits: 0...100).marks, [60, 70, 80, 90])
        XCTAssertEqual(ChartScale([90, 100], limits: 0...100).domain.upperBound, 100)
    }

    func testResults() {
        let few = OutcomeTally([item(0, nil, outcome: .net), item(1, nil, outcome: .out, tVideo: nil), item(2, nil, outcome: .in), item(3, nil, outcome: .unsure), item(4, nil)])
        XCTAssertEqual([few.recorded, few.missing, few.known], [4, 1, 3])
        XCTAssertEqual(few.misses.map(\.id), ["0"], "a miss without a place in the video cannot be watched")
        XCTAssertNil(few.shareIn)
        let enough = OutcomeTally((0..<OutcomeTally.minForShare).map { item($0, nil, outcome: $0 % 3 == 0 ? .net : .in) } + [item(99, nil, outcome: .unsure)])
        XCTAssertEqual(enough.shareIn!, 2.0 / 3, accuracy: 1e-9)
    }

    func testSwingScale() {
        func rows(_ kind: StrokeKind, _ count: Int, _ speed: Double) -> [ShotRow] {
            (0..<count).map { ShotRow(eventID: "\(kind)\($0)", sessionID: "s", kind: kind, swingDPS: speed + Double($0 % 5) * 20, runMPS: nil, depthM: nil, minute: 0, outcome: nil) }
        }
        let none = SwingScale(rows(.forehand, 9, 1400) + rows(.backhand, 6, 1200))
        XCTAssertTrue(none.rows.isEmpty)
        XCTAssertEqual(none.most?.kind, .forehand)
        XCTAssertEqual(none.most?.count, 9)
        let some = SwingScale(rows(.forehand, 40, 1400) + rows(.overhead, 40, 1700) + rows(.backhand, 6, 1200))
        XCTAssertEqual(some.rows.map(\.kind), [.forehand, .overhead])
        XCTAssertTrue(some.isPartial)
        for row in some.rows {
            XCTAssertGreaterThan(some.position(row.spread.q1), 0)
            XCTAssertLessThan(some.position(row.spread.q3), 1)
        }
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
