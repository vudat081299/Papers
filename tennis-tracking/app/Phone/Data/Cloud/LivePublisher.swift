import Foundation
import Observation
import TennisCore

/// Keeps the live row on the server up to date while the live screen is open. It never waits for the ordinary sync and never holds it up:
/// both only share the client.
@MainActor
@Observable
final class LivePublisher {
    /// What the server said last; `nil` before the first answer.
    private(set) var hasArrived: Bool?
    private(set) var failure: CloudError?

    /// Every row repeats the last strokes, so the ones in between may be left out.
    static let interval = 0.5
    /// After a session is over nobody makes newer rows, so the last one is tried again, but not for ever.
    private static let mostTries = 20

    @ObservationIgnored let cloud: CloudCenter
    @ObservationIgnored private let send: @Sendable (WebLive, String) async throws -> Void
    @ObservationIgnored private let clock: @MainActor () -> Double
    @ObservationIgnored private let wait: @MainActor (Double) async -> Void
    @ObservationIgnored private var waiting: WebLive?
    @ObservationIgnored private var arrived: WebLive?
    @ObservationIgnored private var isSending = false
    @ObservationIgnored private var timer: Task<Void, Never>?
    @ObservationIgnored private var startedAt = -Double.infinity
    @ObservationIgnored private var notBefore = -Double.infinity
    @ObservationIgnored private var tries = 0
    /// Then a row that fails is not tried again: it would show a live session that nobody sends any more.
    @ObservationIgnored private var isClosed = false

    /// `clock`: Unix time.
    init(cloud: CloudCenter, clock: @escaping @MainActor () -> Double = { Date().timeIntervalSince1970 },
         wait: @escaping @MainActor (Double) async -> Void = { try? await Task.sleep(for: .seconds($0)) },
         send: (@Sendable (WebLive, String) async throws -> Void)? = nil) {
        self.cloud = cloud
        self.clock = clock
        self.wait = wait
        let client = cloud.client
        self.send = send ?? { try await client?.put(live: $0, as: $1) }
    }

    var isOn: Bool { cloud.liveUser != nil }

    /// The newest state. A stroke that is new or has changed goes at once, anything else twice a second.
    func offer(_ row: WebLive) {
        guard isOn else { return }
        isClosed = false
        waiting = row
        pump()
    }

    /// Nobody makes new rows any more.
    func close() {
        guard waiting?.state != .over else { return }
        isClosed = true
        waiting = nil
    }

    private func isNews(_ row: WebLive) -> Bool {
        arrived.map { $0.sessionID != row.sessionID || $0.state != row.state || $0.strokes != row.strokes } ?? true
    }

    private func pump() {
        guard !isSending, let row = waiting else { return }
        guard let user = cloud.liveUser else { return waiting = nil }
        let pause = max(notBefore, isNews(row) ? -.infinity : startedAt + Self.interval) - clock()
        // Less than a thousandth is rounding.
        guard pause <= 0.001 else { return look(again: pause) }
        (waiting, isSending, startedAt) = (nil, true, clock())
        Task {
            await carryOut(row, as: user)
            isSending = false
            pump()
        }
    }

    private func look(again pause: Double) {
        guard timer == nil else { return }
        timer = Task {
            await wait(pause)
            timer = nil
            pump()
        }
    }

    private func carryOut(_ row: WebLive, as user: String) async {
        do {
            try await send(row, user)
            log(row)
            arrived = row
            (hasArrived, failure, tries) = (true, nil, 0)
        } catch {
            let problem = error as? CloudError ?? .unreadable
            if problem == .signedOut { await cloud.loseLogin() }
            if failure != problem { Log.fail(.cloud, "send the live row", error) }
            (hasArrived, failure, tries) = (false, problem, tries + 1)
            notBefore = clock() + Self.interval
            if waiting == nil, row.state == .playing ? !isClosed : tries < Self.mostTries { waiting = row }
        }
    }

    /// How old a stroke was when it left and when the server had it, to be measured on real devices.
    private func log(_ row: WebLive) {
        let old = arrived?.sessionID == row.sessionID ? arrived?.strokes ?? [] : []
        for stroke in row.strokes {
            let before = old.first { $0.id == stroke.id }
            let what: String
            if before == nil { what = "speed" } else if before?.kind == nil, stroke.kind != nil { what = "name" } else { continue }
            Log.note(.cloud, "live \(what) of stroke \(stroke.id): sent \(Self.seconds(startedAt - stroke.at)) s after its peak, taken after \(Self.seconds(clock() - stroke.at)) s")
        }
    }

    private static func seconds(_ value: Double) -> String { String(format: "%.2f", value) }
}
