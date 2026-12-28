import SwiftUI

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
            Log.fail(.app, "open the app's folders", error)
        }
    }
}
