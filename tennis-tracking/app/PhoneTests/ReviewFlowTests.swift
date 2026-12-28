import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// The models behind the review screens, on a made-up session with four strokes.
@MainActor
final class ReviewFlowTests: XCTestCase {
    private static let shift = SessionFixture.videoStart - 5000

    private func open(kinds: [StrokeKind] = [.forehand, .forehand, .backhand, .forehand]) async throws -> ReviewModel {
        let fixture = try SessionFixture()
        try await fixture.send()
        try await fixture.addVideo()
        let strokes = zip(kinds, [5010.0, 5015, 5080, 5140]).enumerated().map { index, stroke in
            StrokeEvent(eventID: "\(index)", tWatch: stroke.1, tVideo: stroke.1 + Self.shift, peakDPS: 900, kind: stroke.0, confidence: 1)
        }
        try await fixture.repository.saveStrokes(StrokeFile(modelVersion: "m", strokes: strokes), from: fixture.repository.bundle(fixture.id))
        try await fixture.repository.write(SyncRecord(a: 1, b: Self.shift, status: .ok), SessionStore.File.sync, session: fixture.id)
        let model = ReviewModel(app: AppModel(repository: fixture.repository, support: SessionFixture.temporary()), sessionID: fixture.id)
        await model.load()
        XCTAssertFalse(model.loadFailed)
        return model
    }

    func testClipsAreInMovieSeconds() async throws {
        let model = try await open()
        let item = try XCTUnwrap(model.item("0"))
        XCTAssertEqual(try XCTUnwrap(model.videoTime(of: item)), 10, accuracy: 0.001)
        XCTAssertEqual(try XCTUnwrap(model.clip(of: item)?.lowerBound), 8, accuracy: 0.001)
        XCTAssertEqual(model.reel(model.items).count, 4)
        var unseen = item
        unseen.tVideo = nil
        XCTAssertNil(model.clip(of: unseen))
    }

    func testAWalkGoesThroughEveryForehandAndBack() async throws {
        let model = try await open()
        let walk = OutcomeWalk(review: model, purpose: .forehands)
        XCTAssertNil(walk.ids)
        await walk.open()
        XCTAssertEqual(walk.ids, ["0", "1", "3"])
        XCTAssertEqual(walk.left, 3)
        walk.record(.in)
        XCTAssertEqual(walk.item?.id, "1", "the next stroke does not wait for the disk")
        for _ in 0..<100 where model.item("0")?.outcome == nil { try await Task.sleep(nanoseconds: 10_000_000) }
        XCTAssertEqual(model.item("0")?.outcome, .in)
        walk.back()
        XCTAssertEqual(walk.item?.id, "0")
        walk.next()
        // No forehand after all, so this walk has no more use for it.
        await walk.change(to: .backhand)
        XCTAssertEqual(walk.item?.id, "3")
        walk.next()
        XCTAssertNil(walk.item)
        XCTAssertEqual(walk.others, 3)
        walk.start(.others)
        XCTAssertEqual(walk.ids, ["1", "2", "3"])
    }

    func testAStrokeAddedByHandLeavesTheWalkWhenItIsTakenBack() async throws {
        let model = try await open()
        let isAdded = await model.add(at: SessionFixture.videoStart + 100, kind: .forehand)
        XCTAssertTrue(isAdded)
        let walk = OutcomeWalk(review: model, purpose: .forehands)
        await walk.open()
        XCTAssertEqual(walk.ids?.count, 4)
        while let item = walk.item, !item.isAdded { walk.next() }
        await walk.change(to: nil)
        XCTAssertEqual(walk.ids, ["0", "1", "3"])
        XCTAssertEqual(walk.item?.id, "3")
    }

    func testTwoStrokesFarApartMatchTheClocks() async throws {
        let model = try await open()
        let match = ClockMatch(review: model)
        match.showsAll = true
        XCTAssertEqual(match.candidates.count, 4)
        let first = model.items[0], last = model.items[3]
        match.chosen = first
        XCTAssertEqual(match.guess(first), 10, accuracy: 0.001)
        match.confirm(at: 12)
        XCTAssertNil(match.chosen)
        XCTAssertEqual(match.candidates.map(\.id), ["2", "3"], "a stroke close by proves nothing")
        // Once one stroke is matched, the guess follows it.
        XCTAssertEqual(match.guess(last), 142, accuracy: 0.02)
        match.chosen = last
        match.confirm(at: 142)
        XCTAssertEqual(match.checked?.status, .ok)
        let isSaved = await match.save()
        XCTAssertTrue(isSaved)
        XCTAssertEqual(try XCTUnwrap(model.item("0").flatMap(model.videoTime)), 12, accuracy: 0.02)
    }

    func testTwoStrokesThatDisagreeStayUnverified() async throws {
        let model = try await open()
        let match = ClockMatch(review: model)
        match.chosen = model.items[0]
        match.confirm(at: 12)
        match.chosen = model.items[3]
        match.confirm(at: 144)
        XCTAssertEqual(match.checked?.status, .unverified)
        match.startOver()
        XCTAssertNil(match.first)
        let isSaved = await match.save()
        XCTAssertFalse(isSaved)
    }

    func testAnswersCountStrokesAndNameWhatIsLeftToRecord() async throws {
        let model = try await open()
        let answers = AnswersModel(app: model.app)
        XCTAssertNil(answers.results)
        await answers.load()
        let results = try XCTUnwrap(answers.results)
        XCTAssertEqual(results.strokes, 4)
        XCTAssertEqual(results.sessions, 1)
        XCTAssertNil(results.early, "nothing is recorded yet")
        XCTAssertNil(results.practice)
        let next = try XCTUnwrap(results.toRecord)
        XCTAssertEqual(next.id, model.sessionID)
        XCTAssertEqual(next.count, 3)
        XCTAssertEqual(answers.walk(next).purpose, .forehands)
    }

    func testATrialKnowsItsProgress() async throws {
        let model = try await open()
        let trial = Trial.draw(name: "Đánh sâu", oldWay: "cũ", newWay: "mới", blocksPerArm: 6, strokesPerBlock: 2, seed: 1)
        await model.app.save(trial)
        let page = TrialModel(app: model.app, trialID: trial.id)
        await page.load()
        XCTAssertEqual(page.trial, trial)
        XCTAssertEqual(page.progress?.planned, trial.order.count)
        XCTAssertEqual(page.progress?.ready, 0)
        await page.delete()
        XCTAssertNil(page.trial)
    }
}
