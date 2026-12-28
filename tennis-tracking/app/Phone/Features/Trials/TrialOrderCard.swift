import SwiftUI

/// Every block in the order that was drawn: which way, played or not, and the next one.
@MainActor
struct TrialOrderCard: View {
    let trial: Trial
    @ScaledMetric(relativeTo: .footnote) private var side: CGFloat = Touch.small

    var body: some View {
        let played = Set(trial.runs.map(\.index))
        Card("Thứ tự đã bốc thăm") {
            way("Cũ", trial.oldWay, isNew: false)
            way("Mới", trial.newWay, isNew: true)
            LazyVGrid(columns: [GridItem(.adaptive(minimum: side), spacing: Space.s)], spacing: Space.s) {
                ForEach(trial.order.indices, id: \.self) { index in cell(index, isPlayed: played.contains(index)) }
            }
        } trailing: {
            Text("\(played.count)/\(trial.order.count) đã chơi").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
        }
    }

    private func way(_ arm: String, _ text: String, isNew: Bool) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            Text(arm).font(.footnote.weight(.semibold))
                .padding(.horizontal, Space.s)
                .padding(.vertical, Space.xs)
                .background(fill(isNew), in: RoundedRectangle(cornerRadius: Radius.bar, style: .continuous))
            Text(text).font(.subheadline)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Cách \(arm.lowercased()): \(text)")
    }

    private func cell(_ index: Int, isPlayed: Bool) -> some View {
        let isNew = trial.order[index] == "new"
        let shape = RoundedRectangle(cornerRadius: 10, style: .continuous)
        return VStack(spacing: 0) {
            if isPlayed {
                Image(systemName: "checkmark").font(.caption.weight(.bold)).foregroundStyle(Palette.good)
            } else {
                Text("\(index + 1)").font(.caption.monospacedDigit()).foregroundStyle(Palette.faint)
            }
            Text(isNew ? "Mới" : "Cũ").font(.footnote.weight(.semibold))
        }
        .frame(maxWidth: .infinity, minHeight: side)
        .background(fill(isNew), in: shape)
        .overlay { if index == trial.nextIndex { shape.strokeBorder(Palette.accent, lineWidth: 2) } }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Lượt \(index + 1), \(trial.armTitle(index))\(isPlayed ? ", đã chơi" : index == trial.nextIndex ? ", lượt kế" : "")")
    }

    private func fill(_ isNew: Bool) -> Color { isNew ? Palette.accent.opacity(0.15) : Palette.sunken }
}
