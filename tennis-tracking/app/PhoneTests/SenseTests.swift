import CoreGraphics
import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// What is made of what the camera sees and the microphone hears.
final class SenseTests: XCTestCase {
    private static let rate = 16_000.0

    private var saving: CaptureOptions {
        var options = CaptureOptions()
        options.saves = true
        return options
    }

    // MARK: Sound

    /// A tenth of a second of quiet noise with one sharp knock at the times of `knocks`.
    private func sound(from: Double, knocks: [Double]) -> [Float] {
        (0..<Int(Self.rate / 10)).map { index in
            let time = from + Double(index) / Self.rate
            var value = 0.004 * sin(Double((index * 7919) % 6007))
            for knock in knocks where time >= knock && time < knock + 0.03 { value += 0.8 * exp(-(time - knock) * 90) * sin((time - knock) * 2 * .pi * 3_000) }
            return Float(value)
        }
    }

    private func listen(_ sense: inout SoundSense, _ tenths: Range<Int>, knocks: [Double], _ options: CaptureOptions) -> [HitListener.Hit] {
        tenths.flatMap { sense.hear(sound(from: Double($0) / 10, knocks: knocks), rate: Self.rate, at: Double($0) / 10, options) }
    }

    func testASoundWaitsForItsVerdict() throws {
        var sense = SoundSense()
        let hits = listen(&sense, 0..<60, knocks: [3], saving)
        XCTAssertEqual(hits.map(\.t), [3], accuracy: 0.02)
        let hit = try XCTUnwrap(hits.first)
        XCTAssertEqual(try XCTUnwrap(sense.heard).upperBound, 3, accuracy: 0.02, "nothing after it is known yet")
        XCTAssertEqual(sense.overdue(), [])
        XCTAssertTrue(sense.close(hit))
        XCTAssertFalse(sense.close(hit))
        XCTAssertGreaterThan(try XCTUnwrap(sense.heard).upperBound, 4)
        _ = listen(&sense, 60..<100, knocks: [7], saving)
        XCTAssertEqual(sense.overdue().map(\.t), [], accuracy: 0.02)
        _ = listen(&sense, 100..<110, knocks: [], saving)
        XCTAssertEqual(sense.overdue().map(\.t), [7], accuracy: 0.02)
    }

    func testTheClassifierGetsTheSoundAroundTheHit() throws {
        var sense = SoundSense()
        var clip: [Float] = []
        for tenth in 0..<60 {
            for hit in listen(&sense, tenth..<tenth + 1, knocks: [3], saving) { clip = sense.clip(around: hit).samples }
        }
        XCTAssertGreaterThanOrEqual(Double(clip.count), Self.rate, "a whole second")
        let loudest = try XCTUnwrap(clip.indices.max { abs(clip[$0]) < abs(clip[$1]) })
        XCTAssertEqual(Double(loudest) / Double(clip.count), 0.5, accuracy: 0.05)
    }

    func testABreakIsNotHeard() throws {
        var sense = SoundSense()
        XCTAssertNil(sense.heard)
        _ = listen(&sense, 0..<50, knocks: [], saving)
        XCTAssertEqual(try XCTUnwrap(sense.heard).lowerBound, 0)
        // A microphone taken away by a call delivers zeros.
        for tenth in 50..<80 { _ = sense.hear([Float](repeating: 0, count: 1_600), rate: Self.rate, at: Double(tenth) / 10, saving) }
        XCTAssertLessThanOrEqual(try XCTUnwrap(sense.heard).upperBound, 5)
        _ = listen(&sense, 80..<120, knocks: [], saving)
        XCTAssertEqual(try XCTUnwrap(sense.heard).lowerBound, 8)
    }

    /// The phone slept in a pause, so the clock of that film ran ahead; the next session is back on the plain one.
    func testAClockThatJumpsBackLeavesNobodyDeaf() throws {
        var sense = SoundSense()
        _ = listen(&sense, 6_000..<6_100, knocks: [605], saving)
        XCTAssertEqual(listen(&sense, 0..<60, knocks: [3], saving).map(\.t), [3], accuracy: 0.02)
        XCTAssertLessThanOrEqual(try XCTUnwrap(sense.heard).upperBound, 6)
    }

    func testTheSettingsCountAtOnce() {
        var sense = SoundSense()
        var options = saving
        options.minLoudness = -1
        XCTAssertEqual(listen(&sense, 0..<60, knocks: [3], options), [], "not loud enough")
        XCTAssertNotNil(sense.level)
        options.minLoudness = -60
        XCTAssertEqual(listen(&sense, 60..<120, knocks: [9], options).map(\.t), [9], accuracy: 0.02)
    }

