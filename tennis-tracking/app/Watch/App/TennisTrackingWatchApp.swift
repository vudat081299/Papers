import SwiftUI
import WatchKit

@main
struct TennisTrackingWatchApp: App {
    @WKApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            #if targetEnvironment(simulator)
            RehearsalView().environment(delegate.model)
            #else
            RootView().environment(delegate.model)
            #endif
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { delegate.model.becameActive() }
        }
    }
}
