import Foundation
import TennisCore
import XCTest
@testable import PhoneLogic

/// A phone that was moved, or only seemed to be, through the whole analysis.
final class MovedPipelineTests: XCTestCase {
    private let start = SessionFixture.videoStart

    override func tearDown() { FakeMedia.reset() }

    private static func wearer(_ time: Double) -> Point2 { Point2(x: 1.5 + sin(time / 3), y: 4) }

    private func filmed(calibrated: Bool = true) async throws -> SessionFixture {
        let fixture = try SessionFixture()
        try await fixture.send()
        try await fixture.addVideo(calibrated: calibrated)
        try await fixture.repository.updateWork(fixture.id) { $0.wearer = [.init(tVideo: start, position: Self.wearer(0))] }
        FakeMedia.sounds.claps = [2.0, 149].map { (t: Double) -> [Double] in [start + t, start + t + 0.5, start + t + 1.7] }
        FakeMedia.people = { time in
            let foot = SessionFixture.camera().toImage(Self.wearer(time))
            return [CGRect(x: foot.x - 30, y: foot.y - 160, width: 60, height: 160)]
        }
        return fixture
    }

    private func positions(_ fixture: SessionFixture) async throws -> [PositionRecord] {
        let state = try await AnalysisPipeline(repository: fixture.repository).run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .done)
        return try await fixture.repository.bundle(fixture.id).positions
    }

    private func alarm(_ fixture: SessionFixture, from: Double, settled: Double) async throws {
        try await fixture.repository.forgetLines(from: start + from, settled: start + settled, because: CalibrationRecord.moved, session: fixture.id)
    }

    func testAFalseAlarmTakenBackChangesNoPosition() async throws {
        let expected = try await positions(filmed())
        XCTAssertGreaterThan(expected.count, 100)

        // While filming: two alarms, then "Vạch vẫn khớp".
        let filming = try await filmed()
        try await alarm(filming, from: 50, settled: 55)
        try await alarm(filming, from: 90, settled: 92)
        try await filming.repository.keepLines(at: start + 100, session: filming.id)
        let kept = try await positions(filming)
        XCTAssertEqual(kept, expected)

        // On the video, after the places were left open.
        let later = try await filmed()
        try await alarm(later, from: 50, settled: 55)
        let open = try await positions(later)
        XCTAssertFalse(open.contains { $0.tVideo >= start + 50 })
        let unmarked = try await later.repository.bundle(later.id).unmarkedAt
        try await later.repository.keepLines(at: XCTUnwrap(unmarked), session: later.id)
        try await later.repository.updateWork(later.id) { $0.wearer.append(.init(tVideo: self.start + 50, position: Self.wearer(50))) }
        let restored = try await positions(later)
        XCTAssertEqual(restored.filter { $0.tVideo < start + 50 }, expected.filter { $0.tVideo < start + 50 })
        XCTAssertEqual(restored.last?.tVideo, expected.last?.tVideo)
        let bundle = try await later.repository.bundle(later.id)
        XCTAssertNil(bundle.unmarkedAt)
    }

    func testKeepingLinesThatNobodyDoubtsIsRefused() async throws {
        let fixture = try await filmed()
        do {
            try await fixture.repository.keepLines(at: start + 10, session: fixture.id)
            XCTFail("there is nothing to take back")
        } catch {}
        let bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertEqual(bundle.calibrations.count, 1)
    }

    /// Filmed without lines, moved, and marked at home: both places are asked for.
    func testAMoveBeforeAnyLinesAsksTwice() async throws {
        let fixture = try await filmed(calibrated: false)
        try await alarm(fixture, from: 50, settled: 55)
        var lines = SessionFixture.calibration()
        lines.validFrom = start + 60
        try await fixture.repository.recalibrate(lines, session: fixture.id)
        var bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertEqual(bundle.unmarkedAt, start, "the place before the move is still unknown")
        XCTAssertNil(bundle.calibration(at: start + 20))
        XCTAssertNotNil(bundle.calibration(at: start + 56))
        lines.validFrom = start + 10
        try await fixture.repository.recalibrate(lines, session: fixture.id)
        bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertNil(bundle.unmarkedAt)
        XCTAssertNotNil(bundle.calibration(at: start))
        XCTAssertNil(bundle.calibration(at: start + 52), "while it was moved, no lines hold")
    }
}
