import UIKit

/// The time the system gives to finish something after the app was left. Once it is up the work stands still until the app is back; without
/// that the system would close the app.
@MainActor
final class BackgroundTime {
    private var id = UIBackgroundTaskIdentifier.invalid

    /// `onExpiry`: called when the time is up.
    init(_ name: String, onExpiry: @escaping @MainActor () -> Void = {}) {
        id = UIApplication.shared.beginBackgroundTask(withName: name) {
            onExpiry()
            self.end()
        }
    }

    /// The system wants every task ended exactly once.
    func end() {
        guard id != .invalid else { return }
        UIApplication.shared.endBackgroundTask(id)
        id = .invalid
    }
}
