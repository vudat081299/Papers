import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

@MainActor
final class CloudSyncTests: XCTestCase {
    private let server = FakeServer()
    private let tokens = MemoryTokens()
    private let work = SessionFixture.temporary()
    private lazy var repository = SessionRepository(sessions: SessionFixture.temporary(), work: work)
    private let ledger = SessionFixture.temporary().appendingPathComponent("cloud.json")
    private var trials: [Trial] = []
    private var hrMax: Int?
    private var isBusy = false
    private let waits = Waits()
    private let clock = FakeClock()

    /// Every wait ends at once; its length is noted.
    private final class Waits: @unchecked Sendable {
        private let lock = NSLock()
        private var noted: [Double] = []
        /// A wait that is to go on for ever.
        var stopsAt = Double.infinity
        var all: [Double] { lock.withLock { noted } }
        func wait(_ seconds: Double) async throws {
            lock.withLock { noted.append(seconds) }
            if seconds >= stopsAt { try await Task.sleep(nanoseconds: 3_600_000_000_000) }
        }
    }

    private func makeCenter() -> CloudCenter {
        let (waits, clock) = (waits, clock)
        let center = CloudCenter(client: CloudClient(config: .fake, http: server, store: tokens), repository: repository, copies: CopyStore(folder: SessionFixture.temporary()), ledger: ledger, wait: { try await waits.wait($0) },
                                 now: { clock.now })
        center.surroundings = .init(isBusy: { self.isBusy }, answers: { WebAnswersSource(repository: self.repository, trials: self.trials, hrMax: self.hrMax) })
        return center
    }

    /// Signed in and willing, with everything sent that there is.
    private func makeSignedIn(_ email: String = "a@example.com") async throws -> CloudCenter {
        let center = makeCenter()
        await center.start()
        try await signIn(center, email)
        await center.agree()
        await center.syncNow()
        return center
    }

    private func signIn(_ center: CloudCenter, _ email: String) async throws {
        let account = try await center.client!.signIn(email: email, password: "password-" + email.prefix(1))
        await center.signedIn(account)
    }

    private func add(_ id: String, day: Int = 1, hasStrokes: Bool = true) async throws {
        var info = SessionInfo(sessionID: id, playerID: "secret-player", racketHand: .right, watchWrist: .right)
        info.startedAt = "2026-01-0\(day)T08:00:00Z"
        try await repository.create(info)
        guard hasStrokes else { return }
        let strokes = (0..<3).map { StrokeEvent(eventID: "\(id)-\($0)", tWatch: 10 + Double($0) * 5, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 0.9) }
        try await repository.write(StrokeFile(modelVersion: "m", strokes: strokes), SessionStore.File.strokes, session: id)
    }

    private func sent(_ id: String, _ user: String = "user-a") -> [String: Any]? { server.rows["session \(user) \(id)"] }
    private var puts: Int { server.uploads }
    private var answerWrites: Int { server.requests.filter { $0.url.path == "/rest/v1/answers" && $0.method != "GET" }.count }

    func testASessionDeletedOnTheWebStaysAwayUntilAskedFor() async throws {
        for (day, id) in ["one", "two", "three"].enumerated() { try await add(id, day: day + 1) }
        let center = try await makeSignedIn()
        XCTAssertEqual(puts, 3)
        server.deleteSession("two", of: "user-a")
        try await repository.updateInfo("two") { $0.drill = "changed" }
        await center.syncNow()
        XCTAssertNil(sent("two"))
        XCTAssertEqual(center.standings, ["one": .online, "two": .removed, "three": .online])
        XCTAssertTrue(repository.exists("two"))
        await center.syncNow()
        XCTAssertEqual(puts, 3)
        await center.restore("two")
        XCTAssertNotNil(sent("two"))
        XCTAssertEqual(center.standings["two"], .online)
    }

    /// Declared on the other wrist, a session has no swing speed on the web; put right on the iPhone, it must have one there too.
    func testCorrectedHandsReachTheWeb() async throws {
        try await add("one")
        try await repository.setHands(racket: .right, watch: .left, session: "one")
        let center = try await makeSignedIn()
        XCTAssertEqual((sent("one")?["data"] as? [String: Any])?["measures_swing"] as? Bool, false)
        try await repository.setHands(racket: .left, watch: .left, session: "one")
        center.changed()
        try await eventually("sent again") { puts == 2 && center.standings["one"] == .online }
        let data = try XCTUnwrap(sent("one")?["data"] as? [String: Any])
        XCTAssertEqual([data["racket_hand"] as? String, data["watch_wrist"] as? String], ["left", "left"])
        XCTAssertEqual(data["measures_swing"] as? Bool, true)
    }

