import SwiftUI

struct RootView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        switch model.phase {
        case .launching:
            ProgressView("Đang mở…")
        case .recording, .saving:
            RecordingView()
        case .ready, .starting:
            if model.needsPermission { PermissionView() } else { pages }
        }
    }

    private var pages: some View {
        @Bindable var model = model
        return TabView(selection: $model.page) {
            NavigationStack { ReadyView() }.tag(WatchModel.Page.ready)
            NavigationStack { SyncView() }.tag(WatchModel.Page.sync)
        }
        .tabViewStyle(.verticalPage)
    }
}
