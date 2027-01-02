import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// Two phones with the same recording and the web page, each changing strokes in any order. In the end the three say the same, and no value of the
/// player is gone that they did not replace with it in view, and were not asked about. Once nobody changes anything, nobody sends anything.
@MainActor
final class CloudRandomTests: XCTestCase {
    private struct Dice: RandomNumberGenerator {
        var state: UInt64
        mutating func next() -> UInt64 {
            state &+= 0x9E37_79B9_7F4A_7C15
            var z = state
            z = (z ^ (z >> 30)) &* 0xBF58_476D_1CE4_E5B9
            z = (z ^ (z >> 27)) &* 0x94D0_49BB_1331_11EB
            return z ^ (z >> 31)
        }
    }

    /// What one place shows of a stroke. Strokes are told apart by their time in seconds, because every phone has its own ids.
    private struct Shown: Equatable { var kind: String?; var outcome: String?; var guess: StrokeKind? }
    private struct Spot: Hashable { let stroke: Int; let field: String }
    private struct Action { let place: Int; let spot: Spot; let old: String?; let new: String?; var isBack = false; var isGone = false; var passes = [0, 0] }

    private var server = FakeServer()
    private var phones: [CloudPhone] = []
    private var done: [Action] = []
    /// Values the player was asked about.
    private var asked: [Spot: Set<String?>] = [:]
    private var added = 0
    /// By the second phone. The first one finds those of `CloudPhone.add`.
    private var found: [StrokeEvent] = []
    /// Of each phone, to the end.
    private var passes = [0, 0]
    /// What each phone showed after its last pass.
    private var agreed: [[Int: Shown]] = []

    private func web(_ place: Int) async throws -> WebSession {
        if place < phones.count { return try await sent(phones[place]) }
        let edits = try JSONDecoder().decode([StrokeEdit].self, from: JSONSerialization.data(withJSONObject: server.edits))
        return try row().laying(edits.filter { $0.takenAt == nil })
    }
    private func row() throws -> WebSession {
        try JSONDecoder().decode(WebSession.self, from: JSONSerialization.data(withJSONObject: XCTUnwrap(server.rows["session user-a one"]?["data"])))
    }

    private func sent(_ phone: CloudPhone) async throws -> WebSession {
        let web = try await phone.repository.webSession(phone.repository.bundle("one"))
        return try XCTUnwrap(web)
    }

    private func shown(_ place: Int) async throws -> [Int: Shown] {
        let web = try await web(place)
        let strokes = web.strokes.map { (Int($0.t.rounded()), Shown(kind: $0.corrected ? $0.kind.rawValue : nil, outcome: $0.outcome?.rawValue, guess: $0.modelKind)) }
        return Dictionary(strokes + (web.rejected ?? []).map { (Int($0.t.rounded()), Shown(kind: "none", guess: .forehand)) }) { $1 }
    }

    /// `sameStrokes: false`: each phone finds one that the other one misses.
    private func start(sameIDs: Bool, sameStrokes: Bool = true) async throws {
        (server, phones, agreed, done, asked, added, passes) = (FakeServer(), [], [], [], [:], 0, [0, 0])
        for number in 0..<2 {
            let phone = CloudPhone(server)
            try await phone.add("one", strokes: 5)
            if number == 1 {
                found = (0..<5).map {
                    let tWatch = 10 + Double($0) * 5 + (sameIDs || $0 == 0 ? 0 : 0.1) - (sameStrokes || $0 < 4 ? 0 : 2)
                    return StrokeEvent(eventID: "\(sameIDs && (sameStrokes || $0 < 4) ? "one" : "other")-\($0)", tWatch: tWatch, tVideo: nil, peakDPS: 900, kind: .forehand, confidence: 0.9)
                }
                try await phone.repository.write(StrokeFile(modelVersion: "m", strokes: found), SessionStore.File.strokes, session: "one")
            }
            try await phone.signIn()
            phones.append(phone)
        }
        agreed = [try await shown(0), try await shown(1)]
    }

    // MARK: The player

