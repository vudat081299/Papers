import Foundation
import TennisCore
import XCTest
#if canImport(PhoneLogic)
@testable import PhoneLogic
#else
@testable import TennisTracking
#endif

/// A phone with its own sessions, trials, heart rate, copies and ledger.
@MainActor
final class CloudPhone {
    var repository = SessionRepository(sessions: SessionFixture.temporary(), work: SessionFixture.temporary())
    var ledger = SessionFixture.temporary().appendingPathComponent("cloud.json")
    var trials: [Trial] = []
    var hrMax: Int?
    private(set) var center: CloudCenter!
    /// Free space of the made-up phone.
    let disk = SessionFixture.Disk()
    let shelves = SessionFixture.temporary()
    var copies: CopyStore
    /// How often the screens were told to read again.
    private(set) var news = 0
    private let server: FakeServer

    init(_ server: FakeServer) {
        self.server = server
        copies = CopyStore(folder: shelves)
    }

    var library: SessionLibrary { SessionLibrary(own: repository, copies: copies) }

    /// The player opens the app and signs in.
    func open(_ user: String = "a") async throws {
        let client = CloudClient(config: .fake, http: server, store: MemoryTokens()), disk = disk
        center = CloudCenter(client: client, repository: repository, copies: copies, ledger: ledger, freeBytes: { disk.freeBytes })
        center.surroundings = .init(answers: { WebAnswersSource(repository: self.repository, trials: self.trials, hrMax: self.hrMax) }, onNews: { self.news += 1 })
        await center.start()
        await center.signedIn(try await client.signIn(email: "\(user)@example.com", password: "password-\(user)"))
    }

    func signIn(_ user: String = "a") async throws {
        try await open(user)
        await center.agree()
        // Only when a test says so.
        await center.setAutomatic(false)
        await center.syncNow()
    }

    func add(_ id: String, strokes: Int = 3, day: Int = 1, trial: String? = nil) async throws {
        var info = SessionInfo(sessionID: id, playerID: "p", racketHand: .right, watchWrist: .right)
        info.startedAt = String(format: "2026-01-%02dT08:00:00Z", day)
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

/// True the first time it is asked.
final class Once: @unchecked Sendable {
    private let lock = NSLock()
    private var isDone = false
    func isFirst() -> Bool { lock.withLock { defer { isDone = true }; return !isDone } }
}
