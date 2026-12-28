import SwiftUI

/// Mark on the first page, Stop on the second.
struct RecordingView: View {
    enum Page { case play, stop }

    @Environment(WatchModel.self) private var model
    @State var page = Page.play

    var body: some View {
        if model.phase != .saving, let recording = model.recording {
            TabView(selection: $page) {
                PlayPage(recording: recording).tag(Page.play)
                StopPage(recording: recording).tag(Page.stop)
            }
            .tabViewStyle(.page)
        } else {
            ProgressView("Đang lưu…")
        }
    }
}
