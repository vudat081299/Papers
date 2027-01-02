import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// What the player corrects on the web page, on its way to the phones.
@MainActor
final class CloudEditTests: XCTestCase {
    private let server = FakeServer()
    private func phone() -> CloudPhone { CloudPhone(server) }

    /// A phone with the recording of one session of three strokes.
    private func recorder() async throws -> CloudPhone {
        let phone = phone()
        try await phone.add("one")
        try await phone.signIn()
        return phone
    }

    private func row() throws -> WebSession {
        let data = try XCTUnwrap(server.rows["session user-a one"]?["data"])
        return try JSONDecoder().decode(WebSession.self, from: JSONSerialization.data(withJSONObject: data))
    }

    private func outcomes(_ phone: CloudPhone) async throws -> [ShotOutcome?] { try await phone.library.bundle("one").rows.map(\.outcome) }
    private func set(_ outcome: ShotOutcome?, _ stroke: Int, on phone: CloudPhone) async throws {
        _ = try await phone.repository.saveOutcome(outcome, eventID: "one-\(stroke)", tWatch: 10 + Double(stroke) * 5, session: "one")
    }

    func testACorrectionReachesTheRecordingAndTheRow() async throws {
        let phone = try await recorder()
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        server.correct("one-1", in: "one", "kind", to: "backhand", was: "forehand", t: 5)
        let news = phone.news
        await phone.center.syncNow()
        let bundle = try await phone.repository.bundle("one")
        XCTAssertEqual(bundle.rows.map(\.outcome), [.net, nil, nil])
        XCTAssertEqual(bundle.rows.map(\.kind), [.forehand, .backhand, .forehand])
        XCTAssertEqual(bundle.labels.map(\.author), ["web"])
        XCTAssertEqual(try row().strokes.map(\.kind), [.forehand, .backhand, .forehand])
        XCTAssertEqual(try row().strokes[0].outcome, .net)
        XCTAssertEqual(server.waitingEdits, 0)
        XCTAssertEqual(phone.news, news + 1)
        server.clearLog()
        await phone.center.syncNow()
        XCTAssertEqual(server.requests.filter { $0.method != "GET" }.count, 0)
        XCTAssertEqual(phone.news, news + 1)

        // Taken back on the page.
        server.correct("one-0", in: "one", "outcome", to: nil, was: "net", t: 0)
        server.correct("one-1", in: "one", "kind", to: nil, was: "backhand", t: 5)
        await phone.center.syncNow()
        let after = try await phone.repository.bundle("one")
        XCTAssertEqual(after.rows.map(\.outcome), [nil, nil, nil])
        XCTAssertEqual(after.labels, [])
        XCTAssertEqual(server.waitingEdits, 0)
    }

    /// The row went out, the note that the correction is taken did not.
    func testALostNoteIsGivenAgain() async throws {
        let phone = try await recorder(), server = server
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        server.onRequest = { if $0.method == "PATCH", $0.url.path == "/rest/v1/stroke_edits" { server.answer(.failure(URLError(.timedOut))) } }
        await phone.center.syncNow()
        XCTAssertEqual(phone.center.activity, .failed(.offline))
        XCTAssertEqual(try row().strokes[0].outcome, .net)
        XCTAssertEqual(server.waitingEdits, 1)
        let files = phone.repository.fingerprint("one")
        server.onRequest = nil
        server.clearLog()
        await phone.center.syncNow()
        XCTAssertEqual(server.waitingEdits, 0)
        XCTAssertEqual(server.uploads, 0)
        XCTAssertEqual(phone.repository.fingerprint("one"), files)
    }

    /// The app was closed after the results were written and before it noted that the correction is done.
    func testACutOffCorrectionEndsTheSame() async throws {
        let phone = try await recorder()
        try await set(.in, 0, on: phone)
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        await phone.center.syncNow()
        let whole = try await phone.repository.bundle("one")
        XCTAssertEqual(whole.work.clashes.count, 1)
        let edits = try JSONDecoder().decode([StrokeEdit].self, from: JSONSerialization.data(withJSONObject: server.edits))
        try await phone.repository.updateWork("one") { $0.edits = [:] }
        let again = try await phone.repository.take(edits, session: "one")
        XCTAssertFalse(again.hasChanged)
        let bundle = try await phone.repository.bundle("one")
        XCTAssertEqual(bundle.outcomes, whole.outcomes)
        XCTAssertEqual(bundle.work.edits, whole.work.edits)
        XCTAssertEqual(bundle.work.clashes, whole.work.clashes)
    }

    func testWhatTheAppDoesNotKnowIsLeftForANewerOne() async throws {
        let phone = try await recorder()
        server.correct("one-0", in: "one", "spin", to: "slice", t: 0)
        server.correct("one-1", in: "one", "kind", to: "lob", t: 5)
        server.clearLog()
        for _ in 0..<2 { await phone.center.syncNow() }
        XCTAssertEqual(server.waitingEdits, 2)
        XCTAssertEqual(server.requests.filter { $0.method != "GET" }.count, 0)
        XCTAssertEqual(server.count("GET", "/rest/v1/stroke_edits"), 4, "asked for every time, until nothing comes")
    }

