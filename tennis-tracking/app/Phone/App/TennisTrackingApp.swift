import SwiftUI

@main
@MainActor
struct TennisTrackingApp: App {
    @State private var launch = Launch()
    @Environment(\.scenePhase) private var scenePhase

    init() {
        // The standard dots are white, which cannot be seen on the light background of the introduction.
        UIPageControl.appearance().currentPageIndicatorTintColor = UIColor(Color.accentColor)
        UIPageControl.appearance().pageIndicatorTintColor = .tertiaryLabel
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if let app = launch.app {
                    RootView(app: app).environment(app)
                } else {
                    ContentUnavailableView {
                        Label("Không mở được bộ nhớ của app", systemImage: "externaldrive.badge.exclamationmark")
                    } description: {
                        Text("Hãy kiểm tra bộ nhớ còn trống của iPhone rồi thử lại.")
                    } actions: {
                        Button("Thử lại") { launch.open() }.buttonStyle(.borderedProminent)
                    }
                }
            }
            .environment(\.locale, Format.vietnamese)
            .onChange(of: scenePhase) { _, phase in
                // The system stops video decoding in the background; finished steps are already saved.
                switch phase {
                case .background: launch.app?.analysis.hold("background")
                case .active: launch.app?.analysis.unhold("background")
                default: break
                }
            }
        }
    }
}

@MainActor
@Observable
private final class Launch {
    private(set) var app: AppModel?

    init() { open() }

    func open() { app = try? AppModel() }
}
