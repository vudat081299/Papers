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
    private var server = FakeServer()

    private func phone() -> CloudPhone { CloudPhone(server) }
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
        XCTAssertEqual(server.requests.filter { $0.method != "GET" || !["/rest/v1/sessions", "/rest/v1/stroke_edits"].contains($0.url.path) }.count, 0)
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
        XCTAssertEqual(server.uploads, 0, "the row of the fourth says the same already")
        let owner = try await phone.repository.work("one").owner
        XCTAssertEqual(owner, "user-a", "another account does not get it either")

        // A change does not bring it back, and nothing unknown is left to ask about.
        try await phone.repository.updateInfo("one") { $0.drill = "changed" }
        server.clearLog()
        await phone.center.syncNow()
        XCTAssertEqual(server.requests.filter { !["/rest/v1/sessions", "/rest/v1/stroke_edits"].contains($0.url.path) || $0.method != "GET" }.count, 0)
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

    /// Two phones have a session that was deleted on the web page, and one of them sends it again.
    func testASessionThatAnotherPhoneSentAgainIsBack() async throws {
        let first = phone(), second = phone()
        for phone in [first, second] {
            try await phone.add("one")
            try await phone.signIn()
        }
        server.deleteSession("one", of: "user-a")
        for phone in [first, second] { await phone.center.syncNow() }
        XCTAssertFalse(DeletionWarning.isOnWeb("one", first.center.ledger))
        await second.center.restore("one")
        await first.center.syncNow()
        XCTAssertEqual(first.center.standings, ["one": .online])
        XCTAssertTrue(DeletionWarning.isOnWeb("one", first.center.ledger))
        try await first.repository.delete("one")
        for phone in [first, second] { await phone.center.syncNow() }
        XCTAssertEqual(second.center.standings, ["one": .removed])
    }

    /// Deleted here while nothing said that the web has it: only this phone loses it.
    func testASessionThatCameBackUnseenStaysOnTheWeb() async throws {
        let first = phone(), second = phone()
        for phone in [first, second] {
            try await phone.add("one")
            try await phone.signIn()
        }
        server.deleteSession("one", of: "user-a")
        for phone in [first, second] { await phone.center.syncNow() }
        await second.center.restore("one")
        try await first.repository.delete("one")
        await first.center.syncNow()
        XCTAssertNotNil(server.rows["session user-a one"])
        XCTAssertEqual(first.center.shelf.hidden, 1)
        await second.center.syncNow()
        XCTAssertEqual(second.center.standings, ["one": .online])
    }

    /// The row is gone, and the phone never heard that, or could not clear the mark.
    func testADeletionCutOffHalfWayIsFinished() async throws {
        for path in ["/rest/v1/sessions", "/rest/v1/removed_sessions"] {
            let phone = phone(), server = server, once = Once()
            try await phone.add("one")
            try await phone.signIn()
            try await phone.repository.delete("one")
            server.losesAnswer = { $0.method == "DELETE" && $0.url.path == path && path.hasSuffix("/sessions") && once.isFirst() }
            server.onRequest = { if $0.method == "DELETE", $0.url.path == path, !path.hasSuffix("/sessions"), once.isFirst() { server.answer(.failure(URLError(.timedOut))) } }
            await phone.center.syncNow()
            XCTAssertEqual(server.marks, ["user-a one"], path)
            await phone.center.syncNow()
            XCTAssertEqual(server.marks, [], path)
            // The Watch still had it.
            try await phone.add("one")
            await phone.center.syncNow()
            XCTAssertEqual(phone.center.standings, ["one": .online], path)
            self.server = FakeServer()
        }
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
