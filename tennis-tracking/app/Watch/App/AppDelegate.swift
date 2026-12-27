import Foundation
import WatchConnectivity
import WatchKit

@MainActor
final class AppDelegate: NSObject, WKApplicationDelegate {
    let model = WatchModel()

    func applicationDidFinishLaunching() {
        Task { await model.launch() }
    }

    /// The system starts the app again after a crash during a workout and calls this.
    func handleActiveWorkoutRecovery() {
        Task { await model.recoverWorkout() }
    }

    func handle(_ backgroundTasks: Set<WKRefreshBackgroundTask>) {
        for task in backgroundTasks {
            if let connectivity = task as? WKWatchConnectivityRefreshBackgroundTask {
                Task {
                    await model.receivePendingContent()
                    connectivity.setTaskCompletedWithSnapshot(false)
                }
            } else {
                task.setTaskCompletedWithSnapshot(false)
            }
        }
    }
}
