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

    override func tearDown() { FakeMedia.reset() }

    @Sendable private static func wearer(_ t: Double) -> Point2 { Point2(x: 1.5 + sin(t / 3) * 1.5, y: 4 + cos(t / 4) * 2) }

    func testWholeAnalysis() async throws {
        let fixture = try SessionFixture()
        let (repository, id) = (fixture.repository, fixture.id)
        let start = SessionFixture.videoStart
        try await fixture.send()
        try await fixture.addVideo()
        FakeMedia.sounds.claps = [[start + 33, start + 33.4, start + 34.5]]
        for clap in [3.0, 70, 150] { FakeMedia.sounds.claps.append([start + clap - 1, start + clap - 0.5, start + clap + 0.7]) }
        // The wearer leaves the picture for 8 s, and for good at 70 s; the other player stays.
        let other = box(Point2(x: 22, y: 5))
        FakeMedia.people = { t in (t > 40 && t < 48) || t > 70 ? [other] : [self.box(Self.wearer(t)), other] }

        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.state(id)
        XCTAssertEqual(state, .queued)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .needsWearer([start]))
        state = try await pipeline.state(id)
        XCTAssertEqual(state, .needsWearer([start]))
        var bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.sync?.status, .ok)
        XCTAssertEqual(bundle.sync!.toVideo(5010), start + 9, accuracy: 0.02)
        XCTAssertEqual(bundle.events.count, SessionFixture.strokeTimes.count)
        XCTAssertTrue(bundle.events.allSatisfy { $0.kind == .unknown })

        try await repository.answerWearer([WearerReply(askedAt: start, answers: [.init(tVideo: start, position: Self.wearer(0))])], session: id)
        state = try await pipeline.run(id) { _, _ in }
        // Everything is worked out before the second question comes.
        guard case .needsWearer(let places) = state, let again = places.first else { return XCTFail("\(state)") }
        XCTAssertEqual(places.count, 1)
        XCTAssertEqual(again, start + 130, accuracy: 1.1)
        let waiting = try await repository.bundle(id)
        XCTAssertTrue(waiting.work.positionsDone)
        XCTAssertFalse(waiting.positions.contains { $0.seen && $0.tVideo > start + 72 })
        try await repository.answerWearer([WearerReply(askedAt: again, answers: [.init(tVideo: again, position: nil)])], session: id)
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
        var everyKind = CourtChoice(for: items)
        everyKind.kind = nil
        let map = CourtMap(items, showing: everyKind)
        XCTAssertEqual(map.spots.count + map.withoutPlace.count, items.count)
        XCTAssertEqual(map.withoutPlace.count, items.filter { $0.depth == nil }.count)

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
        let work = try await repository.work(id)
        XCTAssertNotNil(work.manualPeaks["mine"])
    }

    func testStrokesOfAResumedRecordingAreFound() async throws {
        var fixture = try await prepared()
        let (repository, id) = (fixture.repository, fixture.id)
        let pipeline = AnalysisPipeline(repository: repository)
        _ = try await pipeline.run(id) { _, _ in }
        let first = try await repository.bundle(id)
        XCTAssertTrue(first.work.positionsDone)

        try fixture.goOn(strokes: [180, 190])
        try await fixture.send()
        var state = try await pipeline.state(id)
        XCTAssertEqual(state, .queued)
        state = try await pipeline.run(id) { _, _ in }
        let second = try await repository.bundle(id)
        XCTAssertEqual(second.strokes?.strokes.count, SessionFixture.strokeTimes.count + 2)
        XCTAssertEqual(second.events.prefix(first.events.count).map(\.eventID), first.events.map(\.eventID))
        XCTAssertFalse(second.work.namesStale)
        XCTAssertTrue(second.work.positionsDone)

        // The same files once more change nothing.
        try await fixture.send()
        let after = try await repository.work(id)
        XCTAssertEqual(after, second.work)
    }

    func testARecordingThatGrowsDuringTheAnalysisStaysStale() async throws {
        var fixture = try await prepared()
        let (repository, id) = (fixture.repository, fixture.id)
        let before = try await repository.bundle(id)
        try fixture.goOn(strokes: [180])
        try await fixture.send()
        // What a run that began before the second manifest writes at its end.
        try await repository.saveStrokes(StrokeFile(modelVersion: "m", strokes: []), from: before)
        let work = try await repository.work(id)
        XCTAssertTrue(work.namesStale)
    }

    @MainActor
    func testARunningAnalysisStartsOverWhenTheRecordingGrows() async throws {
        var fixture = try await prepared()
        let (repository, id) = (fixture.repository, fixture.id)
        let center = AnalysisCenter(repository: repository)
        await center.refresh(id)
        XCTAssertEqual(center.current, id)
        try fixture.goOn(strokes: [180, 190])
        try await fixture.send()
        await center.refresh(id)
        let expected = SessionFixture.strokeTimes.count + 2
        var bundle = try await repository.bundle(id)
        // For a moment between the two runs nothing runs either, so only the strokes tell that the second one is over.
        for _ in 0..<600 where center.current != nil || !bundle.work.positionsDone || bundle.strokes?.strokes.count != expected {
            try await Task.sleep(nanoseconds: 100_000_000)
            bundle = try await repository.bundle(id)
        }
        XCTAssertEqual(bundle.strokes?.strokes.count, expected)
        XCTAssertTrue(bundle.work.positionsDone)
        XCTAssertNil(center.current)
    }

    @MainActor
    func testTheAnalysisGoesOnAfterAnEditThatFailed() async throws {
        let fixture = try await prepared()
        let center = AnalysisCenter(repository: fixture.repository)
        await center.refresh(fixture.id)
        XCTAssertEqual(center.current, fixture.id)
        do {
            try await center.whilePaused(fixture.id) {
                XCTAssertNil(center.current)
                // Files that arrive meanwhile must not start it either.
                await center.refresh(fixture.id)
                center.start(fixture.id)
                XCTAssertNil(center.current)
                throw CocoaError(.fileWriteOutOfSpace)
            }
            XCTFail("the error must reach the screen")
        } catch { XCTAssertEqual((error as? CocoaError)?.code, .fileWriteOutOfSpace) }
        for _ in 0..<600 where center.states[fixture.id] != .done { try await Task.sleep(nanoseconds: 100_000_000) }
        XCTAssertEqual(center.states[fixture.id], .done)
    }

    /// The app was closed between the two steps: the strokes on disk have the video times of the old match.
    func testStrokesFollowANewMatchAlsoAfterARestart() async throws {
        let fixture = try await prepared()
        let (repository, id) = (fixture.repository, fixture.id)
        let pipeline = AnalysisPipeline(repository: repository)
        _ = try await pipeline.run(id) { _, _ in }
        let times = try await repository.bundle(id).strokes?.strokes.map(\.tVideo)
        try FileManager.default.removeItem(at: repository.folder(id).appendingPathComponent(SessionStore.File.sync))
        for index in FakeMedia.sounds.claps.indices { FakeMedia.sounds.claps[index] = FakeMedia.sounds.claps[index].map { $0 + 1 } }
        let run = Task {
            try await pipeline.run(id) { step, _ in if step == .detect { withUnsafeCurrentTask { $0?.cancel() } } }
        }
        _ = try? await run.value
        _ = try await pipeline.run(id) { _, _ in }
        let moved = try await repository.bundle(id).strokes?.strokes.map(\.tVideo)
        XCTAssertEqual(try XCTUnwrap(moved?.first ?? nil), try XCTUnwrap(times?.first ?? nil) + 1, accuracy: 0.02)
    }

    /// A film that cannot be opened costs the picture, not the strokes the Watch has measured.
    func testAnUnreadableFilmKeepsTheStrokes() async throws {
        let fixture = try SessionFixture(strokes: SessionFixture.rallies)
        try await fixture.send()
        try await fixture.addVideo(calibrated: false)
        FakeMedia.soundError = CocoaError(.fileReadCorruptFile)
        let pipeline = AnalysisPipeline(repository: fixture.repository)
        var state = try await pipeline.run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .blocked(NextStep.message(for: .noVideoSound)))
        var bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertFalse(try XCTUnwrap(bundle.strokes?.strokes).isEmpty)
        XCTAssertEqual(bundle.sync?.status, .failed)
        // Another try, once it can be opened.
        FakeMedia.soundError = nil
        for time in SessionFixture.rallies { FakeMedia.sounds.hits.append(SessionFixture.videoStart + 7.3 + time) }
        state = try await pipeline.run(fixture.id) { _, _ in }
        bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertNotEqual(bundle.sync?.status, .failed)
        XCTAssertEqual(state, .needsCalibration)
    }

    func testAFilmWithoutFrameTimesKeepsTheStrokes() async throws {
        let fixture = try SessionFixture(strokes: SessionFixture.rallies)
        try await fixture.send()
        try await fixture.addVideo(calibrated: false)
        try FrameTimes.encode([]).write(to: fixture.repository.folder(fixture.id).appendingPathComponent(SessionStore.File.frames))
        let state = try await AnalysisPipeline(repository: fixture.repository).run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .blocked(NextStep.message(for: .noVideoSound)))
        let bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertFalse(try XCTUnwrap(bundle.strokes?.strokes).isEmpty)
    }

    /// The Watch sends a file while the player changes the hands: the change that ends first must not let the analysis run into the other.
    @MainActor
    func testTheAnalysisWaitsForTheLastOfTwoEdits() async throws {
        let fixture = try await prepared()
        let center = AnalysisCenter(repository: fixture.repository), id = fixture.id
        let (steps, end) = AsyncStream<Void>.makeStream()
        let long = Task { try await center.whilePaused(id) { for await _ in steps {} } }
        await Task.yield()
        try await center.whilePaused(id) {}
        XCTAssertNil(center.current)
        XCTAssertNil(center.states[id])
        end.finish()
        try await long.value
        XCTAssertEqual(center.current, id)
        for _ in 0..<600 where center.states[id] != .done { try await Task.sleep(nanoseconds: 100_000_000) }
        XCTAssertEqual(center.states[id], .done)
    }

    func testFailedSyncKeepsStrokesWithoutVideo() async throws {
        let fixture = try SessionFixture(claps: false, strokes: SessionFixture.rallies)
        try await fixture.send()
        try await fixture.addVideo(calibrated: false)
        FakeMedia.sounds = .init()
        let pipeline = AnalysisPipeline(repository: fixture.repository)
        var state = try await pipeline.run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .blocked(NextStep.message(for: .noVideoSound)))
        state = try await pipeline.state(fixture.id)
        XCTAssertEqual(state, .blocked(NextStep.message(for: .noVideoSound)))
        let blocked = try await fixture.repository.bundle(fixture.id)
        let strokes = try XCTUnwrap(blocked.strokes?.strokes)
        XCTAssertFalse(strokes.isEmpty)
        XCTAssertTrue(strokes.allSatisfy { $0.tVideo == nil })
        XCTAssertTrue(blocked.positions.isEmpty)

        // The rhythm of the strokes can still save it.
        for (index, time) in SessionFixture.rallies.enumerated() {
            FakeMedia.sounds.hits.append(SessionFixture.videoStart + 7.3 + time + Double(index % 3) * 0.02)
        }
        state = try await pipeline.run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .needsCalibration)
        let saved = try await fixture.repository.bundle(fixture.id)
        XCTAssertEqual(saved.sync?.status, .unverified)
        XCTAssertEqual(saved.strokes?.strokes.map(\.eventID), strokes.map(\.eventID))
        XCTAssertTrue(saved.strokes?.strokes.allSatisfy { $0.tVideo != nil } == true)
    }

    @MainActor
    func testThePlayerAnswersEveryQuestionInOneGo() async throws {
        let fixture = try await prepared(answered: false)
        let start = SessionFixture.videoStart
        let model = ReviewModel(app: AppModel(repository: fixture.repository, support: SessionFixture.temporary()), sessionID: fixture.id)
        await model.load()
        FakeMedia.people = { [self.box(Self.wearer($0 - start))] }
        let pick = WearerPick(review: model, url: fixture.repository.videoURL(fixture.id), places: [start + 5, start + 50])
        await pick.load()
        let foot = WearerPick.foot(pick.people[0])
        // The sky is no place to stand.
        pick.tap(CGPoint(x: 5, y: 5), slack: 0)
        await pick.confirm()
        XCTAssertTrue(pick.isOffGround)
        // Beside the box, but close enough.
        pick.tap(CGPoint(x: pick.people[0].minX - 4, y: pick.people[0].midY), slack: 10)
        XCTAssertEqual(pick.chosen, foot)
        await pick.confirm()
        XCTAssertEqual(pick.index, 1)
        XCTAssertFalse(pick.isDone)
        // Seen again two seconds later, so away until then.
        pick.move(2)
        await pick.load()
        XCTAssertNil(pick.chosen, "a new picture needs a new answer")
        pick.choose(WearerPick.foot(pick.people[0]))
        await pick.confirm()
        XCTAssertTrue(pick.isDone)
        let answers = try await fixture.repository.work(fixture.id).wearer
        XCTAssertEqual(answers.map(\.tVideo), [start + 5, start + 50, start + 52])
        XCTAssertNil(answers[1].position)
        XCTAssertLessThan(try XCTUnwrap(answers[0].position).distance(to: Self.wearer(5)), 0.1)
        model.app.analysis.stop(fixture.id)
    }

    @MainActor
    func testThePictureDoesNotWaitForThePeopleInIt() async throws {
        let fixture = try await prepared(answered: false)
        let start = SessionFixture.videoStart
        let model = ReviewModel(app: AppModel(repository: fixture.repository, support: SessionFixture.temporary()), sessionID: fixture.id)
        await model.load()
        let queue = DispatchQueue(label: "slow")
        let pick = WearerPick(review: model, url: fixture.repository.videoURL(fixture.id), places: [start + 5]) { _ in
            await BlockingWork.run(on: queue, for: 60) { goesOn in
                while goesOn() { usleep(1000) }
                return nil
            } ?? [CGRect(x: 1, y: 1, width: 1, height: 1)]
        }
        let load = Task { await pick.load() }
        while pick.stage != .searching { try await Task.sleep(for: .milliseconds(5)) }
        XCTAssertNotNil(pick.still)
        // Pointing works before anybody was found.
        pick.tap(CGPoint(x: 900, y: 800), slack: 0)
        XCTAssertEqual(pick.chosen, CGPoint(x: 900, y: 800))
        // The screen closes: nothing is waited for, and nothing changes any more.
        load.cancel()
        await load.value
        XCTAssertEqual(pick.stage, .searching)
        XCTAssertEqual(pick.people, [])
    }

    /// A session matched by claps, answered once, with the wearer in the picture all the time unless `people` says otherwise.
    private func prepared(answered: Bool = true) async throws -> SessionFixture {
        let fixture = try SessionFixture()
        let start = SessionFixture.videoStart
        try await fixture.send()
        try await fixture.addVideo()
        FakeMedia.sounds.claps = [2.0, 69, 149].map { (t: Double) -> [Double] in [start + t, start + t + 0.5, start + t + 1.7] }
        FakeMedia.people = { [self.box(Self.wearer($0))] }
        if answered { try await fixture.repository.updateWork(fixture.id) { $0.wearer = [.init(tVideo: start, position: Self.wearer(0))] } }
        return fixture
    }

    func testVideoShorterThanItsFrameListAndBrokenFrames() async throws {
        let fixture = try await prepared()
        FakeMedia.duration = 100
        FakeMedia.isBroken = { abs($0 - 50) < 0.4 }
        let pipeline = AnalysisPipeline(repository: fixture.repository)
        let state = try await pipeline.run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .done)
        let bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertGreaterThan(bundle.work.unreadableFrames, 0)
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo > SessionFixture.videoStart + 98 })
        XCTAssertFalse(bundle.positions.contains { $0.tVideo > SessionFixture.videoStart + 100 })
    }

    func testAlmostNothingReadableIsAnError() async throws {
        let fixture = try await prepared()
        FakeMedia.isBroken = { $0 > 2 }
        do {
            _ = try await AnalysisPipeline(repository: fixture.repository).run(fixture.id) { _, _ in }
            XCTFail("a video without readable frames must not count as done")
        } catch { XCTAssertTrue(error is PlayerLocator.Unreadable) }
        let work = try await fixture.repository.work(fixture.id)
        XCTAssertFalse(work.positionsDone)
        try await assertTheNextTryWorks(fixture)
    }

    func testAVideoThatBreaksOffHalfwayKeepsItsPlaceAndCanBeTriedAgain() async throws {
        let fixture = try await prepared()
        FakeMedia.isBroken = { $0 > 80 }
        do {
            _ = try await AnalysisPipeline(repository: fixture.repository).run(fixture.id) { _, _ in }
            XCTFail("the second half was never seen")
        } catch { XCTAssertTrue(error is PlayerLocator.Unreadable) }
        let work = try await fixture.repository.work(fixture.id)
        XCTAssertFalse(work.positionsDone)
        XCTAssertEqual(try XCTUnwrap(work.locatedUntil), SessionFixture.videoStart + 80, accuracy: 1)
        try await assertTheNextTryWorks(fixture)
    }

    /// The decoder was in trouble, not the file.
    private func assertTheNextTryWorks(_ fixture: SessionFixture) async throws {
        FakeMedia.isBroken = { _ in false }
        let state = try await AnalysisPipeline(repository: fixture.repository).run(fixture.id) { _, _ in }
        XCTAssertEqual(state, .done)
        let bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertEqual(bundle.work.unreadableFrames, 0)
        for time in [1.0, 60, 100, 158] {
            XCTAssertTrue(bundle.positions.contains { $0.seen && abs($0.tVideo - SessionFixture.videoStart - time) < 2 }, "nothing near \(time) s")
        }
    }

    func testARightGuessCountsWithoutAnotherRun() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        // Away for 30 s twice: too long to assume it is still the same person.
        FakeMedia.people = { t in (t > 30 && t < 60) || (t > 90 && t < 120) ? [] : [self.box(Self.wearer(t))] }
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        guard case .needsWearer(let places) = state else { return XCTFail("\(state)") }
        XCTAssertEqual(places.count, 2)
        var bundle = try await repository.bundle(id)
        XCTAssertFalse(bundle.positions.contains { $0.seen && $0.tVideo > start + 31 })

        let right = places.map { WearerReply(askedAt: $0, answers: [.init(tVideo: $0, position: Self.wearer($0 - start))]) }
        try await repository.answerWearer([right[0]], session: id)
        state = try await pipeline.state(id)
        XCTAssertEqual(state, .needsWearer([places[1]]))
        bundle = try await repository.bundle(id)
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo > start + 62 && $0.tVideo < start + 90 })
        XCTAssertFalse(bundle.positions.contains { $0.seen && $0.tVideo > start + 91 })
        try await repository.answerWearer([right[1]], session: id)
        state = try await pipeline.state(id)
        XCTAssertEqual(state, .done)
        bundle = try await repository.bundle(id)
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo > start + 122 })
        XCTAssertEqual(bundle.positions.map(\.tVideo), bundle.positions.map(\.tVideo).sorted())
    }

    func testAWrongGuessIsLookedAtAgain() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        // Comes back at the other end, while somebody else stands where the wearer was.
        let end = Point2(x: 22, y: 5)
        FakeMedia.people = { t in t < 30 ? [self.box(Self.wearer(t))] : t < 60 ? [] : [self.box(Point2(x: 1, y: 4)), self.box(end)] }
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        guard case .needsWearer(let places) = state, places.count == 1 else { return XCTFail("\(state)") }
        try await repository.answerWearer([WearerReply(askedAt: places[0], answers: [.init(tVideo: places[0], position: end)])], session: id)
        state = try await pipeline.state(id)
        XCTAssertEqual(state, .queued)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        let bundle = try await repository.bundle(id)
        let late = bundle.positions.filter { $0.tVideo > start + 62 }
        XCTAssertTrue(late.allSatisfy { ($0.point?.distance(to: end) ?? 99) < 0.5 })
    }

    /// The partner plays on the same half all the time; the wearer leaves twice, once for a moment and once for 15 s.
    func testAPartnerIsNeverTakenForTheWearerWithoutAsking() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        let partner = Point2(x: 3, y: 9)
        FakeMedia.people = { t in (t > 40 && t < 43) || (t > 80 && t < 95) ? [self.box(partner)] : [self.box(Self.wearer(t)), self.box(partner)] }
        let state = try await AnalysisPipeline(repository: repository).run(id) { _, _ in }
        XCTAssertEqual(state, .done, "the partner was in sight all the time, so the one who comes back is known")
        let seen = try await repository.bundle(id).positions.filter(\.seen)
        for record in seen { XCTAssertLessThan(record.point!.distance(to: Self.wearer(record.tVideo - start)), 0.3) }
        XCTAssertTrue([44, 100, 150].allSatisfy { t in seen.contains { abs($0.tVideo - start - t) < 1 } })
    }

    /// The tile that ends at 810 px cuts this player's feet off, and the whole picture does not always show them.
    func testABoxCutOffByATileIsNobody() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        let whole = CGRect(x: 1300, y: 636, width: 90, height: 271)
        let place = SessionFixture.camera().toCourt(Point2(x: whole.midX, y: whole.maxY))
        FakeMedia.people = { t in t > 30 && t < 31.5 ? [] : [whole] }
        FakeMedia.isFound = { t, _, region in region.minY == 270 || region.height < 540 || Int(t * 2) % 3 > 0 }
        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start, position: place)] }
        let state = try await AnalysisPipeline(repository: repository).run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        let seen = try await repository.bundle(id).positions.filter(\.seen)
        for record in seen { XCTAssertLessThan(record.point!.distance(to: place), 0.1) }
        for (one, next) in zip(seen, seen.dropFirst()) { XCTAssertLessThan(next.tVideo - one.tVideo, 3) }
    }

    /// Behind a corner only the ground far behind the baseline is below the picture, and the player steps there to hit deep balls.
    func testFeetJustBelowThePictureStillTellThePlaceFromACorner() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        let camera = SessionFixture.camera()
        // As deep below as in the rendered session: 36 pixels.
        let (seen, cut) = (camera.toCourt(Point2(x: 1000, y: 1000)), camera.toCourt(Point2(x: 1000, y: 1116)))
        FakeMedia.people = { t in
            let feet = camera.toImage(t > 30 && t < 34 ? cut : seen)
            return [CGRect(x: feet.x - 100, y: feet.y - 500, width: 200, height: 500)]
        }
        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start, position: seen)] }
        _ = try await AnalysisPipeline(repository: repository).run(id) { _, _ in }
        let places = try await repository.bundle(id).positions.filter { $0.seen && (30.5...33.5).contains($0.tVideo - start) }
        XCTAssertGreaterThanOrEqual(places.count, 6, "two pictures a second")
        for record in places { XCTAssertLessThan(record.point!.distance(to: cut), 0.4) }
    }

    /// So close to a phone at the net that the feet are below the picture: the lower end of the box is not where the player stands.
    func testFeetBelowThePictureAreNoPlaceFromTheNet() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        var calibration = SessionFixture.calibration()
        calibration.place = .net
        try await repository.appendCalibration(calibration, session: id)
        let camera = SessionFixture.camera()
        let (far, close) = (camera.toCourt(Point2(x: 1000, y: 960)), camera.toCourt(Point2(x: 1000, y: 1250)))
        FakeMedia.people = { t in
            let feet = camera.toImage(t > 30 && t < 40 ? close : far)
            return [CGRect(x: feet.x - 100, y: feet.y - 500, width: 200, height: 500)]
        }
        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start, position: far)] }
        _ = try await AnalysisPipeline(repository: repository).run(id) { _, _ in }
        let seen = try await repository.bundle(id).positions.filter(\.seen)
        for record in seen {
            let t = record.tVideo - start
            XCTAssertLessThan(record.point!.distance(to: t > 30 && t < 40 ? close : far), 0.3, "\(t)")
        }
        XCTAssertTrue(seen.contains { $0.tVideo - start > 41 }, "found again")
    }

    func testTwoBoxesForOnePersonNeedNoQuestion() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        // Now and then a second box a little further back; the player leaves the picture for three seconds.
        let shadow = Point2(x: 1.3, y: 0.4)
        FakeMedia.people = { t in
            let own = Self.wearer(t)
            if t > 30 && t < 33 { return [] }
            return Int(t * 2) % 20 == 0 ? [self.box(own), self.box(Point2(x: own.x + shadow.x, y: own.y + shadow.y))] : [self.box(own)]
        }
        let state = try await AnalysisPipeline(repository: repository).run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        let seen = try await repository.bundle(id).positions.filter(\.seen)
        for (one, next) in zip(seen, seen.dropFirst()) { XCTAssertLessThan(next.tVideo - one.tVideo, 5, "blank after \(one.tVideo - start) s") }
    }

    func testTwoWhoCrossAreAskedAbout() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        // They walk into each other at 61 s, away from any stroke, stay for three seconds and part.
        let meeting = Point2(x: 2, y: 5)
        @Sendable func place(_ side: Double, _ t: Double) -> Point2 { Point2(x: 2, y: meeting.y + side * min(3.5, t < 61 ? 61 - t : max(0, t - 64))) }
        FakeMedia.people = { t in [self.box(place(-1, t)), self.box(place(1, t))] }
        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start, position: place(-1, 0))] }
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        guard case .needsWearer(let places) = state, places.count == 1 else { return XCTFail("\(state)") }
        XCTAssertEqual(places[0], start + 65.5, accuracy: 1.5)
        var bundle = try await repository.bundle(id)
        XCTAssertFalse(bundle.positions.contains { $0.seen && $0.tVideo > start + 62 }, "blank while the question is open")
        let shown = place(-1, places[0] - start)
        try await repository.answerWearer([WearerReply(askedAt: places[0], answers: [.init(tVideo: places[0], position: shown)])], session: id)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        bundle = try await repository.bundle(id)
        let after = bundle.positions.filter { $0.seen && $0.tVideo > start + 68 }
        XCTAssertFalse(after.isEmpty)
        for record in after { XCTAssertLessThan(record.point!.distance(to: place(-1, 100)), 0.3) }
    }

    func testThisIsNotMeAsksAgainFromThere() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        let partner = Point2(x: 3, y: 9)
        FakeMedia.people = { t in [self.box(Self.wearer(t)), self.box(partner)] }
        // An answer that was wrong from the start, and a right one later.
        let late = SessionWork.WearerAnswer(tVideo: start + 120, position: Self.wearer(120))
        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start, position: partner), late] }
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)

        let place = try await repository.denyWearer(at: start + 30, session: id)
        XCTAssertEqual(place, start + 30)
        state = try await pipeline.state(id)
        XCTAssertEqual(state, .needsWearer([place]))
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .needsWearer([place]), "nothing goes on before the answer")
        var bundle = try await repository.bundle(id)
        XCTAssertFalse(bundle.positions.contains { $0.tVideo >= place })
        XCTAssertTrue(bundle.positions.contains { $0.seen && $0.tVideo > place - 1 })
        XCTAssertTrue(bundle.work.wearer.contains(late))

        // Shown on a key frame a moment later.
        let answer = SessionWork.WearerAnswer(tVideo: place + 0.2, position: Self.wearer(30.2))
        try await repository.answerWearer([WearerReply(askedAt: place, answers: [answer])], session: id)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        bundle = try await repository.bundle(id)
        let after = bundle.positions.filter { $0.seen && $0.tVideo > place + 1 }
        XCTAssertGreaterThan(after.count, 100)
        for record in after { XCTAssertLessThan(record.point!.distance(to: Self.wearer(record.tVideo - start)), 0.3) }
    }

    func testClockSetByHandStaysAndEverythingFollows() async throws {
        let fixture = try SessionFixture(claps: false)
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        try await fixture.send()
        try await fixture.addVideo()
        FakeMedia.people = { [self.box(Self.wearer($0))] }
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        guard case .blocked = state else { return XCTFail("\(state)") }

        // First off by three seconds, then corrected.
        try await repository.setClock(ManualClock.record(.init(tWatch: 5010, tVideo: start + 12)), session: id)
        try await repository.updateWork(id) { $0.wearer = [.init(tVideo: start, position: Self.wearer(0))] }
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        _ = try await repository.saveLabel(StrokeLabel(eventID: "mine", tWatch: 5024, kind: .backhand, author: "player"), session: id)
        _ = try await repository.saveOutcome(.net, eventID: "mine", tWatch: 5024, session: id)
        let right = ManualClock.record(.init(tWatch: 5010, tVideo: start + 9), check: .init(tWatch: 5140, tVideo: start + 139.05))
        XCTAssertEqual(right.status, .ok)
        try await repository.setClock(right, session: id)

        var bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.sync, right)
        XCTAssertEqual(bundle.events[0].tVideo!, start + 9, accuracy: 0.03)
        let mine = try XCTUnwrap(bundle.labels.first)
        XCTAssertEqual(right.toVideo(mine.tWatch), start + 26, accuracy: 1e-6, "seen on the video, so it stays there")
        XCTAssertEqual(bundle.outcomes.first?.tWatch, mine.tWatch)
        XCTAssertFalse(bundle.work.positionsDone)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        bundle = try await repository.bundle(id)
        XCTAssertEqual(bundle.sync, right)
        XCTAssertTrue(bundle.rows.first { $0.eventID == "mine" }?.runMPS != nil)
    }

    func testStrokesFoundInAnotherWayKeepTheirIds() async throws {
        let fixture = try await prepared()
        let (repository, id) = (fixture.repository, fixture.id)
        let pipeline = AnalysisPipeline(repository: repository)
        _ = try await pipeline.run(id) { _, _ in }
        let real = try await repository.bundle(id)
        // What a model of the other wrist might have left: everything 0.6 s late, and one stroke that is not there.
        var file = try XCTUnwrap(real.strokes)
        file.modelVersion = "other"
        for index in file.strokes.indices { file.strokes[index].tWatch += 0.6 }
        var ghost = file.strokes[0]
        (ghost.eventID, ghost.tWatch) = ("ghost", 5003)
        file.strokes.insert(ghost, at: 0)
        try await repository.write(file, SessionStore.File.strokes, session: id)
        let (first, second) = (file.strokes[1], file.strokes[2])
        _ = try await repository.saveLabel(StrokeLabel(eventID: "ghost", tWatch: 5003, kind: .backhand, author: "player"), session: id)
        _ = try await repository.saveLabel(StrokeLabel(eventID: first.eventID, tWatch: first.tWatch, kind: .none, deleted: true, author: "player"), session: id)
        _ = try await repository.saveOutcome(.net, eventID: second.eventID, tWatch: second.tWatch, session: id)

        let state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        let after = try await repository.bundle(id)
        XCTAssertEqual(after.strokes?.strokes.map(\.eventID), real.strokes?.strokes.map(\.eventID))
        XCTAssertEqual(after.rows.count, real.rows.count, "one rejected, one kept because of its label")
        XCTAssertEqual(after.rows.first { $0.eventID == second.eventID }?.outcome, .net)
        XCTAssertEqual(after.work.orphans, ["ghost"])
        XCTAssertGreaterThan(after.positions.count, real.positions.count, "looked at again, now with frames around the ghost too")

        // Moving the clock leaves the labelled stroke where the Watch felt it.
        let sync = try XCTUnwrap(after.sync)
        try await repository.setClock(ManualClock.record(.init(tWatch: 5010, tVideo: sync.toVideo(5010) + 2)), session: id)
        let moved = try await repository.bundle(id)
        XCTAssertEqual(moved.labels.first { $0.eventID == "ghost" }?.tWatch, 5003)
    }

    func testAPartnerIsNotAskedAboutAgainAndAgain() async throws {
        let fixture = try await prepared()
        let (repository, id, start) = (fixture.repository, fixture.id, SessionFixture.videoStart)
        // The wearer goes home after 30 s; the partner hits serves until the end.
        let partner = Point2(x: 1, y: 4)
        FakeMedia.people = { t in t < 30 ? [self.box(Self.wearer(t))] : t < 60 ? [] : [self.box(partner)] }
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        var rounds = 0
        while case .needsWearer(let places) = state, rounds < 5 {
            rounds += 1
            try await repository.answerWearer(places.map { WearerReply(askedAt: $0, answers: [.init(tVideo: $0, position: nil)]) }, session: id)
            state = try await pipeline.run(id) { _, _ in }
        }
        XCTAssertEqual(state, .done)
        XCTAssertEqual(rounds, 1)
        // Worked out from the start again, the answer still covers all of it.
        try await repository.updateWork(id) { $0.restartPositions() }
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        let bundle = try await repository.bundle(id)
        XCTAssertFalse(bundle.positions.contains { $0.seen && $0.tVideo > start + 31 })
    }

    func testTheHandsAreCheckedWithTheRacketModel() async throws {
        struct Sure: StrokeClassifying {
            let version = "racket"
            func probabilities(window: [Float]) throws -> [Double]? { [0.98, 0, 0, 0, 0, 0.02] }
        }
        FakeMedia.models = [Wrist.racket: Sure()]
        let fixture = try SessionFixture(claps: false)
        try await fixture.send()
        let pipeline = AnalysisPipeline(repository: fixture.repository)
        _ = try await pipeline.run(fixture.id) { _, _ in }
        var bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertEqual(bundle.events.count, SessionFixture.strokeTimes.count)
        XCTAssertEqual(bundle.work.hands, .fine, "both versions are equally sure")
        try await fixture.repository.setHands(racket: .left, watch: .right, session: fixture.id)
        _ = try await pipeline.run(fixture.id) { _, _ in }
        bundle = try await fixture.repository.bundle(fixture.id)
        XCTAssertEqual(bundle.work.hands, .tooFew)
        XCTAssertEqual(bundle.strokes?.modelVersion, "none", "the strokes come from the other model")
    }

    func testHandsAreCorrectedAndLabelsStay() async throws {
        let fixture = try await prepared()
        let (repository, id) = (fixture.repository, fixture.id)
        let pipeline = AnalysisPipeline(repository: repository)
        var state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        let before = try await repository.bundle(id)
        _ = try await repository.saveLabel(StrokeLabel(eventID: before.events[0].eventID, tWatch: before.events[0].tWatch, kind: .overhead, author: "player"), session: id)
        try await repository.setHands(racket: .left, watch: .left, session: id)
        state = try await pipeline.state(id)
        XCTAssertEqual(state, .queued)
        state = try await pipeline.run(id) { _, _ in }
        XCTAssertEqual(state, .done)
        let after = try await repository.bundle(id)
        XCTAssertEqual(after.info.racketHand, .left)
        XCTAssertFalse(after.work.namesStale)
        XCTAssertEqual(after.events.map(\.eventID), before.events.map(\.eventID))
        XCTAssertEqual(after.rows[0].kind, .overhead)
        XCTAssertEqual(after.positions, before.positions)
    }
}