    func testWhatCountsAsABall() {
        let hit = HitListener.Hit(t: 3, loudness: -20)
        var options = saving
        XCTAssertTrue(CourtSound(hit, confidence: 0.5, options).isBall)
        XCTAssertFalse(CourtSound(hit, confidence: 0.49, options).isBall)
        XCTAssertTrue(CourtSound(hit, confidence: nil, options).isBall, "the classifier failed: pictures are kept")
        XCTAssertEqual(SenseNews.sound(CourtSound(hit, confidence: 0.1, options)).signs, [BallSign(t: 3, source: .sound, isSure: false)])
        options.onlyTennisSounds = false
        XCTAssertTrue(CourtSound(hit, confidence: 0.1, options).isBall)
    }

    // MARK: Picture

    /// 100 pixels a metre, the court from (480, 100) to (1577, 2477): it is seen from straight above.
    private let court = CalibrationRecord(validFrom: 0, imageWidth: 2_000, imageHeight: 2_600, points: [], homography: [0, -0.01, 24.77, 0.01, 0, -4.8, 0, 0, 1], rmsM: 0)

    /// Six points across the picture; `height` at each share of the way.
    private func flight(from x: Double = 0.3, way: Double = 0.2, height: (Double) -> Double = { 0.4 + 0.1 * $0 * $0 }) -> [CGPoint] {
        (0..<6).map { CGPoint(x: x + way * Double($0) / 5, y: height(Double($0) / 5)) }
    }

    private func verdict(_ points: [CGPoint], confidence: Float = 0.9, seconds: Double = 0.2) throws -> BallPath.Verdict {
        try XCTUnwrap(BallPath(court)).verdicts([(points, confidence, seconds)])[0]
    }

    func testOnlyWhatFliesLikeABallOverTheCourtIsOne() throws {
        XCTAssertNil(BallPath(nil), "without lines nothing is looked for")
        XCTAssertEqual(try verdict(flight()), .ball)
        XCTAssertEqual(try verdict(flight().reversed()), .ball, "from right to left")
        XCTAssertEqual(try verdict(flight { 0.4 + 0.4 * ($0 - 0.5) * ($0 - 0.5) }), .ball, "up and down again")
        XCTAssertEqual(try verdict((0..<6).map { CGPoint(x: 0.5, y: 0.1 + 0.06 * Double($0)) }), .ball, "straight down")
        XCTAssertEqual(try verdict(flight(), confidence: 0.3), .unsure)
        XCTAssertEqual(try verdict(flight(way: 0.01) { _ in 0.4 }), .short)
        XCTAssertEqual(try verdict(flight(), seconds: 3), .slow, "somebody walks")
        XCTAssertEqual(try verdict(flight { 0.5 - 0.4 * ($0 - 0.5) * ($0 - 0.5) }), .lifted, "an arm that swings")
        XCTAssertEqual(try verdict(flight(from: 0.02)), .outside)
        let steps = [0, 1, 2, 3, 4, 5].map { CGPoint(x: 0.3 + 0.04 * $0, y: Int($0) % 2 == 0 ? 0.4 : 0.44) }
        XCTAssertEqual(try verdict(steps), .jerky)
        XCTAssertEqual(try verdict([0.3, 0.4, 0.5, 0.47, 0.44, 0.42].map { CGPoint(x: $0, y: 0.4) }), .jerky, "it turns back")
    }

    /// Pictures are left out while the finder is busy, so the steps are not alike.
    func testALostPictureDoesNotSpoilAFlight() throws {
        var points = (0..<9).map { CGPoint(x: 0.3 + 0.03 * Double($0), y: 0.4 + 0.002 * Double($0 * $0)) }
        points.removeSubrange(3...4)
        XCTAssertEqual(try verdict(points, seconds: 0.3), .ball)
    }

    func testManyAtOnceAreThePhoneThatMoves() throws {
        let path = try XCTUnwrap(BallPath(court))
        let one = (points: flight(), confidence: Float(0.9), seconds: 0.2), slow = (points: flight(), confidence: Float(0.9), seconds: 3.0)
        XCTAssertEqual(path.verdicts([one, slow, one]), [.ball, .slow, .ball])
        XCTAssertEqual(path.verdicts([one, slow, one, one]), [.shake, .slow, .shake, .shake])
    }

