import SwiftUI

/// The tab of its own. Trials now end the answers screen, so this file goes when `RootView` drops the tab.
@MainActor
struct TrialListView: View {
    @Environment(AppModel.self) private var app

    var body: some View {
        NavigationStack {
            ScrollView { TrialListCard(trials: app.trials).padding(Space.l) }
                .screenBackground()
                .navigationTitle("Thử nghiệm")
        }
    }
}
