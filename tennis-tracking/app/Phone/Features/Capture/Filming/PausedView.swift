import SwiftUI

/// A break of the player: the camera is off, so there is no picture. What is at rest, how much was filmed, and the way on.
@MainActor
struct PausedView: View {
    let state: FilmingState
    let now: Date
    let act: (CaptureAction) -> Void
    let onStop: () -> Void

    var body: some View {
        WordsAndButtons { words } buttons: { buttons }
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            Text("Đang tạm dừng").bigTitle()
            if let seconds = state.filmed(at: now) { Text("Đã quay \(Format.clock(seconds))").font(.title2.weight(.semibold).monospacedDigit()) }
            if state.playsWhilePaused { Notice(.warning, text: FilmingState.playsWhilePausedText + " Bấm Quay tiếp nếu muốn quay.") }
            Text(state.pausedText).fixedSize(horizontal: false, vertical: true)
            if let warning = state.warning { Notice(.warning, text: warning) }
            if let supply = state.supply { Text(supply).font(.subheadline).foregroundStyle(Palette.onNightFaint) }
        }
        .foregroundStyle(.white)
    }

    @ViewBuilder private var buttons: some View {
        Button { act(.goOn) } label: { RecordLabel("Quay tiếp") }.buttonStyle(.field)
        if state.hasClosedFilm { Button("Xem phần vừa quay") { act(.lookBack) }.buttonStyle(.fieldGlass) }
        HStack(spacing: Space.m) {
            Button { act(.dim(true)) } label: { Label("Tắt màn hình", systemImage: "moon").labelStyle(.iconOnly) }.buttonStyle(.fieldGlass)
            Button(action: onStop) { RecordLabel("Stop", isStop: true).fixedSize() }.buttonStyle(.stop)
        }
    }
}
