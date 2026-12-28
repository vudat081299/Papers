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
        // On its side the phone is too low for the buttons to stand below the words.
        let layout = height == .compact ? AnyLayout(HStackLayout(spacing: Space.xl)) : AnyLayout(VStackLayout(spacing: Space.l))
        layout {
            PanelScroll { story }
            buttons.frame(maxWidth: height == .compact ? 260 : .infinity)
        }
        .padding(height == .compact ? Space.l : Space.page)
        .nightScreen()
    }

    private var story: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            Text(state.title).font(.largeTitle.bold()).tracking(-0.8).fixedSize(horizontal: false, vertical: true).accessibilityAddTraits(.isHeader)
            if let note = state.note { Notice(.warning, text: note) }
            if state.isWatchRecording {
                Notice(.warning, title: "Watch vẫn đang ghi", text: "Muốn quay tiếp buổi này thì bấm Quay tiếp rồi Start. Chơi xong thì dừng Watch.")
            }
            VStack(alignment: .leading, spacing: Space.m) {
                ForEach(state.steps) { FinishedStep(step: $0) }
            }
            if state.waitsForWatch { Text("Để hai máy gần nhau và mở app trên Watch.").font(.subheadline) }
            if let trial = state.trial, let text = trial.text {
                VStack(alignment: .leading, spacing: 2) {
                    Text(trial.name).font(.headline)
                    Text(text).font(.subheadline)
                }
                .accessibilityElement(children: .combine)
            }
            Text("Phân tích chỉ chạy khi app đang mở. Rời app thì tạm dừng, mở lại thì chạy tiếp.").font(.footnote).foregroundStyle(Palette.onNightFaint)
        }
    }

    private var buttons: some View {
        VStack(spacing: Space.m) {
            // While the Watch still records, stopping it comes first.
            if state.isWatchRecording {
                Button("Dừng Watch", action: onStopWatch).buttonStyle(.field)
                Button("Mở buổi này", action: onOpen).buttonStyle(.fieldGlass)
            } else {
                Button("Mở buổi này", action: onOpen).buttonStyle(.field)
            }
            Button(action: onNext) {
                HStack(spacing: Space.s) {
                    RecordMark()
                    Text(state.isWatchRecording ? "Quay tiếp" : "Quay buổi khác")
                }
            }
            .buttonStyle(.fieldGlass)
        }
    }
}

/// Saved, sent, analysed: how far each is.
@MainActor
private struct FinishedStep: View {
    let step: FinishedState.Step
    /// One frame for every mark, so the words next to them stay on one line.
    @ScaledMetric(relativeTo: .title2) private var markSide: CGFloat = 28

    var body: some View {
        HStack(alignment: .top, spacing: Space.m) {
            mark.frame(width: markSide, height: markSide)
            VStack(alignment: .leading, spacing: 0) {
                Text(step.title).font(.headline)
                Text(step.detail).font(.subheadline.monospacedDigit()).foregroundStyle(Palette.onNightFaint).contentTransition(.numericText())
            }
        }
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var mark: some View {
        switch step.progress {
        case .done: Image(systemName: "checkmark.circle.fill").font(.title2).foregroundStyle(Palette.nightJade).accessibilityHidden(true)
        case .active: ProgressView()
        case .waiting: Image(systemName: "circle.dotted").font(.title2).foregroundStyle(Palette.onNightFaint).accessibilityHidden(true)
        case .failed: Image(systemName: "xmark.circle.fill").font(.title2).foregroundStyle(Palette.nightCoral).accessibilityHidden(true)
        }
    }
}
