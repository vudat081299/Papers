import SwiftUI

@MainActor
struct WeeklyLoadCard: View {
    let load: WeeklyLoad

    var body: some View {
        if load.isEmpty {
            Card("Cú mỗi tuần") { Text("Bốn tuần qua chưa có cú nào.").font(.subheadline).foregroundStyle(Palette.faint) }
        } else {
            Card("Cú mỗi tuần") {
                WeekBars(load: load)
                if let note = load.note { Notice(.warning, text: note) }
                Text(WeeklyLoad.pain).font(.footnote).foregroundStyle(Palette.faint)
            } trailing: {
                MoreText(["Đếm mọi loại cú, chỉ trong những buổi có đeo Watch.",
                          "Mỗi cột là bảy ngày, đếm ngược từ hôm nay, không theo tuần của lịch."])
                    // The taller tap area must not push the title down.
                    .padding(.vertical, -Space.m)
            }
        }
    }
}

/// Four columns, the newest at the right; lying down when the text is very large.
@MainActor
private struct WeekBars: View {
    let load: WeeklyLoad
    private static let height: CGFloat = 112
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        if typeSize.isAccessibilitySize {
            VStack(alignment: .leading, spacing: Space.m) { ForEach(load.counts.indices, id: \.self) { row($0) } }
        } else {
            HStack(alignment: .bottom, spacing: Space.m) { ForEach(load.counts.indices.reversed(), id: \.self) { column($0) } }
        }
    }

    private func column(_ week: Int) -> some View {
        VStack(spacing: Space.xs) {
            Text("\(load.counts[week])").font(.headline.monospacedDigit())
            bar(week).frame(height: max(3, Self.height * share(week)))
            Text(WeeklyLoad.title(week)).font(.caption).foregroundStyle(week == 0 ? Palette.ink : Palette.faint).lineLimit(1).minimumScaleFactor(0.8)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken(week))
    }

    private func row(_ week: Int) -> some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(WeeklyLoad.title(week)).font(.subheadline).foregroundStyle(Palette.faint)
            Text("\(load.counts[week]) cú").font(.headline.monospacedDigit())
            GeometryReader { proxy in bar(week).frame(width: max(3, proxy.size.width * share(week))) }.frame(height: 20)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken(week))
    }

    private func bar(_ week: Int) -> some View {
        RoundedRectangle(cornerRadius: Radius.bar, style: .continuous).fill(week == 0 ? Palette.accent : Palette.faint.opacity(0.35))
    }

    private func share(_ week: Int) -> CGFloat { CGFloat(load.counts[week]) / CGFloat(max(1, load.counts.max() ?? 1)) }
    private func spoken(_ week: Int) -> String { "\(WeeklyLoad.title(week)): \(load.counts[week]) cú" }
}
