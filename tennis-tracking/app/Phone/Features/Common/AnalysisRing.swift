import SwiftUI
import TennisCore

/// How far the analysis is, as the ring of the session it works on.
@MainActor
struct AnalysisRing: View {
    let story: AnalysisStory
    /// `nil` until strokes are found.
    let minutes: SessionMinutes?

    var body: some View {
        VStack(spacing: Space.l) {
            RingFrame {
                if let minutes, minutes.strokes > 0 {
                    SessionRing(series: minutes.series, progress: story.share ?? 0)
                } else {
                    GoalRing(share: story.share ?? 0, reach: 0.15)
                }
            } middle: {
                RingNumber(story.count.value, story.count.caption)
            }
            Text(story.words).font(.subheadline.weight(.medium)).multilineTextAlignment(.center)
                .fixedSize(horizontal: false, vertical: true)
                .padding(.horizontal, Space.page)
        }
    }
}

/// The steps next to each other, one below the other for large text.
@MainActor
struct AnalysisSteps: View {
    let steps: [AnalysisStory.Step]
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if typeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: Space.m) {
                ForEach(steps) { step in HStack(spacing: Space.m) { mark(step); words(step, .leading) }.accessibilityElement(children: .combine) }
            }
        } else {
            HStack(alignment: .top, spacing: Space.s) {
                ForEach(steps) { step in
                    VStack(spacing: Space.s) { mark(step); words(step, .center) }.frame(maxWidth: .infinity).accessibilityElement(children: .combine)
                }
            }
        }
    }

    private func mark(_ step: AnalysisStory.Step) -> some View {
        let isDone = step.progress == .done
        return Image(systemName: isDone ? "checkmark" : step.kind.symbol)
            .font(.system(size: 18, weight: .semibold))
            .foregroundStyle(isDone ? Palette.onAccent : Palette.ink)
            .frame(width: Touch.small, height: Touch.small)
            .background(isDone ? Palette.accent : Palette.sunken, in: Circle())
            .overlay { if step.progress == .running { Circle().strokeBorder(Palette.jade, lineWidth: 2) } }
            .accessibilityHidden(true)
    }

    private func words(_ step: AnalysisStory.Step, _ alignment: HorizontalAlignment) -> some View {
        VStack(alignment: alignment, spacing: 0) {
            Text(step.kind.name).font(.subheadline.weight(.semibold))
            Text(step.detail).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
        }
    }
}

private extension AnalysisStep {
    var name: String {
        switch self {
        case .join: return "Ghép phim"
        case .sync: return "Khớp giờ"
        case .detect: return "Tìm cú"
        case .plays: return "Nghe bóng"
        case .locate: return "Chỗ đứng"
        }
    }

    var symbol: String {
        switch self {
        case .join: return "film.stack"
        case .sync: return "clock"
        case .detect: return "waveform"
        case .plays: return "tennisball"
        case .locate: return "person"
        }
    }
}
