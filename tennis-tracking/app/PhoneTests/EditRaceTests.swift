import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Two things at once: a tap while the page is read again, two taps in a row, a recording that is joined while its screen is open.
@MainActor
final class EditRaceTests: XCTestCase {
    private static let shift = SessionFixture.videoStart - 5000

    private func open() async throws -> ReviewModel {
        let fixture = try SessionFixture()
        try await fixture.send()
        try await fixture.addVideo()
        let strokes = [5010.0, 5015, 5080, 5140].enumerated().map { index, t in
            StrokeEvent(eventID: "\(index)", tWatch: t, tVideo: t + Self.shift, peakDPS: 900, kind: .forehand, confidence: 1)
        }
        try await fixture.repository.saveStrokes(StrokeFile(modelVersion: "m", strokes: strokes), from: fixture.repository.bundle(fixture.id))
        try await fixture.repository.write(SyncRecord(a: 1, b: Self.shift, status: .ok), SessionStore.File.sync, session: fixture.id)
        let model = ReviewModel(app: AppModel(repository: fixture.repository, support: SessionFixture.temporary()), sessionID: fixture.id)
        await model.load()
        return model
    }

    func testAResultTappedWhileThePageIsReadStaysOnScreen() async throws {
        let model = try await open()
        for round in 0..<300 {
            let outcome: ShotOutcome = round % 2 == 0 ? .in : .out
            let id = "\(round % 4)", item = try XCTUnwrap(model.item(id))
            let load = Task { await model.load() }
            for _ in 0..<(round % 5) { await Task.yield() }
            await model.setOutcome(outcome, for: item)
            await load.value
            guard model.item(id)?.outcome == outcome else { return XCTFail("lost in round \(round)") }
        }
    }

    func testTwoTapsAddOneStroke() async throws {
        let model = try await open()
        let time = SessionFixture.videoStart + 50
        async let first = model.add(at: time, kind: .forehand)
        async let second = model.add(at: time, kind: .forehand)
        let added = await [first, second]
        XCTAssertEqual(added.filter { $0 }.count, 1)
        XCTAssertEqual(model.items.filter(\.isAdded).count, 1)
        XCTAssertNil(model.error)

        // Once more at the same place, later: nothing is added, and the player hears why.
        let again = await model.add(at: time + 0.1, kind: .backhand)
        XCTAssertFalse(again)
        XCTAssertEqual(model.items.filter(\.isAdded).count, 1)
        XCTAssertNotNil(model.error)
        let next = await model.add(at: time + 2, kind: .backhand)
        XCTAssertTrue(next)
        XCTAssertEqual(model.items.filter(\.isAdded).count, 2)
    }

    /// The last file of the Watch comes while the film is being closed, so the two are joined before the camera screen asks for it.
    func testAFilmJoinedMeanwhileIsFoundUnderItsNewName() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        let app = AppModel(repository: fixture.repository, support: SessionFixture.temporary())
        var phone = SessionInfo(playerID: "p", racketHand: .right, watchWrist: .right)
        phone.sessionID = "phone"
        try await app.repository.create(phone)
        try await fixture.addVideo(to: "phone")
        try await app.repository.updateWork("phone") { $0.watchSessionID = fixture.id }
        await app.reload()
        XCTAssertNil(app.replaced["phone"])
        let isJoined = await app.merge(video: "phone", intoWatch: fixture.id)
        XCTAssertTrue(isJoined)
        // A screen that shows the old recording moves on to this one.
        XCTAssertEqual(app.replaced["phone"], fixture.id)
        let id = await app.recordingFinished("phone")
        XCTAssertEqual(id, fixture.id)
        XCTAssertNil(app.analysis.states["phone"])
    }

    func testTheFilmMayGoWhenTheAppCannotGoOn() async throws {
        let model = try await open()
        XCTAssertFalse(model.canDeleteVideo(.queued))
        XCTAssertFalse(model.canDeleteVideo(.needsCalibration), "the player can answer, or skip it")
        for state in [AnalysisState.done, .blocked(""), .failed("")] { XCTAssertTrue(model.canDeleteVideo(state), "\(state)") }
        XCTAssertFalse(DeletionWarning.video(.done, isFilmOnly: false, open: 0).contains("không làm được nữa"))
        XCTAssertTrue(DeletionWarning.video(.blocked(""), isFilmOnly: false, open: 2).contains("không làm được nữa"))
        XCTAssertTrue(DeletionWarning.video(.blocked(""), isFilmOnly: false, open: 2).contains("Còn 2 cú chưa chấm"))

        try await model.app.repository.deleteVideo(model.sessionID)
        await model.load()
        XCTAssertFalse(model.canDeleteVideo(.done))
    }

    func testTheFilmStaysWhileNothingElseIsThere() async throws {
        let fixture = try SessionFixture()
        try await fixture.send()
        try await fixture.addVideo()
        let model = ReviewModel(app: AppModel(repository: fixture.repository, support: SessionFixture.temporary()), sessionID: fixture.id)
        await model.load()
        XCTAssertFalse(model.canDeleteVideo(.failed("")), "without strokes there are no numbers to keep")
    }

    func testTheWarningSpeaksOfTheWebOnlyWhenTheSessionIsThere() throws {
        func holds(signedIn: String? = "me", _ sent: CloudLedger.Sent?) -> Bool {
            var ledger = CloudLedger()
            ledger.account = signedIn.map { CloudAccount(userID: $0, email: "a@b.c") }
            ledger.sessions["s"] = sent
            return DeletionWarning.isOnWeb("s", ledger)
        }
        let sent = CloudLedger.Sent(owner: "me", fingerprint: "f", hash: "h")
        XCTAssertTrue(holds(sent))
        XCTAssertFalse(holds(nil))
        XCTAssertFalse(holds(.init(owner: "me", fingerprint: nil, hash: nil)), "nothing has gone out")
        XCTAssertTrue(holds(.init(owner: "me", tried: "h")), "the server has not answered, and may have it")
        XCTAssertFalse(holds(.init(owner: "me", fingerprint: "f", hash: "h", isRemoved: true)), "deleted there already")
        XCTAssertFalse(holds(signedIn: "other", sent), "this account may not delete it")
        XCTAssertFalse(holds(signedIn: nil, sent))

        XCTAssertEqual(DeletionWarning.session(isFilmOnly: true, hasMotion: false, isOnWeb: false), "Không lấy lại được.")
        XCTAssertFalse(DeletionWarning.session(isFilmOnly: false, hasMotion: true, isOnWeb: false).contains("web"))
        let text = DeletionWarning.session(isFilmOnly: false, hasMotion: true, isOnWeb: true)
        XCTAssertTrue(text.contains("mất trên web"))
        XCTAssertTrue(text.contains("iPhone khác"))
        XCTAssertTrue(text.contains("trên Watch"))
    }

    /// The film is being replaced: whoever closes the screen waits for that before the page is read again.
    func testEndingLongWorkWaitsForWhatCannotBeStopped() async throws {
        let work = LongWork<Int>()
        nonisolated(unsafe) var isReplaced = false
        work.start(problem: { _ in FilmProblem(text: "") }) { _ in
            await Task {
                try? await Task.sleep(for: .milliseconds(200))
                isReplaced = true
            }.value
            return 1
        }
        try await Task.sleep(for: .milliseconds(20))
        await work.end()
        XCTAssertTrue(isReplaced)
        XCTAssertFalse(work.isRunning)
    }
}
