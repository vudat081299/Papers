import SwiftUI

/// Joins one trial to its page: what is tapped there is done here. On the main page and on the page of an earlier trial.
@MainActor
struct TrialScreen<More: View>: View {
    let model: TrialModel
    let trial: Trial
    let isMainPage: Bool
    /// What follows below the trial.
    @ViewBuilder let more: More
    @State private var recording: SessionStrokes?
    @Environment(\.mainNavigation) private var navigation

    var body: some View {
        TrialPage(trial: trial, stage: TrialStage(trial, model.progress), toRecord: model.toRecord, isMainPage: isMainPage, act: act) { more }
            .sheet(item: $recording, onDismiss: { Task { await model.load() } }) { session in
                OutcomeWalkView(app: model.app, sessionID: session.id, purpose: .trial(Set(model.progress?.unrecorded[session.id] ?? [])))
            }
    }

    private func act(_ action: TrialAction) {
        switch action {
        case .film: navigation.film(trial.id)
        case .record(let session): recording = session
        case .replay: Task { await model.replay() }
        case .delete: Task { await model.delete() }
        }
    }
}

enum TrialAction {
    case film, replay, delete
    case record(SessionStrokes)
}
