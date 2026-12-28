import SwiftUI

/// The third main page: what is being tried now, and what came out of earlier trials.
@MainActor
struct PracticeView: View {
    let app: AppModel

    var body: some View {
        NavigationStack {
            ScrollView { TrialListCard(trials: app.trials, outcomes: [:]).padding(Space.l) }
                .screenBackground()
                .bandNavigation("Tập")
                .mainBar(filmsItself: true)
        }
    }
}
