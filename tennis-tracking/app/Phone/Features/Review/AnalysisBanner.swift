import SwiftUI

/// Where the analysis of this session stands, until it is done.
@MainActor
struct AnalysisBanner: View {
    let model: ReviewModel
    let onCalibrate: () -> Void
    let onPickWearer: ([Double]) -> Void
    let onMatchClock: () -> Void
    let onMerge: (() -> Void)?
    @State private var asksToSkip = false
    @State private var pace = AnalysisPace()

    var body: some View {
        if let state = model.state, state != .done {
            AnalysisCard(state: state, timeLeft: pace.text, session: AnalysisCard.Session(model.bundle), act: act)
                .onChange(of: state, initial: true) { pace.note(state, at: Date()) }
                .confirmationDialog("Bỏ qua vị trí?", isPresented: $asksToSkip, titleVisibility: .visible) {
                    Button("Bỏ qua cho buổi này") { Task { await model.skipPositions() } }
                } message: {
                    Text("Bạn vẫn xem được mọi cú, nhưng sẽ không có bản đồ sân và tốc độ chạy cho phần còn lại.")
                }
        }
    }

    private var act: AnalysisCard.Actions {
        AnalysisCard.Actions(start: { model.app.analysis.start(model.sessionID) }, stop: { model.app.analysis.stop(model.sessionID) },
                             skip: { asksToSkip = true }, calibrate: onCalibrate, pickWearer: onPickWearer, matchClock: onMatchClock, merge: onMerge)
    }
}
