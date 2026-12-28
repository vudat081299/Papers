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
