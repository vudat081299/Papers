import SwiftUI

/// Never scrolled away: Stop, a break, the way to a dark screen, and calling the Watch again while it does not record.
@MainActor
struct FilmingButtons: View {
    let state: FilmingState
    /// The block, when an alarm covers the place where its button stands.
    var turn: TrialTurn?
    let act: (CaptureAction) -> Void
    let onStop: () -> Void

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: Space.m) { buttons(dim: TitleAndIconLabelStyle(), isRow: true) }
            HStack(spacing: Space.m) { buttons(dim: IconOnlyLabelStyle(), isRow: true) }
            VStack(spacing: Space.s) { buttons(dim: TitleAndIconLabelStyle(), isRow: false) }
        }
    }

    /// In a row the short words leave their room to the long ones, instead of breaking them.
    @ViewBuilder private func buttons(dim style: some LabelStyle, isRow: Bool) -> some View {
        if let turn { Button { act(turn.action) } label: { Text(turn.button).fixedSize(horizontal: isRow, vertical: false) }.buttonStyle(.fieldGlass) }
        if state.canCallWatch {
            Button { act(.callWatch) } label: { Text(state.isCallingWatch ? "Đang gọi…" : "Thử lại").fixedSize(horizontal: isRow, vertical: false) }
                .buttonStyle(.fieldGlass).disabled(state.isCallingWatch)
        }
        Button { act(.dim(true)) } label: {
            Label("Tắt màn hình", systemImage: "moon").labelStyle(style).fixedSize(horizontal: isRow, vertical: false)
        }
        .buttonStyle(.fieldGlass)
        if state.canPause {
            Button { act(.pause) } label: { Text("Tạm dừng").fixedSize(horizontal: isRow, vertical: false) }.buttonStyle(.fieldGlass)
        }
        Button(action: onStop) {
            HStack(spacing: Space.s) {
                RecordMark(isStop: true)
                Text("Stop")
            }
            .fixedSize(horizontal: isRow, vertical: false)
        }
        .buttonStyle(.stop)
    }
}
