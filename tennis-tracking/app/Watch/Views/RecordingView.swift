import SwiftUI

/// Mark on the first page. Stop is one page away, because a bent wrist can press the screen.
struct RecordingView: View {
    enum Page { case mark, status }

    @Environment(WatchModel.self) private var model
    @State var page = Page.mark

    var body: some View {
        if model.phase != .saving, let recording = model.recording {
            TabView(selection: $page) {
                NavigationStack { MarkPage(recording: recording) }.tag(Page.mark)
                NavigationStack { StatusPage() }.tag(Page.status)
            }
            .tabViewStyle(.verticalPage)
        } else {
            ProgressView("Đang lưu…")
        }
    }
}
