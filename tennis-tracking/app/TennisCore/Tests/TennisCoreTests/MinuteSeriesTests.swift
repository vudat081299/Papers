import XCTest
@testable import TennisCore

final class MinuteSeriesTests: XCTestCase {
    func testCountsEachMinuteAndKeepsQuietOnes() {
        let series = MinuteSeries(minutes: 3.2, strokes: [(0.1, false), (0.9, true), (2.0, false)], marks: [2.5, 2.9])
        XCTAssertEqual(series.ticks, [.init(strokes: 2, missed: 1), .init(strokes: 0), .init(strokes: 1), .init(strokes: 0)])
        XCTAssertEqual(series.minutesPerTick, 1)
        XCTAssertEqual(series.marks, [2])
        XCTAssertEqual(series.busiest, 2)
    }

    func testLongSessionStillFitsOnce() {
        let strokes = (0..<95).map { (minute: Double($0) + 0.5, isMiss: false) }
        let series = MinuteSeries(minutes: 95, strokes: strokes)
        XCTAssertEqual(series.minutesPerTick, 2)
        XCTAssertEqual(series.ticks.count, 48)
        XCTAssertEqual(series.ticks.reduce(0) { $0 + $1.strokes }, 95)
        XCTAssertEqual(MinuteSeries(minutes: 60, strokes: []).ticks.count, 60)
        XCTAssertEqual(MinuteSeries(minutes: 61, strokes: []).ticks.count, 31)
    }

    func testPairsKeepEveryStroke() {
        let series = MinuteSeries(minutes: 5, strokes: [(0.1, false), (1.2, true), (2.0, false), (4.5, true)], marks: [0.5, 1.5, 4.1]).paired
        XCTAssertEqual(series.ticks, [.init(strokes: 2, missed: 1), .init(strokes: 1), .init(strokes: 1, missed: 1)])
        XCTAssertEqual(series.minutesPerTick, 2)
        XCTAssertEqual(series.marks, [0, 2])
        XCTAssertTrue(MinuteSeries.empty.paired.ticks.isEmpty)
    }

    func testNothingIsLostOutsideTheSession() {
        let series = MinuteSeries(minutes: 2, strokes: [(-0.2, false), (2.4, true), (.nan, false)])
        XCTAssertEqual(series.ticks, [.init(strokes: 1), .init(strokes: 1, missed: 1)])
        XCTAssertEqual(MinuteSeries(minutes: 0, strokes: []).ticks.count, 1)
    }
}