    func testTheLogCountsEveryFlightOnce() {
        var tally = FlightTally()
        let (ball, other) = (UUID(), UUID())
        tally.add(.short, of: ball)
        tally.add(.ball, of: ball)
        tally.add(.slow, of: ball)
        tally.add(.lifted, of: other)
        XCTAssertNil(tally.line(at: 100))
        XCTAssertNil(tally.line(at: 129))
        XCTAssertEqual(tally.line(at: 130), "flights: 1 ball, 1 lifted")
        XCTAssertNil(tally.line(at: 161), "nothing flew")
        tally.add(.slow, of: other)
        XCTAssertEqual(tally.line(at: 5), "flights: 0 ball, 1 slow", "the clock of another session")
    }

    func testThePanelSaysWhyNoBallIsLookedFor() {
        func text(_ pause: BallPause?) -> String? {
            var report = SenseReport(now: 10)
            report.ballPause = pause
            return SenseState(options: saving, report: report).rows.first { $0.title == "Hình" }?.text
        }
        XCTAssertEqual([text(.noLines), text(.moving), text(nil)], ["Cần đánh dấu vạch sân", "Máy đang rung, tạm nghỉ", "Không thấy bóng"])
    }

    // MARK: The panel

    func testTheBoardTellsWhatIsNew() throws {
        var board = SenseBoard(saving)
        let hit = HitListener.Hit(t: 3, loudness: -20)
        XCTAssertEqual(board.take(.sound(CourtSound(hit, confidence: 0.87, saving))), ["sign: sound at 3.0, -20 dB, tennis 0.87"])
        XCTAssertEqual(board.take(.sound(CourtSound(.init(t: 4, loudness: -30), confidence: 0.1, saving))), ["no ball: sound at 4.0, -30 dB, tennis 0.1"])
        let swings = SenseNews.swings(RecentSwings([3.5], until: 5))
        XCTAssertEqual(board.take(swings).count, 1)
        XCTAssertEqual(board.take(swings), [], "told again")
        let first = try XCTUnwrap(board.see(at: 5, level: -40))
        XCTAssertEqual(first.line, "play begins at 5.0")
        XCTAssertEqual(first.report.playingBy, [.sound, .watch])
        XCTAssertNil(board.see(at: 5.1, level: -40), "twice a second is enough")
        XCTAssertNil(try XCTUnwrap(board.see(at: 6, level: -40)).line)
        let last = try XCTUnwrap(board.see(at: 9, level: -40))
        XCTAssertEqual(last.line, "play is over at 9.0")
        XCTAssertEqual(last.report.playingBy, [])
    }

    /// Every picture from `range`, as the camera delivers them.
    private func film(_ board: inout SenseBoard, _ range: Range<Int>, perSecond: Int = 60, stored: Int? = nil, seemsEmpty: Bool = false, thinsRests: Bool = true,
                      listens: Bool = true) -> FilmRate? {
        var rate: FilmRate?
        for picture in range.lowerBound * perSecond..<range.upperBound * perSecond {
            let time = Double(picture) / Double(perSecond)
            if listens { _ = board.take(.heard(time...time)) }
            rate = board.see(at: time, level: nil, seemsEmpty: seemsEmpty, thinsRests: thinsRests)?.report.rate ?? rate
            if picture % perSecond < stored ?? perSecond { board.store(at: time) }
        }
        return rate
    }

    func testTheScreenSaysHowManyPicturesAreStored() {
        var board = SenseBoard(saving)
        XCTAssertEqual(film(&board, 0..<50), FilmRate(saved: 60, wanted: 60), "the first minute is kept whole")
        XCTAssertEqual(film(&board, 50..<70), FilmRate(saved: 2, wanted: 60, reason: .rest))
        _ = board.take(.sound(CourtSound(.init(t: 70, loudness: -20), confidence: 0.9, saving)))
        XCTAssertEqual(film(&board, 70..<74), FilmRate(saved: 60, wanted: 60), "a ball, and the seconds kept after it")
        XCTAssertEqual(film(&board, 74..<80, thinsRests: false), FilmRate(saved: 60, wanted: 60), "a trial, or nothing is left out")
        XCTAssertEqual(film(&board, 80..<90, perSecond: 2, seemsEmpty: true), FilmRate(saved: 2, wanted: 60, reason: .emptyCourt))
        XCTAssertEqual(film(&board, 90..<92, thinsRests: false), FilmRate(saved: 60, wanted: 60), "the camera has just sped up")
        XCTAssertEqual(film(&board, 92..<94, perSecond: 30, thinsRests: false)?.reason, nil, "a hitch says nothing yet")
        XCTAssertEqual(film(&board, 94..<100, perSecond: 30, thinsRests: false), FilmRate(saved: 30, wanted: 60, reason: .slowPhone))
        XCTAssertEqual(film(&board, 100..<110, stored: 30, thinsRests: false)?.reason, .slowPhone, "the camera keeps up, the film does not")
    }

