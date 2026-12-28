import SwiftUI

@MainActor
struct RootView: View {
    private enum Page { case sessions, answers }

    let app: AppModel
    @State private var page = Page.sessions
    @State private var path: [String] = []
    @State private var isCapturing = false

    var body: some View {
        TabView(selection: $page) {
            SessionListView(path: $path) { isCapturing = true }
                .tabItem { Label("Buổi chơi", systemImage: "figure.tennis") }
                .tag(Page.sessions)
            AnswersView(app: app) { isCapturing = true }
                .tabItem { Label("Trả lời", systemImage: "questionmark.bubble") }
                .tag(Page.answers)
        }
        .fullScreenCover(isPresented: $isCapturing) {
            CaptureView(app: app) { id in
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
