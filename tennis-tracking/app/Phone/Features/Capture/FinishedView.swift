import SwiftUI

/// Right after Stop. One way on; the rest happens by itself.
@MainActor
struct FinishedView: View {
    let state: FinishedState
    let onOpen: () -> Void
    let onStopWatch: () -> Void
    let onNext: () -> Void
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        VStack(spacing: Space.m) {
            PanelScroll { story }
            buttons
        }
        .padding(height == .compact ? Space.m : Space.xl)
        .frame(maxWidth: 560)
        .fieldScreen()
    }

    private var story: some View {
        VStack(spacing: height == .compact ? Space.l : Space.xl) {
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
        }
        .frame(maxWidth: .infinity)
    }

    private var buttons: some View {
        let layout = height == .compact ? AnyLayout(HStackLayout(spacing: Space.l)) : AnyLayout(VStackLayout(spacing: Space.s))
        return layout {
            // While the Watch still records, stopping it comes first.
            if state.isWatchRecording {
                Button("Mở buổi này", action: onOpen).buttonStyle(.secondary(Palette.ink, minHeight: Touch.field))
            } else {
                Button("Mở buổi này", action: onOpen).buttonStyle(.field)
            }
            Button(state.isWatchRecording ? "Quay tiếp" : "Quay buổi khác", action: onNext).buttonStyle(.text(Palette.ink))
        }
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
    /// One frame for every mark, so the words under them stay on one line.
    @ScaledMetric(relativeTo: .title) private var markSide: CGFloat = 40

    var body: some View {
        VStack(spacing: Space.m) {
            let layout = typeSize.isAccessibilitySize ? AnyLayout(VStackLayout(alignment: .leading, spacing: Space.m))
                : AnyLayout(HStackLayout(alignment: .top, spacing: Space.s))
            layout {
                ForEach(steps) { step in
                    VStack(spacing: Space.xs) {
                        mark(step.progress).frame(width: markSide, height: markSide)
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
        .cardSurface(radius: Radius.card)
    }

    private var waitsForWatch: Bool { steps.contains { $0.title == "Watch" && $0.progress == .active } }

    @ViewBuilder private func mark(_ progress: FinishedState.Progress) -> some View {
        switch progress {
        case .done: Image(systemName: "checkmark.circle.fill").font(.title).foregroundStyle(Palette.good).accessibilityHidden(true)
        case .active: ProgressView()
        case .waiting: Image(systemName: "circle.dotted").font(.title).foregroundStyle(Palette.faint).accessibilityHidden(true)
        case .failed: Image(systemName: "xmark.circle.fill").font(.title).foregroundStyle(Palette.danger).accessibilityHidden(true)
        }
    }
}