    private func act(_ place: Int, _ dice: inout Dice) async throws {
        let all = try await shown(place)
        guard let stroke = all.keys.sorted().randomElement(using: &dice), let now = all[stroke] else { return }
        func note(_ field: String, _ shown: String?, _ new: String?) {
            // The guess of the app is what the player sees until they name the stroke.
            let old = field == "kind" ? shown ?? now.guess?.rawValue : shown
            let before = place < agreed.count ? agreed[place][stroke] : nil
            done.append(Action(place: place, spot: Spot(stroke: stroke, field: field), old: old, new: new, isBack: before != nil && (field == "kind" ? before?.kind : before?.outcome) == new, passes: passes))
        }
        let isKind = Int.random(in: 0..<5, using: &dice) < 2
        guard place < phones.count else {
            guard now.kind != "none" else { return }
            let values: [String?] = isKind ? (now.guess == nil ? [] : [nil]) + ["backhand", "overhead", "forehand"] : [nil, "in", "out", "net"]
            let old = isKind ? now.kind : now.outcome
            guard let new = values.filter({ $0 != old }).randomElement(using: &dice), let there = try row().strokes.first(where: { Int($0.t.rounded()) == stroke }) else { return }
            server.correct(there.id, in: "one", isKind ? "kind" : "outcome", to: new, was: isKind ? there.kind.rawValue : there.outcome?.rawValue, t: there.t, at: Date().timeIntervalSince1970 + .random(in: -60...60, using: &dice))
            return note(isKind ? "kind" : "outcome", old, new)
        }
        let repository = phones[place].repository, bundle = try await repository.bundle("one")
        guard let event = bundle.events.first(where: { Int($0.tWatch.rounded()) == stroke + 10 }) else { return XCTFail("no stroke \(stroke)") }
        let (id, t) = (event.eventID, event.tWatch)
        func label(_ kind: StrokeKind) async throws {
            _ = try await repository.saveLabel(StrokeLabel(eventID: id, tWatch: t, kind: kind, deleted: kind == .none, author: "player"), session: "one")
            note("kind", now.kind, kind.rawValue)
        }
        if isKind || now.kind == "none" {
            switch Int.random(in: 0..<5, using: &dice) {
            case 0:
                // One added by hand leaves nothing behind.
                guard now.guess == nil else { return now.kind == "none" ? () : try await label(.none) }
                _ = try await repository.removeLabel(id, session: "one")
                _ = try await repository.saveOutcome(nil, eventID: id, tWatch: t, session: "one")
                note("kind", now.kind, nil)
                note("outcome", now.outcome, nil)
            case 1 where now.guess != nil && now.kind != nil:
                _ = try await repository.removeLabel(id, session: "one")
                note("kind", now.kind, nil)
            case let number: try await label([.backhand, .overhead, .forehand, .backhand, .overhead][number])
            }
        } else {
            guard let new = [nil, "in", "out", "net"].filter({ $0 != now.outcome }).randomElement(using: &dice) else { return }
            _ = try await repository.saveOutcome(new.flatMap(ShotOutcome.init(rawValue:)), eventID: id, tWatch: t, session: "one")
            note("outcome", now.outcome, new)
        }
    }

    private func add(_ place: Int) async throws {
        added += 1
        let stroke = 22 + 5 * added
        _ = try await phones[place].repository.saveLabel(StrokeLabel(eventID: "mine-\(added)", tWatch: 10 + Double(stroke), kind: .overhead, author: "player"), session: "one")
        done.append(Action(place: place, spot: Spot(stroke: stroke, field: "kind"), old: nil, new: "overhead", passes: passes))
    }

    /// The folder is deleted in the app Files, and the Watch sends the recording again. `isNoticed`: after a pass without it.
    private func lose(_ place: Int, isNoticed: Bool) async throws {
        try FileManager.default.removeItem(at: phones[place].repository.folder("one"))
        // What nobody else had heard of is gone with it.
        for index in done.indices where done[index].place == place && done[index].passes[place] == passes[place] { done[index].isGone = true }
        if isNoticed { await phones[place].center.syncNow() }
        try await phones[place].add("one", strokes: 5)
        if place == 1 { try await phones[place].repository.write(StrokeFile(modelVersion: "m", strokes: found), SessionStore.File.strokes, session: "one") }
        agreed[place] = try await shown(place)
    }

