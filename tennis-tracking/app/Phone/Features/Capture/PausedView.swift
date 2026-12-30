import SwiftUI

/// A break of the player: the camera is off, so there is no picture. What is at rest, how much was filmed, and the way on.
@MainActor
struct PausedView: View {
    let state: FilmingState
    let now: Date
    let act: (CaptureAction) -> Void
    let onStop: () -> Void
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        // On its side the phone is too low for the buttons to stand below the words.
        let layout = height == .compact ? AnyLayout(HStackLayout(spacing: Space.xl)) : AnyLayout(VStackLayout(spacing: Space.l))
        layout {
            PanelScroll { words }
            buttons.frame(maxWidth: height == .compact ? 260 : .infinity)
        }
        .dynamicTypeSize(...(height == .compact ? DynamicTypeSize.accessibility1 : .accessibility5))
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            Text("Đang tạm dừng").font(.largeTitle.bold()).tracking(-0.8).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
            if let seconds = state.filmed(at: now) { Text("Đã quay \(Format.clock(seconds))").font(.title2.weight(.semibold).monospacedDigit()) }
            if state.playsWhilePaused { Notice(.warning, text: FilmingState.playsWhilePausedText + " Bấm Quay tiếp nếu muốn quay.") }
            Text(state.pausedText).fixedSize(horizontal: false, vertical: true)
            if let warning = state.warning { Notice(.warning, text: warning) }
            if let supply = state.supply { Text(supply).font(.subheadline).foregroundStyle(Palette.onNightFaint) }
        }
        .foregroundStyle(.white)
    }

    private var buttons: some View {
        VStack(spacing: Space.m) {
            Button { act(.goOn) } label: {
                HStack(spacing: Space.s) {
                    RecordMark()
                    Text("Quay tiếp")
                }
            }
            .buttonStyle(.field)
            if state.hasClosedFilm { Button("Xem phần vừa quay") { act(.lookBack) }.buttonStyle(.fieldGlass) }
            HStack(spacing: Space.m) {
                Button { act(.dim(true)) } label: { Label("Tắt màn hình", systemImage: "moon").labelStyle(.iconOnly) }.buttonStyle(.fieldGlass)
                Button(action: onStop) {
                    HStack(spacing: Space.s) {
                        RecordMark(isStop: true)
                        Text("Stop")
                    }
                    .fixedSize()
                }
                .buttonStyle(.stop)
            }
        }
    }
}
