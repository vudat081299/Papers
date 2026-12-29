import Foundation
import TennisCore

/// What the live screen needs of the Watch: `WatchLink`, or a made-up one.
@MainActor
protocol LiveSource: AnyObject {
    var availability: WatchLink.Availability { get }
    /// The last one, however old.
    var status: WatchStatus? { get }
    var statusDate: Date? { get }
    var onLive: ((LivePacket) -> Void)? { get set }

    /// Has the system open the app on the Watch. Returns what went wrong.
    func openWatchApp() async -> String?
    func push(_ state: PhoneState, stored: Bool)
    func start(_ info: SessionInfo, byPlayer: Bool) async -> LinkReply
    func stop(_ sessionID: String) async -> LinkReply
}

extension WatchLink: LiveSource {
    func openWatchApp() async -> String? {
        let launcher = WatchLauncher()
        await launcher.ask()
        return await launcher.launch()
    }
}
