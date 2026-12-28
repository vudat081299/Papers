import SwiftUI

/// Never scrolled away: Stop, the way to a dark screen, and calling the Watch again while it does not record.
@MainActor
struct FilmingButtons: View {
    let state: FilmingState
    /// The block, when an alarm covers the place where its button stands.
    var turn: TrialTurn?
    let act: (CaptureAction) -> Void
    let onStop: () -> Void

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Space.m) { buttons(dim: TitleAndIconLabelStyle()) }
            HStack(spacing: Space.m) { buttons(dim: IconOnlyLabelStyle()) }
            VStack(spacing: Space.s) { buttons(dim: TitleAndIconLabelStyle()) }
        }
    }

    @ViewBuilder private func buttons(dim style: some LabelStyle) -> some View {
        if let turn { Button(turn.button) { act(turn.action) }.buttonStyle(.fieldGlass) }
        if state.canCallWatch {
            Button(state.isCallingWatch ? "Đang gọi…" : "Thử lại") { act(.callWatch) }.buttonStyle(.fieldGlass).disabled(state.isCallingWatch)
        }
        Button { act(.dim(true)) } label: { Label("Tắt màn hình", systemImage: "moon").labelStyle(style) }.buttonStyle(.fieldGlass)
        Button(action: onStop) {
            HStack(spacing: Space.s) {
                RecordMark(isStop: true)
                Text("Stop")
            }
        }
        .buttonStyle(.stop)
    }
}
