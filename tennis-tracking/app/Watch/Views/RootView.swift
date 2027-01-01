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
            if model.needsPermission {
                PermissionView { Task { await model.askPermission() } }
            } else {
                pages
            }
        }
    }

    private var pages: some View {
        @Bindable var model = model
        return TabView(selection: $model.page) {
            ReadyView().tag(WatchModel.Page.ready)
            if let finished = model.finished {
                OverView(summary: finished.summary, transfer: model.outbox.items.first { $0.id == finished.id }, isStuck: model.outbox.isStuck,
                         openList: { model.page = .sync }, goOn: model.canGoOn ? { Task { await model.goOn() } } : nil)
                .tag(WatchModel.Page.over)
            }
            NavigationStack { SyncView() }.tag(WatchModel.Page.sync)
        }
        .tabViewStyle(.verticalPage)
        // Built anew when a page comes or goes: taking one out from under the page on the screen can leave the screen black.
        .id(model.finished?.id)
    }
}
