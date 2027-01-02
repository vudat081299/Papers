import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

final class StrokeFactsTests: XCTestCase {
    private func stroke(_ id: Int = 0, kind: StrokeKind = .forehand, run: Double? = 1, depth: Double? = 1, swing: Double? = 1500, outcome: ShotOutcome? = .in) -> StrokeItem {
        StrokeItem(id: "\(id)", tWatch: Double(id), kind: kind, peakDPS: swing, minute: 0.5, outcome: outcome, depth: depth, runMPS: run,
                   isCorrected: false)
    }

    /// Thirty forehands: running 0…2.9 m/s, 0…2.9 m behind the baseline, turning the wrist at 1000…1290 °/s.
    private var usual: [StrokeItem] { (0..<30).map { stroke($0, run: Double($0) / 10, depth: Double($0) / 10, swing: 1000 + Double($0) * 10) } }

    func testTheUsualRangeIsTheMiddleHalf() throws {
        let range = try XCTUnwrap(UsualRange((0...40).map(Double.init)))
        XCTAssertEqual(range.middle, 10...30)
        XCTAssertEqual([9.9, 10, 30, 30.1].map(range.place), [.below, .inside, .inside, .above])
        XCTAssertNil(UsualRange([Double](repeating: 1, count: TennisConfig.swingMinStrokes - 1)), "too few to call anything usual")
    }

    func testTheBandAndTheDotStayInsideThePicture() throws {
        let range = try XCTUnwrap(UsualRange((0...40).map(Double.init)))
        let inside = range.picture(of: 20)
        XCTAssertEqual(inside.dot, 0.5, accuracy: 0.001)
        XCTAssertEqual(inside.band.lowerBound, (10.0 - 2) / 36, accuracy: 0.001)
        let wild = range.picture(of: 202)
        XCTAssertEqual(wild.dot, 1)
        XCTAssertLessThan(wild.band.upperBound, 0.2, "the picture makes room for it")
        let alike = try XCTUnwrap(UsualRange([Double](repeating: 5, count: 40)))
        XCTAssertEqual(alike.picture(of: 5), UsualRange.Picture(band: 0...1, dot: 0.5))
        XCTAssertEqual(alike.place(of: 5), .inside)
    }

    func testAStrokeStandsNextToItsOwnKind() {
        let others = (100..<140).map { stroke($0, kind: .backhand, run: 9, depth: 9, swing: 3000) }
        let facts = StrokeFacts(stroke(run: 2.8, depth: 1.5, swing: 1005), among: usual + others)
        XCTAssertEqual(facts.facts.map(\.value), ["2,8", "1,5", "1.005"])
        XCTAssertEqual(facts.facts.map(\.remark), ["nhanh hơn hay gặp", "như hay gặp", "chậm hơn hay gặp"])
        XCTAssertTrue(facts.facts.allSatisfy { $0.usual != nil })
        XCTAssertTrue(facts.legend.contains("chưa chắc là lý do hỏng"))
    }

    func testTheSpeedStandsNextToItsGroup() {
        let slices = (100..<140).map { stroke($0, swing: 600) }
        let own = stroke(run: 2.8, depth: 1.5, swing: 1150), all = usual + slices
        XCTAssertEqual(StrokeFacts(own, among: all).facts.last?.remark, "nhanh hơn hay gặp")
        let facts = StrokeFacts(own, among: all, peers: Set(usual.map(\.id)))
        XCTAssertEqual(facts.facts.last?.remark, "như hay gặp")
        XCTAssertEqual(facts.facts[0], StrokeFacts(own, among: all).facts[0], "how the wrist goes says nothing about running")
        XCTAssertTrue(facts.legend.contains("cùng kiểu"))
    }

    func testTheHeartRateStandsNextToTheOthers() {
        let beating = usual.enumerated().map { index, item in
            var item = item
            item.bpm = 120 + index
            return item
        }
        var own = stroke()
        own.bpm = 149
        XCTAssertEqual(StrokeFacts(own, among: beating).facts.last?.value, "149")
        XCTAssertEqual(StrokeFacts(own, among: beating).facts.last?.remark, "cao hơn hay gặp")
        XCTAssertEqual(StrokeFacts(stroke(), among: beating).facts.last?.value, "–")
        XCTAssertFalse(StrokeFacts(stroke(), among: usual).facts.contains { $0.name == "Nhịp tim" }, "nothing measured it")
    }

