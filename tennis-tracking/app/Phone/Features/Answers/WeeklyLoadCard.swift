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
                WeekKey(load: load)
                if let note = load.note { Notice(.warning, text: note) }
                Text(WeeklyLoad.pain).font(.footnote).foregroundStyle(Palette.faint)
            } trailing: {
                MoreText(["Đếm mọi loại cú, chỉ trong những buổi có đeo Watch.",
                          "Mỗi cột là bảy ngày, đếm ngược từ hôm nay, không theo tuần của lịch."])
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
            bar(week).frame(height: Self.height * share(load.counts[week]))
                .frame(height: Self.height, alignment: .bottom)
                .overlay(alignment: .bottom) { Hairline() }
                .overlay(alignment: .bottom) { if week > 0, let usual = load.usual { usualLine.offset(y: -Self.height * share(usual)) } }
            Text("\(load.counts[week])").font(.headline.monospacedDigit())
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
            GeometryReader { proxy in bar(week).frame(width: proxy.size.width * share(load.counts[week])) }.frame(height: 20)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken(week))
    }

    private func bar(_ week: Int) -> some View {
        SwatchBox(load.isPartial(week) ? .partialWeek : Swatch(week == 0 ? Palette.jade : Palette.jadeSoft))
    }

    /// Wider than its column, so that the pieces of neighbours meet.
    private var usualLine: some View { DashedLine().padding(.horizontal, -Space.m / 2) }

    private func share<Number: BinaryInteger>(_ count: Number) -> CGFloat { share(Double(count)) }
    private func share(_ count: Double) -> CGFloat { CGFloat(count) / CGFloat(max(1, load.counts.max() ?? 1)) }
    private func spoken(_ week: Int) -> String { "\(WeeklyLoad.title(week)): \(load.counts[week]) cú" }
}

/// Only what the picture really shows.
@MainActor
private struct WeekKey: View {
    let load: WeeklyLoad
    @Environment(\.dynamicTypeSize) private var typeSize

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            if let usual = load.usual, !typeSize.isAccessibilitySize {
                KeyItem("Trung bình các tuần trước: \(Format.number(usual)) cú") { DashedLine() }
            }
            if load.hasPartial { KeyItem("Tuần đầu chưa đủ 7 ngày, không tính vào trung bình") { SwatchBox(.partialWeek).frame(height: 12) } }
        }
        .font(.footnote)
    }
}

private extension Swatch {
    static let partialWeek = Swatch(Palette.jadeMid, .empty)
}
