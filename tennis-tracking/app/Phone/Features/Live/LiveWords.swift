import SwiftUI
import TennisCore

/// What the live screen says while there is no stroke to show: a few large words, and below them what to do.
@MainActor
struct LiveWords<Detail: View>: View {
    let title: String
    @ViewBuilder let detail: Detail

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            Text(title).font(.system(size: 44, weight: .bold)).tracking(-1).accessibilityAddTraits(.isHeader)
            detail.font(.headline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
        }
        .minimumScaleFactor(0.5)
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

/// The name of the last stroke and its speed.
@MainActor
struct LiveStrokeView: View {
    let state: LiveState
    @Environment(\.verticalSizeClass) private var height
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: Space.s) {
            if let hit = state.latest {
                stroke(hit)
                if let trouble = state.trouble { Text(trouble).font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint) }
            } else {
                LiveWords(title: state.waiting) { if let trouble = state.trouble { Text(trouble) } }
            }
        }
        .minimumScaleFactor(0.5)
        .frame(maxWidth: .infinity, alignment: .leading)
        .animation(.easeOut(duration: 0.2), value: state.latest?.id)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.updatesFrequently)
    }

    private func stroke(_ hit: LiveHit) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(spacing: Space.m) {
                KindShape(kind: hit.shape).fill(hit.hasKind ? hit.shape.color : Palette.onNightFaint).frame(width: 30, height: 30).accessibilityHidden(true)
                Text(hit.title).lineLimit(1)
            }
            // Without a speed the name is all there is, and takes its place.
            .font(.system(size: hit.peakDPS == nil ? 64 : 44, weight: .bold)).tracking(-1)
            if let peak = hit.peakDPS {
                HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                    // Digits of their own width: a leading 1 stands on the edge of the words above and below.
                    Text(Format.number(peak)).font(.system(size: height == .compact ? 96 : 120, weight: .bold)).tracking(-4).lineLimit(1)
                    Text("°/s").font(.title.weight(.semibold)).foregroundStyle(Palette.onNightFaint)
                }
                Text("Tốc độ vung").font(.headline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
            }
        }
        .id(hit.id)
        // The old one goes at once: two of them would not fit.
        .transition(.asymmetric(insertion: reduceMotion ? .opacity : .scale(scale: 0.9, anchor: .leading).combined(with: .opacity), removal: .identity))
    }
}

/// Strokes and heart rate, each in its half whether there is a number yet or not.
@MainActor
struct LiveFacts: View {
    let state: LiveState

    var body: some View {
        HStack(alignment: .top, spacing: Space.l) {
            LiveFact(value: state.stage == .playing ? "\(state.strokes)" : nil, unit: state.strokesCaption)
            LiveFact(value: state.bpm.map { "\($0)" }, unit: "nhịp/phút", symbol: "heart.fill")
        }
        .accessibilityHidden(state.stage != .playing)
    }
}

/// A number and what it counts.
@MainActor
private struct LiveFact: View {
    let value: String?
    let unit: String
    var symbol: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(value ?? "–").font(.largeTitle.bold().monospacedDigit()).foregroundStyle(value == nil ? Palette.onNightFaint : Palette.onNight)
            HStack(spacing: Space.xs) {
                if let symbol { Image(systemName: symbol).foregroundStyle(value == nil ? Palette.onNightFaint : Palette.nightCoral).accessibilityHidden(true) }
                Text(unit).foregroundStyle(Palette.onNightFaint)
            }
            .font(.subheadline.weight(.medium))
        }
        .lineLimit(1)
        .minimumScaleFactor(0.6)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(value ?? "Chưa có") \(unit)")
    }
}
