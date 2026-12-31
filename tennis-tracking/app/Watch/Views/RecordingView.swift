import SwiftUI
import TennisCore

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
            .alert(refusal?.action == .stop ? "iPhone chưa dừng" : "iPhone chưa quay", isPresented: isRefused, presenting: refusal) { refusal in
                if refusal.action == .stop { Button("Chỉ dừng Watch", role: .destructive) { Task { await model.stop() } } }
                Button("Đã hiểu", role: .cancel) {}
            } message: { Text($0.reason + " Watch vẫn ghi.") }
        } else {
            ProgressView("Đang lưu…")
        }
    }

    private var refusal: PhoneAsk.Refusal? { model.ask.refusal }

    private var isRefused: Binding<Bool> {
        Binding { model.ask.refusal != nil } set: { if !$0 { model.ask.settle() } }
    }
}