    func testEveryPartOfTheFilmBeginsWithAWholeMinute() {
        var board = SenseBoard(saving)
        XCTAssertEqual(film(&board, 0..<80)?.reason, .rest)
        board.newPart()
        XCTAssertEqual(film(&board, 100..<150), FilmRate(saved: 60, wanted: 60))
        XCTAssertEqual(film(&board, 150..<170)?.reason, .rest)
        XCTAssertEqual(film(&board, 170..<200, listens: false), FilmRate(saved: 60, wanted: 60), "nobody can tell, so nothing is left out")
    }

    func testAnEmptyCourtInARestStoresTheFewerOfTheTwo() {
        var options = saving
        (options.emptyFPS, options.restFPS) = (5, 2)
        var board = SenseBoard(options)
        XCTAssertEqual(film(&board, 0..<40, perSecond: 5, seemsEmpty: true)?.saved, 5)
        XCTAssertEqual(film(&board, 40..<70, perSecond: 5, seemsEmpty: true), FilmRate(saved: 2, wanted: 60, reason: .emptyCourt))
    }

    func testTheRateInWords() {
        let whole = FilmRate(saved: 60, wanted: 60)
        XCTAssertEqual([whole.title, whole.detail], ["Đang lưu 60 hình/giây", "Bạn cài: 60"])
        XCTAssertEqual(FilmRate(saved: 2, wanted: 60, reason: .emptyCourt).detail, "Bạn cài: 60 · đang giảm vì sân trống")
        XCTAssertEqual(FilmRate(saved: 2, wanted: 30, reason: .rest).detail, "Bạn cài: 30 · đang giảm vì nghỉ")
        XCTAssertEqual(FilmRate(saved: 41, wanted: 60, reason: .slowPhone).detail, "Bạn cài: 60 · máy không kịp")
    }

    func testASoundThatIsSwitchedOffIsNoSign() throws {
        var options = saving
        options.usesSound = false
        var board = SenseBoard(options)
        XCTAssertEqual(board.take(.sound(CourtSound(.init(t: 3, loudness: -20), confidence: 0.9, options))), [])
        XCTAssertEqual(try XCTUnwrap(board.see(at: 3, level: -40)).report.playingBy, [])
        XCTAssertEqual(board.take(.swings(RecentSwings([3.5], until: 5))), ["sign: watch at 3.5"])
    }

    func testThePanelOnlyShowsWhatRuns() {
        var report = SenseReport(now: 10)
        report.people = [CGRect(x: 0.1, y: 0.1, width: 0.1, height: 0.3)]
        report.lookedAt = 7
        report.framesPerSecond = 60
        func state(_ options: CaptureOptions, isFilming: Bool = false) -> SenseState { SenseState(options: options, isFilming: isFilming, report: report) }
        let off = state(CaptureOptions())
        XCTAssertTrue(off.isOff)
        XCTAssertEqual(off.rows, [])
        XCTAssertEqual(off.boxes, [])
        XCTAssertNil(off.shortLine)
        XCTAssertEqual(state(saving).rows.map(\.title), ["Người", "Tiếng", "Hình", "Watch", "Trạng thái", "Camera"])
        XCTAssertEqual(state(saving).rows[0].text, "1 người · 3 giây trước")
        XCTAssertEqual(state(saving).rows[3].text, "Chưa ghi")
        XCTAssertEqual(state(saving).shortLine, "Đang nghỉ, có người")
        var options = saving
        options.slowsEmptyCourt = false
        options.usesSound = false
        options.usesWatch = false
        XCTAssertEqual(state(options).rows.map(\.title), ["Hình", "Trạng thái", "Camera"])
        report.seemsEmpty = true
        XCTAssertEqual(state(saving).rows.last?.text, "60 hình/giây · sân trống, khi quay còn 2")
        XCTAssertEqual(state(saving, isFilming: true).rows.last?.text, "60 hình/giây · sân trống")
        report.backlog = FilmBacklog(seconds: 95, bytes: 140_000_000)
        XCTAssertEqual(state(saving, isFilming: true).rows.last?.title, "Chờ ghi")
        XCTAssertTrue(state(saving, isFilming: true).rows.last?.text.hasPrefix("2 phút · ") == true)
        report.people = nil
        XCTAssertEqual(state(saving).rows[0].text, "Không tìm được")
    }
}

private func XCTAssertEqual(_ a: [Double], _ b: [Double], accuracy: Double, line: UInt = #line) {
    XCTAssertEqual(a.count, b.count, line: line)
    for (one, other) in zip(a, b) { XCTAssertEqual(one, other, accuracy: accuracy, line: line) }
}
