import SwiftUI

struct RootView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        @Bindable var model = model
        switch model.phase {
        case .launching:
            ProgressView("Đang mở…")
        case .recording, .saving:
            RecordingView()
        case .ready, .starting:
            TabView(selection: $model.page) {
                NavigationStack { ReadyView() }.tag(WatchModel.Page.ready)
                NavigationStack { SyncView() }.tag(WatchModel.Page.sync)
            }
            .tabViewStyle(.verticalPage)
        }
    }
}

/// A message the player closes with a tap.
struct Banner: View {
    let text: String
    let symbol: String
    let tint: Color
    let dismiss: () -> Void

    var body: some View {
        Button(action: dismiss) {
            Label {
                Text(text).font(.footnote).multilineTextAlignment(.leading)
            } icon: {
                Image(systemName: symbol).foregroundStyle(tint)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.roundedRectangle)
        .accessibilityHint("Chạm để ẩn")
    }
}
