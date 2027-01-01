import Foundation
import TennisCore

/// Leaves the player for the Watch, and again only when that Watch does not know them yet.
struct PlayerPost {
    /// Belongs to one Watch: the system hands out another one for another Watch, and deletes it with the app. What is noted there is gone when it should be.
    let folder: () -> URL?

    private static let fileName = "player.json"
    private var file: URL? { folder()?.appendingPathComponent(Self.fileName) }

    /// `state`: replaces what the system holds, so the player always goes with it. Without one nothing is sent that was sent before.
    /// Noted only after `send` has worked.
    func leave(_ player: LinkPlayer, with state: [String: Any]? = nil, beside held: [String: Any] = [:], now: Double = Date().timeIntervalSince1970,
               send: ([String: Any]) throws -> Void) throws {
        let last = file.flatMap { try? TennisJSON.read(SentPlayer.self, from: $0) }
        let next = SentPlayer.next(player, after: last, now: now)
        guard state != nil || next != last else { return }
        try send(player.added(to: state ?? held, at: next.sentAt))
        guard next != last, let file else { return }
        try FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try TennisJSON.write(next, to: file)
    }

    /// The app is not on the Watch.
    func forget() { file.map { try? FileManager.default.removeItem(at: $0) } }
}
