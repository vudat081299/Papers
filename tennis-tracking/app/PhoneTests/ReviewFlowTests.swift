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

    private func open(kinds: [StrokeKind] = [.forehand, .forehand, .backhand, .forehand], last: Double = 5140) async throws -> ReviewModel {
        let fixture = try SessionFixture()
        try await fixture.send()
        try await fixture.addVideo()
        let strokes = zip(kinds, [5010.0, 5015, 5080, last]).enumerated().map { index, stroke in
            StrokeEvent(eventID: "\(index)", tWatch: stroke.1, tVideo: stroke.1 + Self.shift, peakDPS: 900, kind: stroke.0, confidence: 1)
        }
        try await fixture.repository.saveStrokes(StrokeFile(modelVersion: "m", strokes: strokes), from: fixture.repository.bundle(fixture.id))
        try await fixture.repository.write(SyncRecord(a: 1, b: Self.shift, status: .ok), SessionStore.File.sync, session: fixture.id)
        let model = ReviewModel(app: AppModel(repository: fixture.repository, support: SessionFixture.temporary()), sessionID: fixture.id)
        await model.load()
        XCTAssertFalse(model.loadFailed)
        return model
    }

    func testHandsAreRight() async throws {
        let model = try await open()
        await model.confirmHands()
        XCTAssertEqual(model.bundle?.work.handsConfirmed, true)
        XCTAssertEqual(model.bundle?.work.namesStale, false, "nothing is worked out again")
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

    func testTheCurveStandsUnderItsClip() async throws {
        let model = try await open()
        let item = try XCTUnwrap(model.item("0"))
        XCTAssertTrue(item.isFilmed)
        let curve = await model.curve(of: item)
        XCTAssertEqual(curve.span, try XCTUnwrap(model.clip(of: item)))
        let highest = try XCTUnwrap(curve.points.max { $0.dps < $1.dps })
        XCTAssertEqual(highest.time, try XCTUnwrap(model.videoTime(of: item)), accuracy: 0.02)
        XCTAssertEqual(curve.strokes.map(\.id), ["0"])
        // By the Watch alone the same swing is at zero.
        let alone = await model.curveOnWatch(of: item)
        XCTAssertEqual(try XCTUnwrap(alone.points.max { $0.dps < $1.dps }).time, 0, accuracy: 0.02)
        let page = await model.curve(over: 8...16)
        XCTAssertEqual(page?.strokes.map(\.id), ["0", "1"])
        XCTAssertEqual(model.frameSeconds, 1.0 / 60, accuracy: 0.001)
    }

    func testATappedResultIsShownThenSaidAndTheNextStrokeComes() async throws {
        let model = try await open()
        let walk = OutcomeWalk(review: model, purpose: .forehands)
        await walk.open()
        XCTAssertNotEqual(walk.stage, .done)
        XCTAssertEqual(walk.share, 0)
        let tap = Task { await walk.choose(.in) }
        while walk.chosen == nil { await Task.yield() }
        XCTAssertEqual(walk.item?.id, "0", "the button stays filled for a moment")
        let ignored = await walk.choose(.out)
        XCTAssertNil(ignored, "a second tap in that moment counts for nothing")
        let spoken = await tap.value
        XCTAssertEqual(spoken, "Đã chấm Vào. Còn 2 cú.")
        XCTAssertEqual(walk.item?.id, "1")
        _ = await walk.choose(.net)
        let last = await walk.choose(.unsure)
        XCTAssertEqual(last, "Đã chấm Không rõ. Đã đi hết.")
        XCTAssertEqual(walk.stage, .done)
    }

    func testTheListGoesOnAfterAResult() async throws {
        let model = try await open()
        let browser = StrokeBrowser(review: model, ids: ["0", "2"], start: "0")
        XCTAssertEqual(browser.title, "Cú 1 trên 2")
        await browser.choose(.net)
        XCTAssertEqual(browser.item?.id, "2")
        browser.go(to: "0")
        await browser.clearResult()
        XCTAssertNil(model.item("0")?.outcome)
        XCTAssertEqual(browser.item?.id, "0")
        browser.go(to: "2")
        await browser.reject()
        XCTAssertTrue(browser.isDone)
    }

    func testACorrectedResultStaysOnScreen() async throws {
        let model = try await open()
        let browser = StrokeBrowser(review: model, ids: ["0", "2"], start: "0")
        await browser.choose(.net)
        browser.go(to: "0")
        await browser.choose(.out)
        XCTAssertEqual(model.item("0")?.outcome, .out)
        XCTAssertEqual(browser.item?.id, "0", "the change can be seen")
    }

    func testAListIsNamedAfterWhatItsStrokesShare() async throws {
        let model = try await open()
        XCTAssertEqual(StrokeBrowser.name(of: model.items), "Cú")
        XCTAssertEqual(StrokeBrowser.name(of: model.items.filter { $0.kind == .forehand }), "Thuận tay")
        await model.setOutcome(.net, for: model.items[0])
        await model.setOutcome(.out, for: model.items[2])
        let browser = StrokeBrowser(review: model, ids: ["0", "2"], start: "2")
        XCTAssertEqual(browser.title, "Cú hỏng 2 trên 2")
        await browser.choose(.in)
        XCTAssertEqual(browser.title, "Cú hỏng 2 trên 2", "the list stays the one the player came from")
    }

    func testResultsOutliveTheFilm() async throws {
        let model = try await open()
        let item = try XCTUnwrap(model.item("0"))
        await model.setOutcome(.net, for: item)
        let before = model.rows
        let length = model.duration
        await model.app.deleteVideo(model.sessionID)
        await model.load()
        XCTAssertNil(model.videoURL)
        XCTAssertEqual(model.rows, before)
        XCTAssertEqual(model.duration, length)
        XCTAssertEqual(model.item("0")?.isFilmed, false)
        let walk = OutcomeWalk(review: model, purpose: .others)
        await walk.open()
        XCTAssertEqual(walk.ids, [], "nobody is asked about strokes that cannot be watched")
        XCTAssertEqual(model.bundle?.work.videoRemoved, true)
    }

    func testAStrokeAfterTheLastFrameIsNeverAskedAbout() async throws {
        // The film ends at 5160 on the Watch clock.
        let model = try await open(last: 5165)
        XCTAssertEqual(model.items.map(\.isFilmed), [true, true, true, false])
        XCTAssertEqual(model.forehandsToRecord, 2)
        XCTAssertEqual(SessionAction.all(model.items), [.recordForehands(2)])
        let walk = OutcomeWalk(review: model, purpose: .forehands)
        await walk.open()
        XCTAssertEqual(walk.ids, ["0", "1"])
        let next = await AnswersModel.results(model.app.allRows()).toRecord
        XCTAssertEqual([next?.count, next?.total], [2, 2])
        for item in model.items { await model.setOutcome(.net, for: item) }
        XCTAssertEqual(OutcomeTally(model.items).misses.count, 3)
        let rows = await model.app.allRows()
        XCTAssertEqual(MissedForehands(rows).all.sessions.map(\.count), [2])
        XCTAssertEqual(MissedForehands(rows).total, 3, "it still counts as a miss")
        XCTAssertNil(AnswersModel.toRecord(rows))
        await model.setOutcome(nil, for: model.items[3])
        let open = await model.app.allRows()
        XCTAssertEqual(SessionDigest(open[0]).open, 0, "a row that nobody can finish")
    }

    func testAnOldMessageDoesNotHoldUpTheNextStroke() async throws {
        let model = try await open()
        let browser = StrokeBrowser(review: model, ids: ["0", "1", "2"], start: "0")
        model.error = "from an earlier edit"
        await browser.choose(.net)
        XCTAssertEqual(browser.item?.id, "1")
        await browser.reject()
        XCTAssertEqual(browser.item?.id, "2")
        let walk = OutcomeWalk(review: model, purpose: .forehands)
        await walk.open()
        await walk.change(to: .backhand)
        XCTAssertNil(walk.item)
    }

    func testALoadThatWasOvertakenChangesNothing() async throws {
        let app = try await open().app
        await app.reload()
        let (home, answers) = (SessionListModel(), AnswersModel(app: app))
        let late = Task {
            await home.load(app)
            await answers.load()
        }
        late.cancel()
        await late.value
        XCTAssertNil(home.latest)
        XCTAssertNil(answers.results)
        await home.load(app)
        XCTAssertEqual(home.latest?.sessionID, app.sessions?.first?.id)
        XCTAssertEqual(home.rows.count, 1)
    }

    func testAWalkThroughATrialHasOnlyItsStrokes() async throws {
        let model = try await open()
        let walk = OutcomeWalk(review: model, purpose: .trial(["1", "2"]))
        await walk.open()
        XCTAssertEqual(walk.ids, ["1", "2"])
        walk.record(.in)
        for _ in 0..<100 where model.item("1")?.outcome == nil { try await Task.sleep(nanoseconds: 10_000_000) }
        XCTAssertEqual(walk.tally.counts, [.in: 1])
        XCTAssertEqual(walk.tally.missing, 1)
    }

    func testAStrokeAddedByHandIsGoneFromTheListWhenRejected() async throws {
        let model = try await open()
        _ = await model.add(at: SessionFixture.videoStart + 100, kind: .forehand)
        let added = try XCTUnwrap(model.items.first(where: \.isAdded))
        let browser = StrokeBrowser(review: model, ids: [added.id, "3"], start: added.id)
        await browser.reject()
        XCTAssertEqual(browser.ids, ["3"])
        XCTAssertEqual(browser.item?.id, "3")
        XCTAssertFalse(browser.isDone)
    }

    func testAReelNamesTheNearestStroke() async throws {
        let model = try await open()
        let reel = Reel(model.items, of: model)
        // The first two strokes are five seconds apart, so every stroke has a clip of its own.
        XCTAssertEqual(reel.ranges.count, 4)
        XCTAssertEqual(reel.stroke(at: 14, in: 1)?.id, "1")
        XCTAssertEqual(reel.range(of: model.items[2]), 2)
        XCTAssertNil(reel.stroke(at: 14, in: 9))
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

    func testAnswersNameWhatIsLeftToRecord() async throws {
        let model = try await open()
        let answers = AnswersModel(app: model.app)
        XCTAssertNil(answers.results)
        await answers.load()
        let results = try XCTUnwrap(answers.results)
        XCTAssertEqual(results.missed.total, 0, "nothing is recorded yet")
        XCTAssertNil(results.suggestion)
        XCTAssertEqual(Set(results.questions.map(\.question)).count, results.questions.count)
        let next = try XCTUnwrap(results.toRecord)
        XCTAssertEqual(next.id, model.sessionID)
        XCTAssertEqual(next.count, 3)
        XCTAssertEqual(next.shareDone, 0)
    }

    func testATrialThatWasNotWrittenIsNotCalledSaved() async throws {
        let support = SessionFixture.temporary()
        try FileManager.default.createDirectory(at: support, withIntermediateDirectories: true)
        try Data("not a list".utf8).write(to: support.appendingPathComponent("trials.json"))
        let app = AppModel(repository: try SessionFixture().repository, support: support)
        let isSaved = await app.save(.draw(name: "a", oldWay: "o", newWay: "n", blocksPerArm: 6, strokesPerBlock: 2, seed: 1))
        XCTAssertFalse(isSaved)
        XCTAssertTrue(app.trials.isEmpty)
        XCTAssertNotNil(app.error)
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