    /// Deleted there after this pass has asked what the server has.
    func testADeletionOnTheWebDuringAPassIsKept() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        _ = try await repository.saveOutcome(.net, eventID: "one-0", tWatch: 10, session: "one")
        let server = server
        server.onRequest = { if $0.method != "GET", $0.url.path == "/rest/v1/sessions" { server.deleteSession("one", of: "user-a") } }
        await center.syncNow()
        XCTAssertNil(sent("one"))
        XCTAssertEqual(server.marks, ["user-a one"])
        XCTAssertEqual(center.standings["one"], .removed)
        server.onRequest = nil
        await center.restore("one")
        XCTAssertNotNil(sent("one"))
        XCTAssertEqual(server.marks, [])
        XCTAssertEqual(center.standings["one"], .online)
    }

    /// Nobody asked to be signed out, so they are told, and the file is kept.
    func testADamagedLedgerIsKeptAndTheLoginIsSaidToBeLost() async throws {
        try await add("one")
        _ = try await makeSignedIn()
        try Data("{".utf8).write(to: ledger)
        let center = makeCenter()
        await center.recall()
        await center.start()
        XCTAssertNil(center.account)
        XCTAssertTrue(center.hasLostLogin)
        XCTAssertNil(try tokens.load())
        XCTAssertEqual(try Data(contentsOf: ledger.appendingPathExtension("damaged")), Data("{".utf8))
        try await signIn(center, "a@example.com")
        await center.agree()
        try await eventually("sent") { center.standings["one"] == .online }
        XCTAssertFalse(center.hasLostLogin)
    }

    func testALedgerFromBeforeIsStillRead() throws {
        let old = #"{"owner":"user-a","fingerprint":"f","hash":"h","isRefused":false}"#
        XCTAssertNil(try JSONDecoder().decode(CloudLedger.Sent.self, from: Data(old.utf8)).isRemoved)
    }

    // MARK: What is sent

    func testNothingGoesOutBeforeThePlayerAgrees() async throws {
        try await add("one")
        let center = makeCenter()
        await center.start()
        try await signIn(center, "a@example.com")
        await center.syncNow()
        center.changed()
        XCTAssertEqual(puts, 0)
        XCTAssertEqual(center.standings, ["one": .waiting])
        XCTAssertNil(center.mark("one"))
        await center.agree()
        try await eventually("sent") { center.standings["one"] == .online }
        XCTAssertEqual(center.mark("one"), .online)
    }

    func testARowIsTheSessionOfTheFile() async throws {
        try await add("one", day: 1)
        try await add("two", day: 2)
        try await add("waiting", hasStrokes: false)
        let center = try await makeSignedIn()
        XCTAssertEqual(center.standings, ["one": .online, "two": .online, "waiting": .unfinished])
        XCTAssertNotNil(center.ledger.lastSync)
        XCTAssertNil(sent("waiting"))

        let row = try XCTUnwrap(server.requests.first { $0.method == "POST" && $0.url.path == "/rest/v1/sessions" }?.body)
        XCTAssertFalse(String(decoding: row, as: UTF8.self).contains("secret-player"))
        let first = try JSONSerialization.jsonObject(with: row) as? [String: Any]
        XCTAssertEqual(first?["session_id"] as? String, "two", "the newest first")
        XCTAssertEqual(first?["started_at"] as? String, "2026-01-02T08:00:00Z")
        struct Row: Decodable { let hash: String; let data: WebSession }
        let sent = try JSONDecoder().decode(Row.self, from: row)
        let session = try await repository.webSession(repository.bundle("two"))
        let made = try XCTUnwrap(session)
        XCTAssertEqual(sent.data, made)
        XCTAssertEqual(sent.hash, try CloudData(made).hash)
        XCTAssertNotNil(server.rows["answers user-a"]?["data"])
    }

    /// The private notes of one session cannot be read. Nobody knows whose it is, so it stays; the others go out.
    func testDamagedNotesHoldBackTheirOwnSessionAlone() async throws {
        for (day, id) in ["one", "two", "three"].enumerated() { try await add(id, day: day + 1) }
        try FileManager.default.createDirectory(at: work, withIntermediateDirectories: true)
        try Data("damaged".utf8).write(to: work.appendingPathComponent("two.json"))
        let center = try await makeSignedIn()
        XCTAssertEqual([center.standings["one"], center.standings["three"]], [.online, .online])
        XCTAssertNil(sent("two"))
        XCTAssertEqual(center.standings["two"], .unreadable)
        XCTAssertNotNil(center.ledger.lastSync)
    }

    func testASessionWithoutAWatchNeedsItsPlays() async throws {
        try await add("film", hasStrokes: false)
        let device = DeviceInfo(id: "d", kind: .phone, maker: "Apple", model: nil, os: nil, placement: .tripod, axes: nil, note: nil, channels: [])
        try await repository.write(FilmRecord(device: device, keeps: .all, fromT: 100, toT: 160, withoutWatch: true), SessionStore.File.film, session: "film")
        let center = try await makeSignedIn()
        XCTAssertEqual(center.standings, [:], "nothing was filmed, so nothing will ever be found")
        try Data([1]).write(to: VideoParts.video(1, in: repository.folder("film")))
        await center.syncNow()
        XCTAssertEqual(center.standings, ["film": .unfinished])
        try await repository.write(PlayFile(config: [:], hits: [], plays: []), SessionStore.File.plays, session: "film")
        await center.syncNow()
        XCTAssertEqual(center.standings, ["film": .online])
        XCTAssertNil(server.rows["answers user-a"], "it has no strokes to answer from")
    }

    /// After an update of the app, a session whose samples are gone goes out once more, with the numbers it had.
    func testOldCurvesOfALostRecordingGoOutOnce() async throws {
        try await add("one")
        let manifest = MotionManifest(sessionID: "one", sampleRate: 100, sampleCount: 3000, firstT: 0, lastT: 30, gaps: [], marks: [],
                                      chunks: [MotionChunkInfo(index: 0, count: 3000, crc32: 1, bytes: 1)], device: nil)
        try await repository.write(manifest, SessionStore.File.manifest, session: "one")
        let records = (0..<3).map { CurveFile.Record(eventID: "one-\($0)", tWatch: 10 + Double($0) * 5, curve: [Int?](repeating: 700, count: 101)) }
        try await repository.write(CurveFile(wristFromS: nil, wristStepS: nil, curves: records), SessionStore.File.curves, session: "one")
        let center = try await makeSignedIn()
        let data = try XCTUnwrap(sent("one")?["data"] as? [String: Any]), strokes = try XCTUnwrap(data["strokes"] as? [[String: Any]])
        XCTAssertEqual(strokes.map { ($0["curve"] as? [Int])?.count }, [101, 101, 101])
        XCTAssertTrue(strokes.allSatisfy { $0["wrist"] is NSNull && $0["snap_s"] is NSNull })
        XCTAssertEqual(data["wrist_from_s"] as? Double, -0.6)
        XCTAssertEqual(center.standings["one"], .online)
        await center.syncNow()
        XCTAssertEqual(puts, 1)
    }

    func testOnlyWhatChangedGoesOutAgain() async throws {
        try await add("one")
        try await add("two", day: 2)
        let center = try await makeSignedIn()
        server.clearLog()
        await center.syncNow()
        XCTAssertEqual(server.requests.filter { $0.method != "GET" }.count, 0)

        // The same numbers in a newer file.
        let file = repository.folder("one").appendingPathComponent(SessionStore.File.strokes)
        try FileManager.default.setAttributes([.modificationDate: Date(timeIntervalSinceNow: 60)], ofItemAtPath: file.path)
        await center.syncNow()
        XCTAssertEqual(server.requests.filter { $0.method != "GET" }.count, 0)
        XCTAssertEqual(center.standings["one"], .online)

        _ = try await repository.saveOutcome(.net, eventID: "one-0", tWatch: 10, session: "one")
        center.changed()
        try await eventually("sent again") { self.puts == 1 && center.activity == .idle && center.standings["one"] == .online }
        XCTAssertEqual(answerWrites, 1)
        XCTAssertTrue(waits.all.contains(30))
    }

    /// An app that writes more about a session sends every one again.
    func testASessionSentInAnOlderFormGoesOutAgain() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        let old = repository.fingerprint("one", schema: TennisConfig.webSchema - 1)
        var kept = CloudLedger()
        kept.sessions["one"] = .init(owner: "user-a", fingerprint: old, hash: "0")
        let survey = try await CloudSurvey.read(repository, kept, for: "user-a")
        XCTAssertEqual(survey.standings, ["one": .waiting])
        XCTAssertEqual(center.standings, ["one": .online])
        let id = try XCTUnwrap((sent("one")?["data"] as? [String: Any])?["player_id"] as? String)
        XCTAssertNotNil(UUID(uuidString: id))
        XCTAssertEqual(id, WebPlayer.id(), "the same every time")
    }

    func testTheFingerprintLeavesOutFilmAndLog() async throws {
        try await add("one")
        let before = repository.fingerprint("one")
        for name in ["video.mov", "frames.tfrm", "log.txt"] { try Data([1]).write(to: repository.folder("one").appendingPathComponent(name)) }
        XCTAssertEqual(repository.fingerprint("one"), before)
        _ = try await repository.saveLabel(StrokeLabel(eventID: "one-0", tWatch: 10, kind: .backhand, author: "player"), session: "one")
        XCTAssertNotEqual(repository.fingerprint("one"), before)
    }

    func testATrialChangesTheAnswersAlone() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        server.clearLog()
        try await repository.appendBlock(BlockRecord(blockID: "b", trialID: "t", startT: 0, endT: 20, drill: "d", arm: "old", plannedStrokes: 3, plannedBlocks: 2), session: "one")
        var trial = Trial.draw(name: "n", oldWay: "a", newWay: "b", blocksPerArm: 13, strokesPerBlock: 10, seed: 1)
        trial.id = "t"
        trial.record(index: 0, sessionID: "one")
        await center.syncNow()
        XCTAssertEqual([puts, answerWrites], [1, 0], "without the trial the answers are the same")
        trials = [trial]
        await center.syncNow()
        XCTAssertEqual([puts, answerWrites], [1, 1])
    }

    func testANewHeartMaxChangesTheAnswersAlone() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        func told() -> Any? { (server.rows["answers user-a"]?["data"] as? [String: Any])?["hr_max_bpm"] }
        XCTAssertTrue(told() is NSNull, "nobody gave one")
        server.clearLog()
        hrMax = 185
        await center.syncNow()
        XCTAssertEqual([puts, answerWrites], [0, 1])
        XCTAssertEqual(told() as? Int, 185)
        await center.syncNow()
        XCTAssertEqual(answerWrites, 1)
        hrMax = nil
        await center.syncNow()
        XCTAssertTrue(told() is NSNull)
    }

    // MARK: Trouble

    func testWithoutANetworkItWaitsAndComesBack() async throws {
        let center = try await makeSignedIn()
        try await add("one")
        waits.stopsAt = 20
        server.isOnline = false
        await center.syncNow()
        XCTAssertEqual(center.activity, .failed(.offline))
        XCTAssertEqual(center.standings["one"], .waiting)
        XCTAssertNotNil(center.account)
        // The next try is planned by a task of its own.
        try await eventually("planned") { (24...36).contains(waits.all.last ?? 0) }
        // Changes do not bring the next try forward.
        let tries = server.requests.count
        center.changed()
        try await Task.sleep(nanoseconds: 50_000_000)
        XCTAssertEqual(server.requests.count, tries)

        server.isOnline = true
        center.wake()
        try await eventually("sent") { center.standings["one"] == .online && center.activity == .idle }
    }

    func testPauses() {
        XCTAssertEqual([1, 2, 3, 7, 8, 40].map(CloudCenter.pause), [30, 60, 120, 1920, 3600, 3600])
    }

    /// The row arrived, its answer did not.
    func testALostAnswerLeavesNoSecondRow() async throws {
        let center = try await makeSignedIn()
        try await add("one")
        waits.stopsAt = 20
        let server = server
        server.onRequest = { if $0.method == "POST" { server.answer(.failure(URLError(.timedOut))) } }
        await center.syncNow()
        // Deleted before it is known whether it ever arrived.
        try await repository.delete("one")
        server.onRequest = nil
        server.clearLog()
        await center.syncNow()
        XCTAssertEqual(server.count("DELETE", "/rest/v1/sessions"), 1)
        XCTAssertEqual(center.ledger.sessions, [:])
    }

    func testARefusedSessionDoesNotHoldBackTheOthers() async throws {
        try await add("one")
        try await add("two", day: 2)
        server.refused = ["two"]
        let center = try await makeSignedIn()
        XCTAssertEqual(center.standings, ["one": .online, "two": .refused])
        XCTAssertEqual(center.activity, .idle)
        server.clearLog()
        center.wake()
        try await eventually("looked") { center.activity == .idle && self.waits.all.last == 0 }
        XCTAssertEqual(puts, 0, "not offered again by itself")
        server.refused = []
        await center.syncNow()
        XCTAssertEqual(center.standings["two"], .online)
    }

    func testADamagedSessionDoesNotHoldBackTheOthers() async throws {
        try await add("one")
        try await add("two", day: 2)
        try Data("{".utf8).write(to: repository.folder("two").appendingPathComponent(SessionStore.File.labels))
        let center = try await makeSignedIn()
        XCTAssertEqual(center.standings, ["one": .online, "two": .waiting])
        XCTAssertNotNil(sent("one"))
    }

    func testTwoPassesNeverOverlap() async throws {
        for index in 1...4 { try await add("s\(index)", day: index) }
        let center = makeCenter()
        await center.start()
        try await signIn(center, "a@example.com")
        waits.stopsAt = 0
        await center.agree()
        server.onRequest = { _ in try? await Task.sleep(nanoseconds: 10_000_000) }
        async let first: Void = center.syncNow()
        async let second: Void = center.syncNow()
        async let third: Void = center.hurry()
        _ = await (first, second, third)
        XCTAssertEqual(puts, 4)
    }

    func testNothingRunsWhileTheCameraIsOn() async throws {
        let center = try await makeSignedIn()
        try await add("one")
        isBusy = true
        waits.stopsAt = 20
        await center.syncNow()
        XCTAssertEqual(puts, 0)
    }

    /// The camera is on when the next try is due.
    func testATryDuringARecordingIsNotLost() async throws {
        let center = try await makeSignedIn()
        try await add("one")
        server.isOnline = false
        isBusy = true
        waits.stopsAt = 20
        center.wake()
        try await eventually("put off") { waits.all.last == 30 }
        // Leaving the app sends what is put off.
        (isBusy, server.isOnline) = (false, true)
        await center.hurry()
        XCTAssertEqual(center.standings["one"], .online)
    }

    /// The server gives up on one session every time; its own trouble, not that of the others.
    func testTroubleWithOneSessionDoesNotHoldBackTheOthers() async throws {
        let center = try await makeSignedIn()
        try await add("old", day: 1)
        try await add("new", day: 2)
        waits.stopsAt = 20
        let server = server
        server.onRequest = {
            if $0.method == "POST", $0.url.path == "/rest/v1/sessions", String(decoding: $0.body!, as: UTF8.self).contains(#""session_id":"new""#) {
                server.answer(.success(FakeServer.refusal(500, "57014")))
            }
        }
        await center.syncNow()
        XCTAssertEqual(center.standings, ["new": .waiting, "old": .online])
        XCTAssertNotNil(server.rows["answers user-a"])
        XCTAssertEqual(center.activity, .failed(.refused(status: 500, code: "57014")))
        try await eventually("planned") { (24...36).contains(waits.all.last ?? 0) }
        server.onRequest = nil
        await center.syncNow()
        XCTAssertEqual(center.standings["new"], .online)
        XCTAssertEqual(center.activity, .idle)
    }

    func testALostNetworkStopsThePass() async throws {
        let center = try await makeSignedIn()
        try await add("old", day: 1)
        try await add("new", day: 2)
        waits.stopsAt = 20
        let server = server
        server.onRequest = { if $0.method == "POST" { server.answer(.failure(URLError(.timedOut))) } }
        server.clearLog()
        await center.syncNow()
        XCTAssertEqual([puts, answerWrites], [1, 0])
        XCTAssertEqual(center.activity, .failed(.offline))
    }

    // MARK: How soon

    /// The player goes through the strokes of one session and says how each ended.
    func testEditsOneAfterTheOtherGoOutTogether() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        waits.stopsAt = 20
        server.clearLog()
        for index in 0..<3 {
            _ = try await repository.saveOutcome(.net, eventID: "one-\(index)", tWatch: 10 + Double(index) * 5, session: "one")
            clock.now += 20
            center.changed()
            try await eventually("seen") { center.standings["one"] == .waiting && waits.all.last == 30 }
        }
        XCTAssertEqual(server.requests.count, 0)
        await center.hurry()
        XCTAssertEqual(puts, 1)
        XCTAssertEqual(center.standings["one"], .online)
    }

    /// Somebody who never stops for half a minute still sees it on the web.
    func testEndlessEditsGoOutAfterTwoMinutes() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        waits.stopsAt = 1
        for (seconds, pause) in [(0.0, 30.0), (80, 30), (25, 15), (100, 0)] {
            clock.now += seconds
            _ = try await repository.saveOutcome(seconds == 80 ? .net : .out, eventID: "one-0", tWatch: 10, session: "one")
            center.changed()
            try await eventually("\(pause)") { waits.all.last == pause }
        }
        try await eventually("sent") { puts == 2 && center.standings["one"] == .online }
        // The two minutes begin anew.
        _ = try await repository.saveOutcome(.net, eventID: "one-1", tWatch: 15, session: "one")
        center.changed()
        try await eventually("anew") { waits.all.last == 30 }
    }

    func testANewSessionDoesNotWaitForTheEdits() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        waits.stopsAt = 20
        _ = try await repository.saveOutcome(.net, eventID: "one-0", tWatch: 10, session: "one")
        try await add("two", day: 2)
        center.changed()
        try await eventually("sent") { center.standings == ["one": .online, "two": .online] }
        XCTAssertTrue(waits.all.contains(4))
    }

    // MARK: Deleting, accounts

    func testADeletedSessionIsDeletedOnTheWebEvenLater() async throws {
        try await add("one")
        try await add("two", day: 2)
        var center = try await makeSignedIn()
        waits.stopsAt = 20
        server.isOnline = false
        try await repository.delete("one")
        await center.syncNow()
        XCTAssertNotNil(sent("one"))

        // The app was closed meanwhile.
        center = makeCenter()
        server.isOnline = true
        await center.start()
        try await eventually("deleted") { self.sent("one") == nil }
        XCTAssertNotNil(sent("two"))
        // The last one takes the answers with it.
        try await repository.delete("two")
        await center.syncNow()
        XCTAssertEqual(Array(server.rows.keys), [])
    }

    func testAJoinedSessionLeavesOneRow() async throws {
        try await add("watch")
        try await add("phone", day: 2)
        let center = try await makeSignedIn()
        try Data([1]).write(to: repository.videoURL("phone"))
        try await repository.merge(video: "phone", intoWatch: "watch")
        await center.syncNow()
        XCTAssertNil(sent("phone"))
        XCTAssertNotNil(sent("watch"))
        XCTAssertEqual(server.marks, [])
        let owner = try await repository.work("watch").owner
        XCTAssertEqual(owner, "user-a")
    }

    func testAnotherAccountDoesNotGetTheSessions() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        await center.signOut()
        XCTAssertNil(center.account)
        XCTAssertNil(try tokens.load())
        XCTAssertNotNil(sent("one"), "signing out keeps the web")

        try await add("two", day: 2)
        try await signIn(center, "b@example.com")
        XCTAssertFalse(center.hasAgreed, "every account is asked")
        await center.agree()
        await center.syncNow()
        XCTAssertEqual(center.standings, ["one": .foreign, "two": .online])
        XCTAssertNil(sent("one", "user-b"))
        XCTAssertNotNil(sent("two", "user-b"))

        // Deleted while the other one is signed in: the row goes once its owner is back.
        try await repository.delete("one")
        await center.syncNow()
        XCTAssertNotNil(sent("one"))
        await center.signOut()
        try await signIn(center, "a@example.com")
        await center.syncNow()
        XCTAssertNil(sent("one"))
        XCTAssertEqual(center.standings["two"], .foreign)
    }

    func testDeletingTheAccountFreesTheSessions() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        server.isOnline = false
        do {
            try await center.deleteAccount()
            XCTFail("the server did not hear it")
        } catch { XCTAssertEqual(error as? CloudError, .offline) }
        XCTAssertNotNil(center.account)

        server.isOnline = true
        try await center.deleteAccount()
        XCTAssertNil(center.account)
        XCTAssertTrue(server.rows.isEmpty)
        XCTAssertTrue(repository.exists("one"))
        try await signIn(center, "b@example.com")
        await center.agree()
        await center.syncNow()
        XCTAssertNotNil(sent("one", "user-b"))
    }

    func testAnAccountDeletedOnTheWebAndMadeAnew() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        server.deleteAccount("a@example.com")
        try await add("two", day: 2)
        await center.syncNow()
        XCTAssertTrue(center.hasLostLogin)
        server.accounts["a@example.com"] = .init(id: "user-a2", password: "password-a")
        try await signIn(center, "a@example.com")
        XCTAssertFalse(center.hasAgreed)
        await center.agree()
        await center.syncNow()
        XCTAssertEqual(center.standings, ["one": .online, "two": .online])
        XCTAssertNotNil(sent("one", "user-a2"))
    }

    func testALoginThatTheServerEnded() async throws {
        try await add("one")
        let center = try await makeSignedIn()
        server.endLogins()
        try await add("two", day: 2)
        await center.syncNow()
        XCTAssertNil(center.account)
        XCTAssertTrue(center.hasLostLogin)
        try await signIn(center, "a@example.com")
        XCTAssertFalse(center.hasLostLogin)
        XCTAssertTrue(center.hasAgreed, "asked once")
        try await eventually("sent") { center.standings == ["one": .online, "two": .online] }
    }

    func testStarts() async throws {
        let center = try await makeSignedIn()
        XCTAssertNotNil(center.account)
        // Before the first unlock nobody is signed out.
        tokens.isLocked = true
        let locked = makeCenter()
        await locked.start()
        XCTAssertNotNil(locked.account)
        tokens.isLocked = false
        // A new installation finds the old login in the keychain. No older app runs beside it, so these two must not write any more.
        for old in [center, locked] {
            await old.setAutomatic(false)
            await old.syncNow()
        }
        try FileManager.default.removeItem(at: ledger)
        let fresh = makeCenter()
        await fresh.start()
        XCTAssertNil(fresh.account)
        XCTAssertNil(try tokens.load())
    }

    func testWithoutAServerNothingHappens() async throws {
        let center = CloudCenter(client: nil, repository: repository, copies: CopyStore(folder: SessionFixture.temporary()), ledger: ledger)
        await center.start()
        center.changed()
        center.wake()
        await center.syncNow()
        XCTAssertFalse(center.isOpen)
        XCTAssertFalse(FileManager.default.fileExists(atPath: ledger.path))
    }

    /// Somebody looks at the web page and waits for the session that was just watched live.
    func testAnAwaitedSessionGoesAtOnce() async throws {
        let center = try await makeSignedIn()
        server.isOnline = false
        waits.stopsAt = 10
        try await add("other")
        await center.syncNow()
        try await eventually("waits for its next try") { waits.all.last! >= 24 }
        center.expect("one")
        center.changed()
        try await eventually("looked") { center.standings["other"] == .waiting }
        XCTAssertGreaterThanOrEqual(waits.all.last!, 24, "its analysis is not over")

        server.isOnline = true
        try await add("one", day: 2)
        center.changed()
        try await eventually("sent") { center.standings["one"] == .online }
        XCTAssertEqual(waits.all.last, 0)
        XCTAssertNotNil(sent("one"))
    }

    func testOffMeansOnlyByHand() async throws {
        let center = try await makeSignedIn()
        await center.setAutomatic(false)
        try await add("one")
        center.changed()
        center.wake()
        try await eventually("looked") { center.standings["one"] == .waiting }
        XCTAssertEqual(puts, 0)
        await center.syncNow()
        XCTAssertEqual(puts, 1)
    }

    func testAgreementWithAShorterListIsAskedAgain() throws {
        var ledger = CloudLedger()
        ledger.agreed = ["u"]
        ledger.known = ["u": "a@b.c"]
        let kept = try TennisJSON.decode(CloudLedger.self, from: JSONEncoder().encode(ledger))
        XCTAssertEqual(kept, ledger)
        var old = try XCTUnwrap(JSONSerialization.jsonObject(with: JSONEncoder().encode(ledger)) as? [String: Any])
        old["terms"] = nil
        let read = try TennisJSON.decode(CloudLedger.self, from: JSONSerialization.data(withJSONObject: old))
        XCTAssertEqual(read.agreed, [])
        XCTAssertEqual(read.known, ledger.known)
    }
}
