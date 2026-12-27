import HealthKit
import TennisCore

/// Opens the Watch app from the iPhone. HealthKit is the only way to do that, and it also lets the Watch start its workout
/// with the wrist down.
@MainActor
final class WatchLauncher {
    private let store = HKHealthStore()

    /// Asked while the camera is being set up, not at Start. Reads nothing.
    func ask() async {
        guard HKHealthStore.isHealthDataAvailable(), store.authorizationStatus(for: .workoutType()) == .notDetermined else { return }
        do {
            try await store.requestAuthorization(toShare: [HKObjectType.workoutType()], read: [])
        } catch {
            Log.fail(.watch, "ask for Health", error)
        }
    }

    var isRefused: Bool { store.authorizationStatus(for: .workoutType()) == .sharingDenied }

    static let refusedText = "Chưa có quyền Sức khoẻ nên iPhone có thể không tự mở được app trên Watch. Mở app Sức khoẻ, bấm ảnh hồ sơ, mục Ứng dụng, chọn Tennis Tracking rồi bật ghi Bài tập. Hoặc tự mở app trên Watch trước khi bấm Start."

    /// `nil` when the system took the request; that does not mean the Watch records.
    func launch() async -> String? {
        let configuration = HKWorkoutConfiguration()
        configuration.activityType = .tennis
        configuration.locationType = .unknown
        do {
            try await store.startWatchApp(toHandle: configuration)
            Log.note(.watch, "asked the system to open the Watch app")
            return nil
        } catch {
            Log.fail(.watch, "open the Watch app", error)
            return isRefused ? Self.refusedText : "iPhone không mở được app trên Watch. Hãy tự mở app Tennis Tracking trên Watch."
        }
    }
}
