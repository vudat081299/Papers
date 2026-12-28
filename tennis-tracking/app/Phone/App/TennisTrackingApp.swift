import SwiftUI

@main
@MainActor
struct TennisTrackingApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var delegate
    @Environment(\.scenePhase) private var scenePhase

    init() {
        // The standard dots are white, which cannot be seen on the light background of the introduction.
        UIPageControl.appearance().currentPageIndicatorTintColor = UIColor(Color.accentColor)
        UIPageControl.appearance().pageIndicatorTintColor = .tertiaryLabel
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if let app = delegate.launch.app {
                    RootView(app: app).environment(app)
                } else {
                    ContentUnavailableView {
                        Label("Không mở được bộ nhớ của app", systemImage: "externaldrive.badge.exclamationmark")
                    } description: {
                        Text("Hãy kiểm tra bộ nhớ còn trống của iPhone rồi thử lại.")
                    } actions: {
                        Button("Thử lại") { delegate.launch.open() }.buttonStyle(.borderedProminent)
                    }
                }
            }
            .environment(\.locale, Format.vietnamese)
            .onChange(of: scenePhase, initial: true) { _, phase in
                // The system stops video decoding in the background; finished steps are already saved.
                switch phase {
                case .background: delegate.launch.app?.analysis.hold("background")
                case .active: delegate.launch.app?.analysis.unhold("background")
                default: break
                }
            }
        }
    }
}

/// Opens the app's data before there is a window: a file from the Watch can start the app in the background, where none ever comes.
@MainActor
final class AppDelegate: NSObject, UIApplicationDelegate {
    let launch = Launch()

    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        launch.open()
        return true
    }
}

@MainActor
@Observable
final class Launch {
    private(set) var app: AppModel?

    func open() {
        guard app == nil else { return }
        do {
            let app = try AppModel()
            // Until a scene says that it is on screen.
            if UIApplication.shared.applicationState != .active { app.analysis.hold("background") }
            app.begin()
            self.app = app
        } catch {
            Log.fail(.session, "open the app's folders", error)
        }
    }
}
