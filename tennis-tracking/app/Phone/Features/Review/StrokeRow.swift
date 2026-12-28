import SwiftUI
import TennisCore

/// One stroke in a list. The swing speed is left to the screen of the stroke.
@MainActor
struct StrokeRow: View {
    let item: StrokeItem
    /// Instead of where it was hit.
    var note: String?
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .body) private var markWidth: CGFloat = 28

    var body: some View {
        // Beside the name once the text takes several lines, not halfway down.
        HStack(alignment: typeSize.isAccessibilitySize ? .firstTextBaseline : .center, spacing: Space.s) {
            KindMark(item.kind).frame(width: markWidth)
            VStack(alignment: .leading, spacing: 2) {
                HStack(spacing: 6) {
                    Text(item.kind.title).font(.headline).foregroundStyle(item.kind == .unknown ? Palette.faint : Palette.ink)
                    if item.isMarked { Image(systemName: "flag.fill").font(.caption).foregroundStyle(Palette.ink) }
                }
                line.font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
                if typeSize.isAccessibilitySize { result }
            }
            Spacer(minLength: Space.s)
            if !typeSize.isAccessibilitySize { result }
        }
        .frame(minHeight: Touch.small)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
    }

    @ViewBuilder private var result: some View { if let outcome = item.outcome { OutcomeTag(outcome: outcome) } }

    private var time: String { Format.clock(item.minute * 60) }

    @ViewBuilder private var line: some View {
        if let note {
            Text(note)
        } else if item.kind == .unknown {
            let choose = Text("Chọn loại").fontWeight(.semibold).foregroundStyle(Palette.accent)
            if typeSize.isAccessibilitySize {
                Text(time)
                choose
            } else {
                HStack(spacing: Space.xs) { Text("\(time) ·"); choose }
            }
        } else {
            Text(item.depth == nil ? time : "\(time) · \(item.zone.title)")
        }
    }

    private var spoken: String {
        var parts = [item.kind.title, "lúc \(time)"]
        if let note { parts.append(note) } else if item.depth != nil { parts.append(item.zone.title) }
        if item.kind != .none { parts.append(item.outcome.map { "kết quả " + $0.title } ?? "chưa ghi kết quả") }
        if item.isMarked { parts.append("đã đánh dấu") }
        return parts.joined(separator: ", ")
    }
}

/// The result of one stroke at the end of its row.
@MainActor
struct OutcomeTag: View {
    let outcome: ShotOutcome

    var body: some View {
        HStack(spacing: Space.xs) {
            Text(outcome.title)
            Image(systemName: outcome.symbol).font(.caption.weight(.bold))
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(outcome.ink)
        .fixedSize()
    }
}
