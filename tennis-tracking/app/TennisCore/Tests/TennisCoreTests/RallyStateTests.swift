import XCTest
@testable import TennisCore

final class RallyStateTests: XCTestCase {
    private func rally(_ signs: [BallSign], _ change: (inout CaptureOptions) -> Void = { _ in }) -> RallyState {
        var options = CaptureOptions()
        change(&options)
        var rally = RallyState(options)
        for sign in signs.shuffled() { rally.add(sign) }
        return rally
    }

    private func sounds(_ times: Double...) -> [BallSign] { times.map { BallSign(t: $0, source: .sound) } }

    func testSignsCloseTogetherAreOnePlay() {
        let rally = rally(sounds(100, 102, 104))
        XCTAssertFalse(!rally.playing(at: 99).isEmpty)
        XCTAssertTrue(stride(from: 100.0, through: 109, by: 0.5).allSatisfy { rally.playing(at: $0) == [.sound] })
        XCTAssertFalse(!rally.playing(at: 109.1).isEmpty, "nothing for more than five seconds")
        XCTAssertFalse(rally.needs(90...94.9))
        XCTAssertTrue(rally.needs(94...95.1), "five seconds before the first sign")
        XCTAssertTrue(rally.needs(108.9...110), "and after the last one")
        XCTAssertFalse(rally.needs(109.1...120))
    }

    /// Signs eight seconds apart may be one play, longer than the margins on both sides reach.
    func testThereIsNoHoleInsideAPlay() {
        let rally = rally(sounds(100, 108)) { ($0.playEndS, $0.marginS) = (8, 3) }
        XCTAssertTrue(rally.needs(104...104))
        let two = self.rally(sounds(100, 108)) { ($0.playEndS, $0.marginS) = (5, 3) }
        XCTAssertFalse(two.needs(104...104))
    }

    func testTwoSignsHaveToBeTwoHits() {
        func isPlay(_ signs: [BallSign]) -> Bool { rally(signs) { $0.minSigns = 2 }.needs(100...100) }
        XCTAssertFalse(isPlay(sounds(100)))
        XCTAssertTrue(isPlay(sounds(100, 102)))
        XCTAssertFalse(isPlay(sounds(100, 105.1)), "too far apart")
        XCTAssertFalse(isPlay(sounds(100) + [BallSign(t: 100.7, source: .watch)]), "the sound and the swing of one hit")
        XCTAssertTrue(isPlay(sounds(100) + [BallSign(t: 101.5, source: .watch)]))
        XCTAssertTrue(rally([BallSign(t: 100, source: .watch)]).needs(100...100), "one is enough unless the player wants two")
    }

    func testASwingToldAgainCountsOnce() {
        var rally = RallyState(CaptureOptions())
        XCTAssertTrue(rally.add(BallSign(t: 100, source: .watch)))
        XCTAssertFalse(rally.add(BallSign(t: 100.004, source: .watch)))
        XCTAssertTrue(rally.add(BallSign(t: 100, source: .sound)))
        rally.forget(before: 100.001)
        XCTAssertEqual(rally.signs, [])
    }

    func testAnUnsureSoundKeepsItsPicturesButIsNoPlay() {
        let unsure = [BallSign(t: 100, source: .sound, isSure: false)]
        XCTAssertFalse(rally(unsure).playing(at: 100) == [.sound])
        XCTAssertTrue(rally(unsure).needs(104...106))
        XCTAssertFalse(rally(unsure) { $0.keepsUnsureSounds = false }.needs(100...100))
    }
}
