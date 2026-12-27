import SwiftUI

@MainActor
struct RootView: View {
    let app: AppModel
    @State private var path: [String] = []
    @State private var isCapturing = false

    var body: some View {
        TabView {
            SessionListView(path: $path) { isCapturing = true }
                .tabItem { Label("Buổi chơi", systemImage: "figure.tennis") }
            AnswersView()
                .tabItem { Label("Trả lời", systemImage: "questionmark.bubble") }
            TrialListView()
                .tabItem { Label("Thử nghiệm", systemImage: "arrow.left.arrow.right") }
        }
        .fullScreenCover(isPresented: $isCapturing) {
            CaptureView(app: app) { path = [$0] }
        }
        .fullScreenCover(isPresented: Binding(get: { !app.settings.introSeen }, set: { app.settings.introSeen = !$0 })) {
            IntroView(settings: app.settings)
        }
        .task { await app.begin() }
        .errorAlert("Có lỗi", message: Bindable(app).error)
    }
}
