import SwiftUI

@MainActor
struct TrialPage: View {
    let trial: Trial
    /// `nil` while the sessions are read.
    let progress: TrialProgress?
    var toRecord: [SessionStrokes] = []
    var onRecord: (SessionStrokes) -> Void = { _ in }
    var onReplay: () -> Void = {}

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                if let progress {
                    if let answer = progress.answer(for: trial) { AnswerCard(answer: answer) } else {
                        TrialProgressCard(trial: trial, progress: progress, toRecord: toRecord, onRecord: onRecord, onReplay: onReplay)
                    }
                } else {
                    ProgressView().frame(maxWidth: .infinity)
                }
                TrialOrderCard(trial: trial)
            }
            .padding(Space.l)
        }
        .navigationTitle(trial.name)
    }
}