    func testACopyShowsTheCorrectionAndLeavesItToTheRecording() async throws {
        let old = try await recorder(), new = phone()
        try await new.signIn()
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        server.clearLog()
        await new.center.syncNow()
        var here = try await outcomes(new)
        XCTAssertEqual(here, [.net, nil, nil])
        XCTAssertEqual(server.waitingEdits, 1)
        XCTAssertEqual(server.requests.filter { $0.method != "GET" }.count, 0)
        await old.center.syncNow()
        // The correction does not wait any more, and the new row cannot be fetched yet: the old value does not come back.
        let server = server
        server.onRequest = { if $0.url.query?.contains("select=hash,data") == true { server.answer(.success(FakeServer.refusal(500, "x"))) } }
        await new.center.syncNow()
        here = try await outcomes(new)
        XCTAssertEqual(here, [.net, nil, nil])
        server.onRequest = nil
        await new.center.syncNow()
        here = try await outcomes(new)
        XCTAssertEqual(here, [.net, nil, nil])
        let version = await new.copies.version("one")
        XCTAssertEqual(version, server.rows["session user-a one"]?["hash"] as? String, "nothing lies over it")
    }

    /// The player changes a stroke on the phone that a correction has just reached.
    func testTheLastWordOnThePhoneStays() async throws {
        let phone = try await recorder()
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        let server = server, repository = phone.repository, once = Once()
        // Before the correction is noted as taken.
        server.onRequest = {
            guard $0.method == "PATCH", $0.url.path == "/rest/v1/stroke_edits", once.isFirst() else { return }
            _ = try? await repository.saveOutcome(nil, eventID: "one-0", tWatch: 10, session: "one")
            server.answer(.failure(URLError(.timedOut)))
        }
        for _ in 0..<3 { await phone.center.syncNow() }
        let here = try await outcomes(phone)
        XCTAssertEqual(here, [nil, nil, nil])
        XCTAssertNil(try row().strokes[0].outcome)
        XCTAssertEqual(server.waitingEdits, 0)
    }