    /// A phone with an app from before replaces the row with its own, in which nobody has said anything.
    private func writeWithAnOlderApp() async throws {
        let blank = CloudPhone(server)
        try await blank.add("one", strokes: 5)
        var web = try await sent(blank)
        web.rejected = nil
        let data = try JSONSerialization.jsonObject(with: JSONEncoder().encode(web)) as? [String: Any]
        server.setSession("one", try XCTUnwrap(data), hash: UUID().uuidString)
    }

    private func sync(_ place: Int) async throws {
        await phones[place].center.syncNow()
        if phones[place].center.activity == .idle {
            agreed[place] = try await shown(place)
            passes[place] += 1
        }
        for phone in phones {
            let web = try await sent(phone), clashes = try await phone.repository.work("one").clashes
            for clash in clashes {
                let t = web.strokes.first { $0.id == clash.strokeID }?.t ?? web.rejected?.first { $0.id == clash.strokeID }?.t ?? -1
                asked[Spot(stroke: Int(t.rounded()), field: clash.field), default: []].formUnion([clash.here, clash.web])
            }
        }
    }

    // MARK: The end

    private func settle(_ name: String) async throws -> [Int: Shown] {
        (server.onRequest, server.losesAnswer) = (nil, nil)
        for _ in 0..<3 { for place in phones.indices { try await sync(place) } }
        server.clearLog()
        for place in phones.indices {
            try await sync(place)
            XCTAssertEqual(phones[place].center.activity, .idle, name)
            XCTAssertEqual(phones[place].center.standings, ["one": .online], name)
        }
        XCTAssertEqual(server.uploads, 0, "\(name): quiet")
        XCTAssertEqual(server.waitingEdits, 0, name)
        let end = try await shown(2)
        for place in phones.indices {
            let here = try await shown(place)
            for stroke in Set(here.keys).union(end.keys) {
                XCTAssertEqual(Self.seen(here[stroke]), Self.seen(end[stroke]), "\(name): stroke \(stroke) on phone \(place)")
            }
        }
        return end
    }

    /// A stroke that only one phone finds is no stroke, or an untouched one, to the other.
    private static func seen(_ stroke: Shown?) -> [String] {
        guard let stroke, stroke.kind != "none" else { return [] }
        let kind = stroke.kind ?? StrokeKind.forehand.rawValue
        return kind == StrokeKind.forehand.rawValue && stroke.outcome == nil ? [] : [kind, stroke.outcome ?? "-"]
    }

    /// One after the other, and everybody hears of it before the next: the last word holds, and there is nothing to ask.
    func testTheLastWordHoldsWhenNobodyIsBehind() async throws {
        for seed in 1...8 {
            var dice = Dice(state: UInt64(seed))
            try await start(sameIDs: seed.isMultiple(of: 2), sameStrokes: seed < 5)
            for step in 0..<15 {
                if step % 6 == 3 { try await add(step % 2) } else { try await act(.random(in: 0...2, using: &dice), &dice) }
                for place in [0, 1, 0] { try await sync(place) }
            }
            let end = try await settle("seed \(seed)")
            XCTAssertEqual(asked, [:], "seed \(seed)")
            var last: [Spot: String?] = [:]
            for action in done { last[action.spot] = .some(action.new) }
            for (spot, value) in last where spot.field == "kind" || end[spot.stroke].map({ $0.kind != "none" }) ?? false {
                let holds = spot.field == "kind" ? end[spot.stroke]?.kind : end[spot.stroke]?.outcome
                // One taken away by the phone that did not find it is rejected by the other; the guess of one phone is a name to the other.
                let isSame = spot.field == "kind" && value == nil && [nil, "none", "forehand"].contains(holds)
                XCTAssertTrue(holds == value || isSame, "seed \(seed): \(spot) is \(holds ?? "-"), not \(value ?? "-")")
            }
        }
    }

