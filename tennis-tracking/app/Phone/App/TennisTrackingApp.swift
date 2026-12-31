import SwiftUI

@main
@MainActor
struct TennisTrackingApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @Environment(\.scenePhase) private var scenePhase

    var body: some Scene {
        WindowGroup {
            Group {
                if let app = delegate.launch.app {
                    RootView(app: app).environment(app)
                } else {
                    EmptyState("Không mở được bộ nhớ của app", text: "Hãy kiểm tra bộ nhớ còn trống của iPhone rồi thử lại.") {
                        Button("Thử lại") { delegate.launch.open() }.buttonStyle(.primary)
                    }
                    .frame(maxHeight: .infinity)
                    .screenBackground()
                }
            }
            .environment(\.locale, Format.vietnamese)
            // Switches are green otherwise.
            .tint(Palette.accent)
            .onChange(of: scenePhase, initial: true) { _, phase in
                // The system stops video decoding in the background; finished steps are already saved.
                switch phase {
                case .background:
                    delegate.launch.app?.analysis.hold("background")
                    if let cloud = delegate.launch.app?.cloud { BackgroundSync.finish(cloud) }
                case .active:
                    delegate.launch.app?.analysis.unhold("background")
                    delegate.launch.app?.cloud.wake()
                    if let body = delegate.launch.app?.body { Task { await body.refresh(asks: false) } }
                default: break
                }
            }
        }
    }
}
