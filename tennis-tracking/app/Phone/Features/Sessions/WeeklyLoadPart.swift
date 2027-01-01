import SwiftUI

/// Strokes of the last four weeks, a block for each session.
@MainActor
struct WeeklyLoadPart: View {
    let load: WeeklyLoad
    var isFirst = false

    var body: some View {
        PagePart("Cú mỗi tuần", remark: "Mỗi khúc là một buổi.", isFirst: isFirst) {
            WeekBlocks(load: load)
            if let average { Text(average).smallPrint() }
            if let note = load.note {
                Notice(.warning, text: note)
                Text(WeeklyLoad.pain).smallPrint()
            }
        } trailing: {
            MoreText(["Đếm mọi loại cú, chỉ trong những buổi có đeo Watch.", "Mỗi cột là bảy ngày, đếm ngược từ hôm nay, không theo tuần của lịch.", WeeklyLoad.pain])
        }
    }

    private var average: String? {
        guard let usual = load.usual else { return nil }
        let text = "Các tuần trước trung bình \(Format.number(usual)) cú."
        return load.hasPartial ? text + " Tuần đầu chưa đủ 7 ngày nên không tính vào." : text
    }
}

/// Four columns, the newest at the right; lying down when the text is very large.
@MainActor
private struct WeekBlocks: View {
    let load: WeeklyLoad
    private static let height: CGFloat = 66
    /// A week without a stroke is still a column.
    private static let empty: CGFloat = 3
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if typeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: Space.m) { ForEach(load.counts.indices, id: \.self) { row($0) } }
        } else {
            HStack(alignment: .bottom, spacing: 11) { ForEach(load.counts.indices.reversed(), id: \.self) { column($0) } }
        }
    }

    private func column(_ week: Int) -> some View {
        VStack(spacing: Space.xs) {
            Text("\(load.counts[week])").font(.footnote.weight(.semibold).monospacedDigit())
            VStack(spacing: 2) {
                ForEach(Array(load.sessions[week].enumerated().reversed()), id: \.offset) { _, strokes in
                    block(week).frame(height: max(2, Self.height * share(strokes) - 2))
                }
                if load.sessions[week].isEmpty { block(week).frame(height: Self.empty) }
            }
            Text(WeeklyLoad.title(week)).font(.caption.weight(.medium)).foregroundStyle(Palette.faint).lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken(week))
    }

    private func row(_ week: Int) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(WeeklyLoad.title(week)).font(.subheadline).foregroundStyle(Palette.faint)
            Text("\(load.counts[week]) cú").font(.headline.monospacedDigit())
            GeometryReader { proxy in
                HStack(spacing: 2) {
                    ForEach(Array(load.sessions[week].enumerated()), id: \.offset) { _, strokes in
                        block(week).frame(width: max(2, proxy.size.width * share(strokes) - 2))
                    }
                    if load.sessions[week].isEmpty { block(week).frame(width: Self.empty) }
                }
            }
            .frame(height: 20)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken(week))
    }

    private func block(_ week: Int) -> some View {
        RoundedRectangle(cornerRadius: Radius.bar, style: .continuous).fill(week == 0 ? Palette.accent : Palette.muted)
    }

    /// Of the fullest week.
    private func share(_ strokes: Int) -> CGFloat { CGFloat(strokes) / CGFloat(max(1, load.counts.max() ?? 1)) }
    private func spoken(_ week: Int) -> String { "\(WeeklyLoad.title(week)): \(load.counts[week]) cú trong \(load.sessions[week].count) buổi" }
}
