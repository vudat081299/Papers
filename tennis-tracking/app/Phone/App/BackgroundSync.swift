import UIKit

/// The player records a result, leaves the app and opens the web page: the last changes go out in the time the system still gives.
@MainActor
enum BackgroundSync {
    static func finish(_ cloud: CloudCenter) {
        let task = Holder()
        task.id = UIApplication.shared.beginBackgroundTask(withName: "sync") {
            cloud.stop()
            task.end()
        }
        Task {
            await cloud.hurry()
            task.end()
        }
    }

    /// The system wants every task ended exactly once.
    @MainActor
    private final class Holder {
        var id = UIBackgroundTaskIdentifier.invalid

        func end() {
            guard id != .invalid else { return }
            UIApplication.shared.endBackgroundTask(id)
            id = .invalid
        }
    }
}