    func testBothChangedItAndTheOtherValueIsKept() async throws {
        let phone = try await recorder()
        try await set(.in, 0, on: phone)
        // Made before the player scored the stroke on the phone, and after.
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0, at: 1_000_000_000)
        await phone.center.syncNow()
        var here = try await outcomes(phone), clash = try await phone.repository.work("one").clashes.first
        XCTAssertEqual(here[0], .in)
        XCTAssertEqual([clash?.here, clash?.web], ["in", "net"])
        XCTAssertEqual(clash?.tookWeb, false)
        XCTAssertEqual(try row().strokes[0].outcome, .in)
        XCTAssertEqual(server.waitingEdits, 0)
        server.correct("one-0", in: "one", "outcome", to: "out", was: "in", t: 0)
        await phone.center.syncNow()
        here = try await outcomes(phone)
        clash = try await phone.repository.work("one").clashes.first
        XCTAssertEqual(here[0], .out)
        XCTAssertNil(clash, "the page saw the value of the phone and changed it")
    }

    // MARK: Two phones with the recording

    /// One phone takes the correction and its player changes the stroke once more; the other one comes later and must end with the last word.
    func testASecondRecordingHearsOfACorrectionThatTheFirstHasTaken() async throws {
        let first = try await recorder(), second = phone()
        try await set(.net, 0, on: first)
        await first.center.syncNow()
        try await second.add("one")
        try await second.signIn()
        server.correct("one-0", in: "one", "outcome", to: "out", was: "net", t: 0)
        await first.center.syncNow()
        XCTAssertEqual(server.waitingEdits, 0)
        try await set(.in, 0, on: first)
        await first.center.syncNow()

        await second.center.syncNow()
        let here = try await outcomes(second), clashes = try await second.repository.work("one").clashes
        XCTAssertEqual(here, [.in, nil, nil])
        XCTAssertEqual(clashes, [])
        XCTAssertEqual(try row().strokes[0].outcome, .in)
        server.clearLog()
        for phone in [first, second] { await phone.center.syncNow() }
        XCTAssertEqual(server.uploads, 0)
    }

    /// An app from before replaces the whole row and knows nothing of the corrections.
    func testAnOlderAppDoesNotWipeACorrection() async throws {
        let phone = try await recorder(), stored = server.rows["session user-a one"]!
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        server.setSession("one", stored["data"] as! [String: Any], hash: "old app")
        await phone.center.syncNow()
        XCTAssertEqual(try row().strokes[0].outcome, .net)
        XCTAssertEqual(server.waitingEdits, 0)
    }

    /// It had read the session before the correction, and writes it back as it was. Its rows do not say what was rejected.
    func testAnOlderAppDoesNotTakeBackWhatAPhoneHasTaken() async throws {
        let phone = try await recorder()
        var old = server.rows["session user-a one"]!["data"] as! [String: Any]
        old["rejected"] = nil
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        await phone.center.syncNow()
        server.setSession("one", old, hash: "old app")
        await phone.center.syncNow()
        let here = try await outcomes(phone), clashes = try await phone.repository.work("one").clashes
        XCTAssertEqual(here, [.net, nil, nil])
        XCTAssertEqual(clashes.map { [$0.here, $0.web] }, [["net", nil]])
        XCTAssertEqual(try row().strokes[0].outcome, .net)
    }

    func testAQuestionEndsWhenThePageSaysTheSame() async throws {
        let phone = try await recorder()
        try await set(.in, 0, on: phone)
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0, at: Date().timeIntervalSince1970 - 600)
        await phone.center.syncNow()
        var clashes = try await phone.repository.work("one").clashes
        XCTAssertEqual(clashes.map(\.here), ["in"])
        server.correct("one-0", in: "one", "outcome", to: "in", was: "in", t: 0)
        await phone.center.syncNow()
        clashes = try await phone.repository.work("one").clashes
        XCTAssertEqual(clashes, [])
    }

    /// Both changed the same three strokes, and the player looks at them one by one.
    func testThePlayerDecidesWhenBothSaidSomethingElse() async throws {
        let phone = try await recorder()
        try await set(.in, 0, on: phone)
        try await set(.in, 1, on: phone)
        _ = try await phone.repository.saveLabel(StrokeLabel(eventID: "one-2", tWatch: 20, kind: .overhead, author: "player"), session: "one")
        server.correct("one-0", in: "one", "outcome", to: "net", t: 0)
        server.correct("one-1", in: "one", "outcome", to: "out", t: 5)
        server.correct("one-2", in: "one", "kind", to: "backhand", was: "forehand", t: 10)
        let app = AppModel(repository: phone.repository, support: SessionFixture.temporary())
        let model = ReviewModel(app: app, sessionID: "one")
        let edits = try JSONDecoder().decode([StrokeEdit].self, from: JSONSerialization.data(withJSONObject: server.edits))
        _ = try await phone.repository.take(edits, session: "one")
        await model.load()
        XCTAssertEqual(model.clashing, ["one-0", "one-1", "one-2"])
        func clash(_ stroke: Int) throws -> StrokeClash { try XCTUnwrap(model.clashes(of: XCTUnwrap(model.item("one-\(stroke)"))).first) }
        let results = model.items.prefix(2).map(\.outcome), kind = model.items[2].kind

        // What is used now stays, also when everything comes again.
        await model.settle(try clash(0), keepsCurrent: true)
        XCTAssertEqual(model.items[0].outcome, results[0])
        XCTAssertEqual(model.clashing, ["one-1", "one-2"])
        // The other value.
        await model.settle(try clash(1), keepsCurrent: false)
        XCTAssertEqual(Set([results[1], model.items[1].outcome]), [.in, .out])
        await model.settle(try clash(2), keepsCurrent: false)
        XCTAssertEqual(Set([kind, model.items[2].kind]), [.overhead, .backhand])
        XCTAssertEqual(model.clashing, [])

        let (items, files) = (model.items, try await phone.repository.bundle("one"))
        XCTAssertEqual(files.work.clashes, [])
        _ = try await phone.repository.take(edits, session: "one")
        await model.load()
        XCTAssertEqual(model.items, items)
        XCTAssertEqual(model.clashing, [])
    }

    func testAClashSaysWhatHoldsAndSinceWhen() {
        let now = Date(timeIntervalSince1970: 1_768_200_000), end = now - 3600
        func text(_ field: String, _ here: String?, _ web: String?, tookWeb: Bool = true, hereAgo: Double = 900, webAgo: Double = 60) -> String {
            let times = (now.timeIntervalSince1970 - hereAgo, now.timeIntervalSince1970 - webAgo)
            return StrokeClash(.init(strokeID: "s", field: field, here: here, hereAt: times.0, web: web, webAt: times.1, tookWeb: tookWeb), end: end, now: now).text
        }
        func time(_ ago: Double) -> String { Format.time(now - ago) }
        XCTAssertEqual(text("outcome", "in", "net"), "Đang dùng: Lưới, sửa trên web lúc \(time(60)). Bản kia: Vào, chấm trên máy này lúc \(time(900)).")
        XCTAssertEqual(text("kind", "overhead", nil, tookWeb: false), "Đang dùng: Giao bóng, đập, chọn trên máy này lúc \(time(900)). Bản kia: Loại do app đoán, sửa trên web lúc \(time(60)).")
        // Put back from the row of the web: nobody knows when it was said.
        XCTAssertEqual(text("outcome", "in", "net", tookWeb: false, webAgo: 5000), "Đang dùng: Vào, chấm trên máy này lúc \(time(900)). Bản kia: Lưới, theo bản trên web.")
        XCTAssertEqual(text("outcome", nil, "net", tookWeb: false, hereAgo: 5000, webAgo: 5000), "Đang dùng: Chưa chấm, trên máy này. Bản kia: Lưới, theo bản trên web.")
    }
}
