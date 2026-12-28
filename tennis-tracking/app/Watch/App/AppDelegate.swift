import Foundation
import HealthKit
import WatchConnectivity
import WatchKit

@MainActor
final class AppDelegate: NSObject, WKApplicationDelegate {
    let model = WatchModel()

    func applicationDidFinishLaunching() {
        #if targetEnvironment(simulator)
        if let scene = RehearsalScene.current { return model.show(scene) }
        #endif
        Task { await model.launch() }
    }

    /// The iPhone called `startWatchApp`. Opens or wakes the app and allows it to start a workout with the wrist down.
    func handle(_ workoutConfiguration: HKWorkoutConfiguration) {
        Task { await model.phoneAsked() }
    }

    /// The system starts the app again after a crash during a workout and calls this.
    func handleActiveWorkoutRecovery() {
        Task { await model.launch() }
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
