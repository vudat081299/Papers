import SwiftUI

/// Right after Stop. One way on; the rest happens by itself.
@MainActor
struct FinishedView: View {
    let state: FinishedState
    let onOpen: () -> Void
    let onStopWatch: () -> Void
    let onNext: () -> Void

    var body: some View {
        ScrollView {
            VStack(spacing: Space.xl) {
                Text(state.title)
                    .font(.largeTitle.bold())
                    .multilineTextAlignment(.center)
                    .accessibilityAddTraits(.isHeader)
                if let note = state.note { Notice(.warning, text: note) }
                if state.isWatchRecording { watchGoesOn }
                AfterStopSteps(steps: state.steps)
                Text("Phân tích chỉ chạy khi app đang mở. Rời app thì tạm dừng, mở lại thì chạy tiếp.")
                    .font(.subheadline)
                    .multilineTextAlignment(.center)
                VStack(spacing: Space.s) {
                    Button("Mở buổi này", action: onOpen).buttonStyle(.field)
                    Button(state.isWatchRecording ? "Quay tiếp" : "Quay buổi khác", action: onNext).buttonStyle(.text(Palette.ink))
                }
            }
            .padding(Space.xl)
            .frame(maxWidth: 560)
            .frame(maxWidth: .infinity)
        }
        .scrollBounceBehavior(.basedOnSize)
        .fieldScreen()
    }

    private var watchGoesOn: some View {
        Card("Watch vẫn đang ghi") {
            Text("Muốn quay tiếp buổi này thì bấm Quay tiếp rồi Start. Chơi xong thì dừng Watch.").font(.subheadline)
            Button("Dừng Watch", action: onStopWatch).buttonStyle(.stop)
        }
    }
}

/// Saved, sent, analysed: three marks on one line, or one below the other for large text.
@MainActor
private struct AfterStopSteps: View {
    let steps: [FinishedState.Step]
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(spacing: Space.m) {
            let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.m))
                : AnyLayout(HStackLayout(alignment: .top, spacing: Space.s))
            layout {
                ForEach(steps) { step in
                    VStack(spacing: Space.xs) {
                        mark(step.progress).frame(minHeight: 32)
                        Text(step.title).font(.headline)
                        Text(step.detail).font(.footnote.monospacedDigit()).foregroundStyle(Palette.faint).contentTransition(.numericText())
                    }
                    .frame(maxWidth: .infinity)
                    .accessibilityElement(children: .combine)
                }
            }
            if waitsForWatch { Text("Để hai máy gần nhau và mở app trên Watch.").font(.footnote).foregroundStyle(Palette.faint) }
        }
        .padding(Space.l)
        .background(Palette.surface, in: RoundedRectangle(cornerRadius: Radius.card, style: .continuous))
    }

    private var waitsForWatch: Bool { steps.contains { $0.title == "Watch" && $0.progress == .active } }

    @ViewBuilder private func mark(_ progress: FinishedState.Progress) -> some View {
        switch progress {
        case .done: Image(systemName: "checkmark.circle.fill").font(.title).foregroundStyle(Palette.good).accessibilityHidden(true)
        case .active: ProgressView().controlSize(.large)
        case .waiting: Image(systemName: "circle.dotted").font(.title).foregroundStyle(Palette.faint).accessibilityHidden(true)
        case .failed: Image(systemName: "xmark.circle.fill").font(.title).foregroundStyle(Palette.danger).accessibilityHidden(true)
        }
    }
}
