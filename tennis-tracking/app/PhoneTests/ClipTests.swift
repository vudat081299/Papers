import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class ClipTests: XCTestCase {
    private func curve(_ points: [(Double, Double)], span: ClosedRange<Double> = 8...12) -> ClipCurve {
        ClipCurve(span: span, points: points.map { CurvePoint(time: $0.0, dps: $0.1) }, strokes: [.init(id: "a", time: 10, kind: .forehand)], subject: "a")
    }

    func testTheCurveRunsFromTheFirstToTheLastFrame() {
        let curve = curve([])
        XCTAssertEqual(curve.share(of: 8), 0)
        XCTAssertEqual(curve.share(of: 11), 0.75, accuracy: 0.001)
        XCTAssertEqual(curve.time(at: 0.75), 11, accuracy: 0.001)
        XCTAssertEqual(curve.share(of: 20), 1)
        XCTAssertEqual(curve.time(at: -1), 8)
    }

    func testTheAxisCountsFromTheStroke() {
        let ends = curve([], span: 7...11.5).ends
        XCTAssertTrue(ends.first.hasPrefix("3"), ends.first)
        XCTAssertTrue(ends.last.hasPrefix("1,5"), ends.last)
    }

    func testAMarkSitsOnThePeakOfItsStroke() {
        let curve = curve([(9, 1600), (9.9, 300), (10.1, 800), (11, 100)])
        XCTAssertEqual(curve.height(of: curve.strokes[0]), 0.5, accuracy: 0.001)
        XCTAssertLessThan(self.curve([(10, 60)]).height(of: 60), 0.2, "noise does not fill the picture")
    }

    func testTheNeedleSaysHowFarItIsFromTheStroke() {
        let curve = curve([])
        XCTAssertEqual(curve.spoken(at: 10.01), "đúng lúc đánh")
        XCTAssertEqual(curve.spoken(at: 9.7), "trước cú 0,3 giây")
        XCTAssertEqual(curve.spoken(at: 11), "sau cú 1,0 giây")
    }

    func testAWholeVideoIsShownPageByPage() {
        XCTAssertEqual(ClipCurve.page(at: 0, of: 100), 0...8)
        XCTAssertEqual(ClipCurve.page(at: 9, of: 100), 8...16)
        XCTAssertEqual(ClipCurve.page(at: 100, of: 100), 96...100)
        XCTAssertEqual(ClipCurve.page(at: 0, of: 5), 0...5)
        XCTAssertEqual(ClipCurve.page(at: 0, of: 0), 0...1)
    }

    func testWhatIsUnderTheFingersStays() {
        let size = CGSize(width: 400, height: 225)
        let point = CGPoint(x: 50, y: -20)
        let zoom = PictureZoom().pinched(by: 2, at: point, in: size)
        XCTAssertEqual(zoom.scale, 2)
        // The part of the picture that was at `point` is still there.
        XCTAssertEqual(point.x * zoom.scale + zoom.offset.width, point.x, accuracy: 0.001)
        XCTAssertEqual(point.y * zoom.scale + zoom.offset.height, point.y, accuracy: 0.001)
    }

    func testNoEdgeComesInsideTheFrame() {
        let size = CGSize(width: 400, height: 225)
        let zoom = PictureZoom().pinched(by: 2, at: .zero, in: size)
        XCTAssertEqual(zoom.moved(by: CGSize(width: 900, height: -900), in: size).offset, CGSize(width: 200, height: -112.5))
        XCTAssertEqual(zoom.pinched(by: 0.1, at: CGPoint(x: 100, y: 0), in: size), PictureZoom())
        XCTAssertEqual(PictureZoom().pinched(by: 90, at: .zero, in: size).scale, PictureZoom.largest)
        XCTAssertEqual(PictureZoom().moved(by: CGSize(width: 30, height: 0), in: size), PictureZoom())
    }

    func testChipsBreakIntoRows() {
        let sizes = [120.0, 100, 90, 300].map { CGSize(width: $0, height: 44) }
        let places = ChipRows.places(sizes, within: 240, spacing: 8)
        XCTAssertEqual(places, [CGPoint(x: 0, y: 0), CGPoint(x: 128, y: 0), CGPoint(x: 0, y: 44), CGPoint(x: 0, y: 88)])
        // Large text fills the chip up to its edge.
        let tall = [200.0, 200].map { CGSize(width: $0, height: 60) }
        XCTAssertEqual(ChipRows.places(tall, within: 240, spacing: 8), [.zero, CGPoint(x: 0, y: 68)])
    }

    func testTheSlidersOfTheTimeFilterPushEachOther() {
        var span = MinuteSpan(nil, last: 9.2)
        XCTAssertEqual(span.last, 10)
        XCTAssertNil(span.filter)
        span.to = 4
        span.from = 6
        XCTAssertEqual(span.filter, 6...6)
        span.to = 2
        XCTAssertEqual(span.filter, 2...2)
    }

    func testTimeLeftComesFromRealProgress() {
        let start = Date(timeIntervalSince1970: 0)
        var pace = AnalysisPace()
        pace.note(.running(.locate, 0.2), at: start)
        pace.note(.running(.locate, 0.3), at: start + 2)
        XCTAssertNil(pace.text, "too early to tell")
        pace.note(.running(.locate, 0.3), at: start + 30)
        XCTAssertEqual(try XCTUnwrap(pace.secondsLeft), 210, accuracy: 0.01)
        XCTAssertEqual(pace.text, "Còn khoảng 4 phút")
        pace.note(.paused, at: start + 40)
        XCTAssertEqual(pace, AnalysisPace())
    }
}
