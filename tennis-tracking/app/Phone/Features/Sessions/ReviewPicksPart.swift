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

    var body: some View {
        PagePart(title, isFirst: isFirst) {
            VStack(spacing: 0) {
                ForEach(picks) { pick in
                    if pick.id != picks.first?.id { Hairline() }
                    Button { onWatch(pick.id) } label: { row(pick) }.buttonStyle(.plain)
                }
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
                }
                .frame(width: 92, height: 56)
                .clipShape(RoundedRectangle(cornerRadius: Radius.picture, style: .continuous))
            VStack(alignment: .leading, spacing: 2) {
                name(pick.item).font(.headline)
                Text(pick.reason.words).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            }
            .multilineTextAlignment(.leading)
            .frame(maxWidth: .infinity, alignment: .leading)
            if !typeSize.isAccessibilitySize { Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Palette.faint) }
        }
        .padding(.vertical, Space.s)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(pick.item.spoken(note: pick.reason.words))
        .accessibilityAddTraits(.isButton)
    }

    private func name(_ item: StrokeItem) -> Text {
        let place = item.depth.map { ", \(Format.depth($0).lowercased())" } ?? ""
        guard let outcome = item.outcome else { return Text(item.kind.title + place) }
        return Text(Image(systemName: outcome.symbol)).foregroundStyle(outcome.ink) + Text(" \(outcome.title)").foregroundStyle(outcome.ink)
            + Text(" · \(item.kind.title.lowercased())\(place)")
    }
}
