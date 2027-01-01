import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// One account, several phones: each with its own sessions, trials, heart rate and ledger.
@MainActor
final class CloudSharingTests: XCTestCase {
    private let server = FakeServer()

    @MainActor
    private final class Phone {
        var repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
        var ledger = SessionFixture.temporary().appendingPathComponent("cloud.json")
        var trials: [Trial] = []
        var hrMax: Int?
        private(set) var center: CloudCenter!
        private let server: FakeServer

        init(_ server: FakeServer) { self.server = server }

        func signIn() async throws {
            let client = CloudClient(config: .fake, http: server, store: MemoryTokens())
            center = CloudCenter(client: client, repository: repository, ledger: ledger)
            center.surroundings = .init(answers: { WebAnswersSource(repository: self.repository, trials: self.trials, hrMax: self.hrMax) })
            await center.start()
            await center.signedIn(try await client.signIn(email: "a@example.com", password: "password-a"))
            await center.agree()
            // Only when a test says so.
            await center.setAutomatic(false)
            await center.syncNow()
        }

        func add(_ id: String, strokes: Int = 3, trial: String? = nil) async throws {
            var info = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right)
            info.startedAt = "2026-01-01T08:00:00Z"
            try await repository.create(info)
            let events = (0..<strokes).map { StrokeEvent(eventID: "\(id)-\($0)", tWatch: 10 + Double($0) * 5, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 0.9) }
            try await repository.write(StrokeFile(modelVersion: "m", strokes: events), SessionStore.File.strokes, session: id)
            if let trial { try await play(trial, in: id) }
        }

        /// The app was installed again and its sessions came back; what it remembers about the web did not.
        func reinstall() async throws {
            await center.signOut()
            ledger = SessionFixture.temporary().appendingPathComponent("cloud.json")
            for info in try await repository.sessions() { try await repository.updateWork(info.sessionID) { $0.owner = nil } }
            try await signIn()
        }

