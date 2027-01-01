import SwiftUI
import TennisCore

/// Up to three strokes worth watching, and why.
@MainActor
struct ReviewPicksPart: View {
    struct Pick: Identifiable {
        let item: StrokeItem
        let reason: ReviewReason
        /// In movie seconds.
        let second: Double
        var id: String { item.id }
    }

    let picks: [Pick]
    let videoURL: URL
    var isFirst = false
    let onWatch: (String) -> Void
    @Environment(\.dynamicTypeSize) private var typeSize
    private static let pictureWidth: CGFloat = 92

    var body: some View {
        PagePart(title, isFirst: isFirst) {
            CardFrame {
                ForEach(picks) { pick in Button { onWatch(pick.id) } label: { row(pick) }.buttonStyle(.row) }
            }
        }
    }

    private var title: String { picks.allSatisfy { $0.reason == .marked } ? "Bạn đã Mark \(picks.count) cú" : "Xem \(picks.count) cú này" }

    private func row(_ pick: Pick) -> some View {
        LargeTextStack(spacing: Space.m, stacked: Space.s) {
            VideoThumbnail(url: videoURL, second: pick.second)
                .overlay(alignment: .bottomLeading) {
                    Label(Format.clock(pick.item.minute * 60), systemImage: "play.fill").font(.caption.weight(.semibold).monospacedDigit())
                        .foregroundStyle(Palette.onNight).padding(.horizontal, 6).padding(.vertical, 3)
                        .background(Palette.scrim.opacity(0.7), in: Capsule()).padding(Space.xs)
                        // The picture does not grow with the text.
                        .dynamicTypeSize(...DynamicTypeSize.xLarge)
                }
                .frame(width: Self.pictureWidth, height: 56)
                .roundedPicture(small: true)
            VStack(alignment: .leading, spacing: 3) {
                SideBySide { Text(pick.item.kind.title).rowName() } trailing: { if let outcome = pick.item.outcome { OutcomeTag(outcome: outcome) } }
                Text(pick.reason.words).font(.subheadline).foregroundStyle(Palette.faint)
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .foregroundStyle(Palette.ink)
        .groupRow(after: typeSize.isAccessibilitySize ? 0 : Self.pictureWidth + Space.m)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(pick.item.spoken(note: pick.reason.words))
        .accessibilityAddTraits(.isButton)
    }
}