    func testTooFewStrokesShowOnlyTheNumbers() {
        let facts = StrokeFacts(stroke(), among: Array(usual.prefix(12)))
        XCTAssertEqual(facts.facts.map(\.remark), ["", "", ""])
        XCTAssertTrue(facts.facts.allSatisfy { $0.usual == nil })
        XCTAssertTrue(facts.legend.contains("Buổi này có 12"))
    }

    func testTheRunningSpeedWaitsForTheResult() throws {
        let run = try XCTUnwrap(StrokeFacts(stroke(run: 2.8, outcome: nil), among: usual).facts.first)
        XCTAssertEqual(run.value, "?")
        XCTAssertNil(run.usual)
        XCTAssertEqual(StrokeFacts(stroke(run: 2.8), among: usual).facts.first?.value, "2,8")
    }

    /// Nothing can be judged or named there, so nothing is held back and nothing is asked for.
    func testACopyOfTheWebAsksForNothing() {
        let facts = StrokeFacts(stroke(run: 2.8, outcome: nil), among: usual, isReadOnly: true)
        XCTAssertEqual(facts.facts.first?.value, "2,8")
        XCTAssertEqual(StrokeFacts(stroke(kind: .unknown), among: usual, isReadOnly: true).legend, CopyWords.unnamedStroke)
        XCTAssertEqual(StrokeFacts(stroke(kind: .unknown), among: usual).legend, "Chọn loại cú để so với các cú cùng loại.")
    }

    func testWhatWasNotMeasuredIsNotShown() {
        XCTAssertEqual(StrokeFacts(stroke(depth: nil), among: usual).facts.map(\.name), ["Chỗ đứng", "Tốc độ vung"], "no place, no running speed")
        XCTAssertEqual(StrokeFacts(stroke(swing: nil), among: usual).facts.map(\.name), ["Tốc độ chạy", "Sau vạch cuối"], "the Watch was on the other wrist")
        let unnamed = StrokeFacts(stroke(kind: .unknown), among: usual)
        XCTAssertTrue(unnamed.facts.allSatisfy { $0.usual == nil })
        var far = stroke(run: 2)
        far.isFar = true
        XCTAssertEqual(StrokeFacts(far, among: usual).facts.first?.value, "–")
    }
}

final class PictureFocusTests: XCTestCase {
    private let calibration = SessionFixture.calibration()
    /// Behind the middle of the baseline.
    private let place = Point2(x: -1, y: 5)

    func testThePlayerStandsInsideTheFocus() throws {
        let focus = try XCTUnwrap(PictureFocus.player(at: [place], seenBy: calibration))
        let homography = try XCTUnwrap(Homography(m: calibration.homography))
        let feet = homography.toImage(place)
        XCTAssertTrue(focus.box.contains(CGPoint(x: feet.x / 1920, y: feet.y / 1080)))
        XCTAssertGreaterThan(feet.y / 1080 - focus.box.minY, focus.box.maxY - feet.y / 1080, "a player is above their feet")
    }

    func testWithoutAGoodPlaceThePictureStaysWhole() {
        XCTAssertNil(PictureFocus.player(at: [], seenBy: calibration))
        XCTAssertNil(PictureFocus.player(at: [Point2(x: -1, y: -30)], seenBy: calibration), "outside the picture")
        XCTAssertNil(PictureFocus.player(at: [Point2(x: 0, y: 0), Point2(x: 0, y: 11)], seenBy: calibration), "ran across the whole court")
    }

    func testTheBallLandsOnTheOtherSide() throws {
        let focus = try XCTUnwrap(PictureFocus.landing(isPlayerFar: false, seenBy: calibration))
        XCTAssertLessThan(focus.box.midY, 0.6)
        XCTAssertNotEqual(PictureFocus.landing(isPlayerFar: true, seenBy: calibration), focus)
    }

    func testAFocusFillsATallFrame() {
        let size = CGSize(width: 381, height: 452)
        let focus = PictureFocus(box: CGRect(x: 0.2, y: 0.3, width: 0.4, height: 0.5))
        let zoom = PictureFraming.close.zoom(on: focus, in: size)
        let picture = CGSize(width: 381 * zoom.scale, height: 381 * 9 / 16 * zoom.scale)
        XCTAssertGreaterThanOrEqual(picture.height, size.height - 0.01, "no empty ground above and below")
        XCTAssertLessThanOrEqual(abs(zoom.offset.width), (picture.width - size.width) / 2 + 0.01)
        XCTAssertEqual(PictureFraming.whole.zoom(on: focus, in: size), PictureZoom())
        XCTAssertEqual(PictureFraming.close.zoom(on: nil, in: size).scale, PictureZoom.doubleTap)
        XCTAssertEqual(PictureFraming(PictureZoom()), .whole)
    }
}