        func play(_ id: String, in session: String) async throws {
            try await repository.appendBlock(BlockRecord(blockID: "b", trialID: id, startT: 0, endT: 20, drill: "d", arm: "old", plannedStrokes: 3, plannedBlocks: 2), session: session)
            var trial = Trial.draw(name: id, oldWay: "a", newWay: "b", blocksPerArm: 13, strokesPerBlock: 10, seed: 1)
            trial.id = id
            trial.record(index: 0, sessionID: session)
            trials.append(trial)
        }
    }

    private func phone() -> Phone { Phone(server) }
    private func answers() throws -> WebAnswers? {
        guard let data = server.rows["answers user-a"]?["data"] else { return nil }
        return try JSONDecoder().decode(WebAnswers.self, from: JSONSerialization.data(withJSONObject: data))
    }
    private var answerWrites: Int { server.requests.filter { $0.url.path == "/rest/v1/answers" && $0.method != "GET" }.count }

    // MARK: Answers

    func testANewPhoneKeepsWhatItDoesNotKnow() async throws {
        let old = phone()
        old.hrMax = 185
        try await old.add("one", trial: "t")
        try await old.signIn()
        let before = try XCTUnwrap(answers())
        XCTAssertEqual([before.hrMaxBpm, before.trials.count], [185, 1])

        let new = phone()
        try await new.add("two")
        try await new.signIn()
        let after = try XCTUnwrap(answers())
        XCTAssertEqual(after.hrMaxBpm, 185)
        XCTAssertEqual(after.trials, before.trials)
        XCTAssertEqual(server.rows["answers user-a"]?["hash"] as? String, try CloudData(after).hash, "the hash is the one of the merged row")
    }

    func testWhatItsOwnPhoneTakesBackGoesAway() async throws {
        let old = phone(), new = phone()
        old.hrMax = 185
        try await old.add("one", trial: "t")
        try await old.add("three", trial: "u")
        try await old.signIn()
        try await new.add("two", trial: "v")
        try await new.signIn()
        XCTAssertEqual(try answers()?.trials.map(\.trialID), ["t", "u", "v"])

        old.hrMax = nil
        old.trials.removeAll { $0.id == "t" }
        await old.center.syncNow()
        XCTAssertNil(try XCTUnwrap(answers()).hrMaxBpm)
        XCTAssertEqual(try answers()?.trials.map(\.trialID), ["u", "v"], "the trial of the other phone stays")
    }

    func testTwoPhonesEachKeepTheirOwn() async throws {
        let first = phone(), second = phone()
        first.hrMax = 185
        try await first.add("one")
        try await first.signIn()
        second.hrMax = 190
        try await second.add("two")
        try await second.signIn()
        XCTAssertEqual(try answers()?.hrMaxBpm, 190, "the phone that knows one says it")
        first.hrMax = nil
        await first.center.syncNow()
        XCTAssertEqual(try answers()?.hrMaxBpm, 190, "only the 185 was its own")
    }

    func testNothingNewMeansNoRequestForTheAnswers() async throws {
        let first = phone(), second = phone()
        first.hrMax = 185
        try await first.add("one", trial: "t")
        try await first.signIn()
        try await second.add("two")
        try await second.signIn()
        server.clearLog()
        for _ in 0..<2 {
            await first.center.syncNow()
            await second.center.syncNow()
        }
        XCTAssertEqual(server.requests.filter { $0.method != "GET" || $0.url.path != "/rest/v1/sessions" }.count, 0)
    }

    /// The other phone writes between the reading and the writing of this one.
    func testAWriteInBetweenIsNotLost() async throws {
        let old = phone()
        old.hrMax = 185
        try await old.add("one")
        try await old.signIn()
        var theirs = try XCTUnwrap(answers())
        theirs.hrMaxBpm = 190
        let other = try CloudData(theirs), json = try JSONSerialization.jsonObject(with: other.json) as! [String: Any]
        try await old.play("t", in: "one")
        old.hrMax = nil
        let server = server, once = Once()
        server.onRequest = { if $0.method == "PATCH", once.isFirst() { server.setAnswers(json, hash: other.hash, of: "user-a") } }
        await old.center.syncNow()
        XCTAssertEqual(old.center.activity, .idle)
        XCTAssertEqual(try answers()?.hrMaxBpm, 190)
        XCTAssertEqual(try answers()?.trials.map(\.trialID), ["t"])
    }

    /// The row arrived and its answer did not; what was in it is still known to be from here.
    func testAValueOfALostAnswerCanBeCleared() async throws {
        let old = phone()
        try await old.add("one")
        try await old.signIn()
        old.hrMax = 185
        let server = server
        server.onRequest = { if $0.method == "PATCH" { server.answer(.failure(URLError(.timedOut))) } }
        await old.center.syncNow()
        XCTAssertEqual(old.center.activity, .failed(.offline))
        server.onRequest = nil
        var arrived = try XCTUnwrap(answers())
        arrived.hrMaxBpm = 185
        let row = try CloudData(arrived)
        server.setAnswers(try JSONSerialization.jsonObject(with: row.json), hash: row.hash, of: "user-a")
        old.hrMax = nil
        await old.center.syncNow()
        XCTAssertNil(try XCTUnwrap(answers()).hrMaxBpm)
    }

    /// A ledger written by the app before this one knows the hash of its row alone.
    func testALedgerFromBeforeStillClears() async throws {
        for isOwn in [true, false] {
            let old = phone()
            old.hrMax = 185
            try await old.add("one")
            try await old.signIn()
            await old.center.signOut()
            var json = try JSONSerialization.jsonObject(with: Data(contentsOf: old.ledger)) as! [String: Any]
            let hash = isOwn ? server.rows["answers user-a"]!["hash"]! : "0000000000000000"
            json["answers"] = ["user-a": ["owner": "user-a", "fingerprint": "f", "hash": hash, "isRefused": false]]
            old.ledger = SessionFixture.temporary().appendingPathComponent("cloud.json")
            try FileManager.default.createDirectory(at: old.ledger.deletingLastPathComponent(), withIntermediateDirectories: true)
            try JSONSerialization.data(withJSONObject: json).write(to: old.ledger)
            old.hrMax = nil
            try await old.signIn()
            XCTAssertEqual(try XCTUnwrap(answers()).hrMaxBpm, isOwn ? nil : 185)
        }
    }

    func testAPhoneWithoutStrokesLeavesTheAnswersOfAnother() async throws {
        let first = phone(), second = phone()
        first.hrMax = 185
        try await first.add("one", trial: "t")
        try await first.signIn()
        let before = try answers()
        try await second.signIn()
        XCTAssertEqual(try answers(), before)
        try await second.add("two", trial: "u")
        await second.center.syncNow()
        XCTAssertEqual(try answers()?.trials.map(\.trialID), ["t", "u"])
        try await second.repository.delete("two")
        await second.center.syncNow()
        XCTAssertEqual(try answers()?.trials.map(\.trialID), ["t"])
        try await first.repository.delete("one")
        await first.center.syncNow()
        XCTAssertNil(try answers(), "no session is left")
    }

    // MARK: Sessions deleted on the web page

    func testADeletedSessionStaysAwayAfterANewInstallation() async throws {
        let phone = phone()
        for id in ["one", "two", "three", "four"] { try await phone.add(id) }
        try await phone.signIn()
        for id in ["one", "two", "three"] { server.deleteSession(id, of: "user-a") }
        server.clearLog()
        try await phone.reinstall()
        XCTAssertEqual(phone.center.standings, ["one": .removed, "two": .removed, "three": .removed, "four": .online])
        XCTAssertEqual(server.count("POST", "/rest/v1/sessions"), 1)
        let owner = try await phone.repository.work("one").owner
        XCTAssertEqual(owner, "user-a", "another account does not get it either")

        // A change does not bring it back, and nothing unknown is left to ask about.
        try await phone.repository.updateInfo("one") { $0.drill = "changed" }
        server.clearLog()
        await phone.center.syncNow()
        XCTAssertEqual(server.requests.filter { $0.url.path != "/rest/v1/sessions" || $0.method != "GET" }.count, 0)
    }

    func testSendingAgainClearsTheMark() async throws {
        let phone = phone()
        for id in ["one", "two"] { try await phone.add(id) }
        try await phone.signIn()
        server.deleteSession("one", of: "user-a")
        try await phone.reinstall()
        XCTAssertEqual(phone.center.standings["one"], .removed)

        // The wish outlives a lost network.
        let server = server
        server.onRequest = { if $0.method == "POST", $0.url.path == "/rest/v1/sessions" { server.answer(.failure(URLError(.timedOut))) } }
        await phone.center.restore("one")
        XCTAssertEqual(phone.center.standings["one"], .waiting)
        XCTAssertEqual(server.marks, ["user-a one"])
        server.onRequest = nil
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.standings["one"], .online)
        XCTAssertEqual(server.marks, [])
        try await phone.reinstall()
        XCTAssertEqual(phone.center.standings["one"], .online)

        // Deleted once more, it stays away once more.
        server.deleteSession("one", of: "user-a")
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.standings["one"], .removed)
    }

    func testASessionDeletedOnThePhoneLeavesNoMark() async throws {
        let phone = phone()
        for id in ["one", "two", "three"] { try await phone.add(id) }
        try await phone.signIn()
        server.deleteSession("two", of: "user-a")
        for id in ["one", "two"] { try await phone.repository.delete(id) }
        await phone.center.syncNow()
        XCTAssertEqual(server.marks, ["user-a two"], "the web page deleted that one first")
        // The Watch still had them.
        for id in ["one", "two"] { try await phone.add(id) }
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.standings, ["one": .online, "two": .removed, "three": .online])
    }

    func testAServerWithoutTheMarksWorksAsBefore() async throws {
        server.remembersRemoved = false
        let phone = phone()
        for id in ["one", "two", "three"] { try await phone.add(id) }
        try await phone.signIn()
        server.deleteSession("one", of: "user-a")
        try await phone.repository.delete("three")
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.activity, .idle)
        XCTAssertEqual(phone.center.standings, ["one": .removed, "two": .online])
        await phone.center.restore("one")
        XCTAssertEqual(phone.center.standings["one"], .online)
        server.deleteSession("one", of: "user-a")
        try await phone.reinstall()
        XCTAssertEqual(phone.center.standings["one"], .online, "nobody remembers")
    }

    private func made(_ available: Int, trials: [WebTrial] = [], hrMax: Int? = nil) -> WebAnswers {
        var miss = WebExporter.answers([], trials: [], played: [], hrMax: hrMax)
        (miss.miss.available, miss.fatigue.available, miss.trials) = (available, available, trials)
        return miss
    }

    func testTheRicherCountStaysWhileSessionsAreMissing() {
        func merged(_ mine: Int, _ theirs: Int, told: [Int] = [], hasAll: Bool = false) -> [Int]? {
            WebAnswers.merged(made(mine), into: made(theirs), told: told.map { made($0) }, hasAll: hasAll).map { [$0.miss.available, $0.fatigue.available] }
        }
        XCTAssertEqual(merged(5, 90), [90, 90])
        XCTAssertEqual(merged(95, 90), [95, 95])
        XCTAssertEqual(merged(5, 90, hasAll: true), [5, 5], "it counts everything there is")
        XCTAssertEqual(merged(85, 90, told: [90]), [85, 85], "the 90 were its own, and it knows better now")
    }

    func testTheSameTrialOnTwoPhones() {
        func trial(_ done: Int) -> WebTrial { WebTrial(trialID: "t", title: "t", blocksDone: done, blocksPlanned: 9, report: nil) }
        func merged(_ mine: Int, _ theirs: Int, told: [Int] = [], hasAll: Bool = false) -> [Int]? {
            WebAnswers.merged(made(1, trials: [trial(mine)]), into: made(1, trials: [trial(theirs)]), told: told.map { made(1, trials: [trial($0)]) }, hasAll: hasAll)?.trials.map(\.blocksDone)
        }
        XCTAssertEqual(merged(2, 6), [6])
        XCTAssertEqual(merged(6, 2), [6])
        XCTAssertEqual(merged(2, 6, hasAll: true), [2])
        XCTAssertEqual(merged(5, 6, told: [6]), [5])
    }
}

/// True the first time it is asked.
private final class Once: @unchecked Sendable {
    private let lock = NSLock()
    private var isDone = false
    func isFirst() -> Bool { lock.withLock { defer { isDone = true }; return !isDone } }
}