    func testNothingIsLostInSilence() async throws {
        for seed in 100..<124 {
            var dice = Dice(state: UInt64(seed))
            try await start(sameIDs: seed.isMultiple(of: 2), sameStrokes: seed / 2 % 2 == 0)
            // One of the two troubles at a time: together they may take the last phone that knows a value. With an older app about, only one phone is in use:
            // a second one could write over that row first, and then nobody can tell that the older app had been there.
            let (loses, hasOlderApp) = (seed % 3 == 1, seed % 3 == 2), places = hasOlderApp ? [0] : [0, 1]
            func anyPhone() -> Int { places.randomElement(using: &dice)! }
            for step in 0..<30 {
                if step % 10 == 9 {
                    if loses { try await lose(anyPhone(), isNoticed: .random(using: &dice)) }
                    if hasOlderApp { try await writeWithAnOlderApp() }
                }
                switch Int.random(in: 0..<20, using: &dice) {
                case 0: try await add(anyPhone())
                case 1...11: try await act((places + [2]).randomElement(using: &dice)!, &dice)
                case 12...15: try await sync(anyPhone())
                case 16, 17:
                    // Written, and the phone never hears of it.
                    let once = Once(), method = ["PATCH", "PATCH", "GET"].randomElement(using: &dice)!
                    server.losesAnswer = { $0.method == method && $0.url.path == "/rest/v1/sessions" && once.isFirst() }
                    try await sync(anyPhone())
                    server.losesAnswer = nil
                default:
                    // The other one is faster.
                    let once = Once(), place = anyPhone(), other = phones[1 - place].center!
                    server.onRequest = { if $0.method == "PATCH", $0.url.path == "/rest/v1/sessions", !hasOlderApp, once.isFirst() { await other.syncNow() } }
                    try await sync(place)
                    server.onRequest = nil
                }
            }
            let end = try await settle("seed \(seed)")
            var kept: [Spot: Set<String>] = [:]
            for phone in phones {
                for record in try await phone.repository.bundle("one").outcomes { kept[Spot(stroke: Int((record.tWatch ?? 0).rounded()) - 10, field: "outcome"), default: []].insert(record.outcome.rawValue) }
            }
            for (index, action) in done.enumerated() {
                // Changed and changed back between two passes: nobody can tell that from a stroke left alone.
                guard let value = action.new, !action.isBack, !action.isGone else { continue }
                // One that only the other phone rejected is not in the row at all.
                let kind = end[action.spot.stroke].map(\.kind) ?? "none", holds = action.spot.field == "kind" ? kind : end[action.spot.stroke]?.outcome
                // A stroke that is rejected keeps its result in the files.
                let isHere = holds == value || kind == "none" && kept[action.spot]?.contains(value) == true
                // The page may replace its own value, too, after an older app has hidden it. Or before, and neither place had heard of the other: that value was no news to whoever replaced it.
                let isReplaced = done.enumerated().contains { other, next in
                    next.spot == action.spot && (next.old == value || hasOlderApp && next.place == 2 && action.place == 2) && other != index
                        && (other > index || [next.place, action.place].contains { $0 < 2 && next.passes[$0] == action.passes[$0] })
                }
                // The row does not tell the result of a rejected stroke, nor that a stroke is rejected which the phone that wrote it did not find. That goes with the
                // last folder that has it.
                let isHidden = loses && value == "none" && seed / 2 % 2 == 1 && action.spot.stroke == 20 || loses && action.spot.field == "outcome" && done.contains { $0.spot == Spot(stroke: action.spot.stroke, field: "kind") && $0.new == "none" }
                XCTAssertTrue(isHere || isReplaced || isHidden || asked[action.spot]?.contains(value) == true, "seed \(seed): \(value) of \(action.spot), set at \(action.place), is gone; now \(holds ?? "-")")
            }
        }
    }
}
