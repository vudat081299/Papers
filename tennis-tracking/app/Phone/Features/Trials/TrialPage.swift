import SwiftUI

/// One trial: which block comes next, or how it came out, and below it what to do.
@MainActor
struct TrialPage<More: View>: View {
    let trial: Trial
    let stage: TrialStage
    let toRecord: [SessionStrokes]
    /// Without a navigation bar: the page then has its own menu, and a strip once it is scrolled.
    let isMainPage: Bool
    let act: (TrialAction) -> Void
    @ViewBuilder let more: More

    var body: some View {
        HeroPage {
            VStack(alignment: .leading, spacing: Space.l) {
                HStack(alignment: .top) {
                    HeroTitle(question, headline)
                    if isMainPage { TrialMenu { act(.delete) } }
                }
                picture
            }
            .padding(.horizontal, Space.page)
            .padding(.top, Space.xs)
        } compact: {
            if isMainPage { HeroStrip(question, headline) } else { NoStrip() }
        } content: {
            parts
            TrialOrderPart(trial: trial)
            more
        }
    }

    private var question: String { "\(trial.name.prefix(1).uppercased())\(trial.name.dropFirst()) có đỡ hỏng không?" }

    private var headline: String {
        switch stage {
        case .reading: return "Đang mở…"
        case .playing: return "Còn \(trial.blocksLeft) lượt nữa"
        case .unfinished(let progress):
            if !toRecord.isEmpty { return "Đánh đủ lượt, còn chấm kết quả" }
            return progress.void.isEmpty ? "Chờ phân tích xong" : "Còn \(progress.void.count) lượt đánh lại"
        case .over(let result): return result.answer.answer
        }
    }

    @ViewBuilder private var picture: some View {
        switch stage {
        case .reading: TrialRing(trial: trial) { ProgressView().tint(Palette.onNight) }
        case .playing(let next, _):
            TrialRing(trial: trial) {
                RingWords(top: "Lượt \(next + 1), \(trial.strokesPerBlock) cú", middle: trial.armTitle(next), bottom: trial.way(next))
            }
        case .unfinished(let progress):
            TrialRing(trial: trial) { RingWords(top: "Đã chấm đủ", middle: "\(progress.ready)/\(progress.planned)", bottom: "lượt") }
        case .over(let result): if !result.answer.arms.isEmpty { BlockDotsChart(dots: result.dots, arms: result.answer.arms, strokesPerBlock: trial.strokesPerBlock) }
        }
    }

    @ViewBuilder private var parts: some View {
        switch stage {
        case .reading: EmptyView()
        case .playing(let next, let progress): PlayingParts(trial: trial, next: next, progress: progress, toRecord: toRecord, act: act)
        case .unfinished(let progress): UnfinishedParts(trial: trial, progress: progress, toRecord: toRecord, act: act)
        case .over(let result): ResultParts(result: result)
        }
    }
}

/// The blocks in the order that was drawn: the new way green, the old way white, the ones still to come pale.
@MainActor
private struct TrialRing<Words: View>: View {
    let trial: Trial
    @ViewBuilder let words: Words

    var body: some View {
        VStack(spacing: Space.l) {
            ZStack {
                SegmentRing(segments: segments)
                words.frame(maxWidth: 190)
            }
            .frame(maxWidth: 287)
            LegendRow([.init(Palette.nightJade, "cách mới"), .init(Palette.onNight, "cách cũ")])
        }
        .frame(maxWidth: .infinity)
    }

    private var segments: [SegmentRing.Segment] {
        let played = Set(trial.runs.map(\.index))
        return trial.order.indices.map { index in
            let color = trial.isNewWay(index) ? Palette.nightJade : Palette.onNight
            let isNext = index == trial.nextIndex
            return .init(color: played.contains(index) || isNext ? color : color.opacity(0.32), isCurrent: isNext)
        }
    }
}

@MainActor
private struct RingWords: View {
    let top: String
    let middle: String
    let bottom: String

    var body: some View {
        VStack(spacing: Space.xs) {
            Text(top).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
            Text(middle).font(.largeTitle.bold()).lineLimit(1).minimumScaleFactor(0.6)
            Text(bottom).font(.subheadline.weight(.medium)).lineLimit(3).minimumScaleFactor(0.75)
        }
        .multilineTextAlignment(.center)
        // The way is written out in full below the ring.
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .accessibilityElement(children: .combine)
    }
}
