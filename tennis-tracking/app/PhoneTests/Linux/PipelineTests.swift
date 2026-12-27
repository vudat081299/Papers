import Foundation
import TennisCore
import XCTest
@testable import PhoneLogic

/// The whole analysis on a made-up session. Linux only: it needs the fake video, sound and person detector.
final class PipelineTests: XCTestCase {
    private func box(_ place: Point2) -> CGRect {
        let foot = SessionFixture.camera().toImage(place)
        return CGRect(x: foot.x - 30, y: foot.y - 160, width: 60, height: 160)
    }

    @Sendable private static func wearer(_ t: Double) -> Point2 { Point2(x: 1.5 + sin(t / 3) * 1.5, y: 4 + cos(t / 4) * 2) }

    func testWholeAnalysis() async throws {
        let fixture = try SessionFixture()
        let (repository, id) = (fixture.repository, fixture.id)
        let start = SessionFixture.videoStart
        try await fixture.send()
        try await fixture.addVideo()
        FakeMedia.sounds.claps = [[start + 33, start + 33.4, start + 34.5]]
        for clap in [3.0, 70, 150] { FakeMedia.sounds.claps.append([start + clap - 1, start + clap - 0.5, start + clap + 0.7]) }
        // The wearer leaves the picture for 8 s, and for good at 90 s; the other player stays.
        let other = box(Point2(x: 22, y: 5))
        FakeMedia.people = { t in (t > 40 && t < 48) || t > 90 ? [other] : [self.box(Self.wearer(t)), other] }

        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.state(id)
        XCTAssertEqual(state, .queued)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .needsWearer(start))
        state = try await pipeline.state(id)
        XCTAssertEqual(state, .needsWearer(start))
        var bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.sync?.status, .ok)
        XCTAssertEqual(bundle.sync!.toVideo(5010), start + 9, accuracy: 0.02)
        XCTAssertEqual(bundle.events.count, SessionFixture.strokeTimes.count)
        XCTAssertTrue(bundle.events.allSatisfy { $0.kind == .unknown })

        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start, position: Self.wearer(0))] }
        state = try await pipeline.run(id) { _, _ in }
        guard case .needsWearer(let again) = state else { return XCTFail("\(state)") }
        XCTAssertEqual(again, start + 150, accuracy: 1.1)
        try await repository.updateWork(id) { $0.wearer.append(.init(tVideo: again, position: nil)) }
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)

        bundle = try await repository.bundle(id)
        let seen = bundle.positions.filter(\.seen)
        for record in seen { XCTAssertLessThan(record.point!.distance(to: Self.wearer(record.tVideo - start)), 0.3) }
        XCTAssertTrue(seen.contains { $0.tVideo > start + 49 })
        XCTAssertFalse(seen.contains { $0.tVideo > start + 41 && $0.tVideo < start + 47 })
        XCTAssertEqual(bundle.positions.map(\.tVideo), bundle.positions.map(\.tVideo).sorted())

        // Ids survive a new analysis.
        let ids = bundle.events.map(\.eventID)
        try FileManager.default.removeItem(at: repository.folder(id).appendingPathComponent(SessionStore.File.sync))
        _ = try await pipeline.run(id) { _, _ in }
        bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.events.map(\.eventID), ids)

        let items = StrokeItem.build(bundle, rows: bundle.rows)
        XCTAssertEqual(items.count, ids.count)
        XCTAssertEqual(items[0].place!.distance(to: Self.wearer(items[0].tVideo! - start)), 0, accuracy: 0.3)
        let map = HeatMap(items)
        XCTAssertEqual(map.counts.values.reduce(0, +) + map.withoutPlace, items.count)
        XCTAssertEqual(map.withoutPlace, items.filter { $0.depth == nil }.count)

        // Labels and results sit beside the model's file.
        _ = try await repository.saveLabel(StrokeLabel(eventID: ids[0], tWatch: 5010, kind: .none, deleted: true, author: "player"), session: id)
        _ = try await repository.saveLabel(StrokeLabel(eventID: "mine", tWatch: 5025.02, kind: .backhand, author: "player"), session: id)
        let outcomes = try await repository.saveOutcome(.in, eventID: ids[1], tWatch: 5015, session: id)
        XCTAssertEqual(outcomes.map(\.tWatch), [5015])
        bundle = try await repository.bundle(id)
        let edited = StrokeItem.build(bundle, rows: bundle.rows)
        XCTAssertEqual(StrokeItem.rejected(bundle).map(\.id), [ids[0]])
        XCTAssertGreaterThan(edited.first { $0.id == "mine" }?.peakDPS ?? 0, 800)
        XCTAssertEqual(StrokeFilter(kinds: [.backhand]).apply(edited).map(\.id), ["mine"])
        XCTAssertEqual(StrokeFilter(results: [.recorded(.in)]).apply(edited).map(\.id), [ids[1]])
        let work = await repository.work(id)
        XCTAssertNotNil(work.manualPeaks["mine"])
    }

    func testFailedSyncKeepsStrokesWithoutVideo() async throws {
        let fixture = try SessionFixture(claps: false)
        try await fixture.send()
        try await fixture.addVideo(calibrated: false)
        FakeMedia.sounds = .init()
        let pipeline = AnalysisPipeline(repository: fixture.repository)
        var state = try await pipeline.run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .blocked(AnalysisPipeline.message(for: .noVideoSound)))
        state = try await pipeline.state(fixture.id)
        XCTAssertEqual(state, .blocked(AnalysisPipeline.message(for: .noVideoSound)))
        let blocked = try await fixture.repository.bundle(fixture.id)
        let strokes = try XCTUnwrap(blocked.strokes?.strokes)
        XCTAssertFalse(strokes.isEmpty)
        XCTAssertTrue(strokes.allSatisfy { $0.tVideo == nil })
        XCTAssertTrue(blocked.positions.isEmpty)

        // The rhythm of the strokes can still save it.
        for (index, time) in SessionFixture.strokeTimes.enumerated() {
            FakeMedia.sounds.hits.append(SessionFixture.videoStart + 7.3 + time + Double(index % 3) * 0.02)
        }
        state = try await pipeline.run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .needsCalibration)
        let saved = try await fixture.repository.bundle(fixture.id)
        XCTAssertEqual(saved.sync?.status, .unverified)
        XCTAssertEqual(saved.strokes?.strokes.map(\.eventID), strokes.map(\.eventID))
        XCTAssertTrue(saved.strokes?.strokes.allSatisfy { $0.tVideo != nil } == true)
    }
}
