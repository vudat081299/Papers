import SwiftUI

/// The numbers of a stroke, each on the band of what is usual for the player.
@MainActor
struct StrokeFactRows: View {
    let facts: StrokeFacts

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(facts.facts) { FactRow(fact: $0) }
            if !facts.legend.isEmpty { Text(facts.legend).font(.footnote).foregroundStyle(Palette.faint).padding(.top, Space.xs) }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

@MainActor
private struct FactRow: View {
    let fact: StrokeFact
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        Group {
            if typeSize.isAccessibilitySize {
                VStack(alignment: .leading, spacing: Space.s) {
                    words
                    number
                    if fact.usual != nil { band }
                }
                .padding(.vertical, Space.s)
            } else {
                HStack(spacing: Space.m) {
                    words.frame(maxWidth: .infinity, alignment: .leading)
                    band.frame(width: 112)
                    number.lineLimit(1).minimumScaleFactor(0.7).frame(width: 78, alignment: .trailing)
                }
                .frame(minHeight: 50)
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(["\(fact.name) \(fact.value) \(fact.unit)", fact.remark].filter { !$0.isEmpty }.joined(separator: ", "))
    }

    private var words: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(fact.name).font(.subheadline.weight(.semibold))
            if !fact.remark.isEmpty { Text(fact.remark).font(.footnote).foregroundStyle(Palette.faint) }
        }
    }

    private var number: some View {
        Text(fact.value).font(.headline.monospacedDigit()) + Text(fact.unit.isEmpty ? "" : "\u{00A0}" + fact.unit).font(.footnote).foregroundStyle(Palette.faint)
    }

    @ViewBuilder private var band: some View { if let usual = fact.usual { UsualBand(picture: usual) } else { Color.clear.frame(height: 20) } }
}

/// The range as a thick piece of a thin track, the stroke as a dot.
@MainActor
private struct UsualBand: View {
    let picture: UsualRange.Picture

    var body: some View {
        GeometryReader { proxy in
            let dot: CGFloat = 14
            // The dot stays whole at both ends.
            let room: CGFloat = proxy.size.width - dot
            let start: CGFloat = room * CGFloat(picture.band.lowerBound)
            let end: CGFloat = room * CGFloat(picture.band.upperBound)
            ZStack(alignment: .leading) {
                Capsule().fill(Palette.sunken).frame(height: 4)
                Capsule().fill(Palette.muted).frame(width: end - start + dot, height: 12).offset(x: start)
                Circle().fill(Palette.accent)
                    .overlay { Circle().stroke(Palette.background, lineWidth: 2.5) }
                    .frame(width: dot, height: dot).offset(x: room * CGFloat(picture.dot))
            }
            .frame(height: proxy.size.height)
        }
        .frame(height: 20)
    }
}
