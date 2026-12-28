import SwiftUI

@MainActor
struct RootView: View {
    private struct Filming: Identifiable {
        let id = UUID()
        /// The trial whose next block is to be played.
        let trialID: String?
    }

    let app: AppModel
    @State private var page = MainPage.sessions
    @State private var path: [String] = []
    @State private var filming: Filming?

    var body: some View {
        // Keeps every page as it was left; the bar at the bottom is `MainBar`.
        TabView(selection: $page) {
            SessionListView(path: $path).toolbar(.hidden, for: .tabBar).tag(MainPage.sessions)
            AnswersView(app: app).toolbar(.hidden, for: .tabBar).tag(MainPage.answers)
            PracticeView(app: app).toolbar(.hidden, for: .tabBar).tag(MainPage.practice)
        }
        .environment(\.mainNavigation, MainNavigation(page: $page) { filming = Filming(trialID: $0) })
        .fullScreenCover(item: $filming) { filming in
            CaptureView(app: app, trialID: filming.trialID) { id in
                page = .sessions
                path = [id]
            }
        }
        .fullScreenCover(isPresented: Binding(get: { !app.settings.introSeen }, set: { app.settings.introSeen = !$0 })) {
            IntroView(settings: app.settings)
        }
        .errorAlert("Có lỗi", message: Bindable(app).error)
    }
}
