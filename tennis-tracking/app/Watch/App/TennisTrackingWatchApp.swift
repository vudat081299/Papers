import SwiftUI
import WatchKit

@main
struct TennisTrackingWatchApp: App {
    @WKApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(delegate.model)
                #if targetEnvironment(simulator)
                .task { await delegate.model.rehearse() }
                #endif
        }
        .onChange(of: scenePhase) { _, phase in
            if phase == .active { delegate.model.becameActive() }
        }
    }
}
