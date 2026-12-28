import SwiftUI

@MainActor
struct TrialPage: View {
    let trial: Trial
    /// `nil` while the sessions are read.
    let progress: TrialProgress?
    var toRecord: [SessionStrokes] = []

    var body: some View {
        ScrollView {
            VStack(spacing: Space.l) {
                if let progress {
                    if let answer { AnswerCard(answer: answer) } else { TrialProgressCard(trial: trial, progress: progress, toRecord: toRecord) }
                } else {
                    ProgressView().frame(maxWidth: .infinity)
                }
                TrialOrderCard(trial: trial)
            }
            .padding(Space.l)
        }
        .navigationTitle(trial.name)
    }

    private var answer: TrialAnswer? {
        progress.flatMap { progress in
            progress.report.map { TrialAnswer($0, unverified: progress.unverifiedSessions, change: trial.change, shares: progress.shares) }
        }
    }
}
