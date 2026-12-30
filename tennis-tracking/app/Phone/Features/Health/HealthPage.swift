import SwiftUI

/// How much the player did: time first, then the heart, the energy, the two distances. It says what was measured, never whether that is good.
@MainActor
struct HealthPage: View {
    let report: HealthReport
    @Binding var span: HealthSpan
    let onSettings: () -> Void

    var body: some View {
        HeroPage {
            VStack(alignment: .leading, spacing: Space.xs) {
                HeroTitle(report.title, report.played.value)
                Text(["Thời gian chơi.", report.played.note].compactMap { $0 }.joined(separator: " "))
                    .font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint).fixedSize(horizontal: false, vertical: true)
            }
            .padding(.horizontal, Space.page)
            .padding(.top, Space.s)
        } content: {
            Choice("Khoảng thời gian", HealthSpan.allCases.map { ($0, $0.title) }, selection: $span).padding(.bottom, Space.l)
            heart
            PagePart("Năng lượng, ước tính") { HealthFigure(line: report.energy) }
            PagePart("Quãng đường", remark: "Hai cách đo khác nhau, không cộng lại.") {
                LargeTextStack(alignment: .top, spacing: Space.l) {
                    HealthFigure(title: "Theo Watch", line: report.watchDistance)
                    HealthFigure(title: "Theo video", line: report.filmDistance)
                }
            }
            PagePart { MoreText(HealthReport.method) }
        }
        .tint(Palette.accent)
    }

    private var heart: some View {
        PagePart("Nhịp tim", remark: "Nhịp mỗi phút.", isFirst: true) {
            LargeTextStack(alignment: .top, spacing: Space.l) {
                HealthFigure(title: "Trung bình", line: .init(value: report.meanHeart))
                HealthFigure(title: "Cao nhất", line: .init(value: report.highestHeart))
            }
            if let note = report.heartNote { Text(note).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint) }
            if !report.zones.isEmpty { HeartZones(zones: report.zones) }
            if report.needsHeartMax {
                Text("Muốn xem thời gian ở từng vùng, app cần nhịp tim tối đa hoặc năm sinh của bạn.").font(.subheadline)
                Button("Điền trong Cài đặt", action: onSettings).buttonStyle(.secondary)
            }
        }
    }
}

/// One large number with what it is and what to know about it.
@MainActor
private struct HealthFigure: View {
    var title: String?
    let line: HealthReport.Line

    var body: some View {
        VStack(alignment: .leading, spacing: 2) {
            if let title { Text(title).font(.subheadline.weight(.medium)).foregroundStyle(Palette.faint) }
            Text(line.value).font(.title.bold().monospacedDigit())
            if let note = line.note { Text(note).font(.footnote.weight(.medium)).foregroundStyle(Palette.faint) }
        }
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
    }
}

/// The time in every zone as one bar, and each in words. One colour from light to strong: a higher zone is not a better or a worse one.
@MainActor
private struct HeartZones: View {
    let zones: [HealthReport.Zone]

    var body: some View {
        VStack(alignment: .leading, spacing: Space.s) {
            SplitBar(parts: zones.map { .init(id: "\($0.id)", count: Int($0.seconds.rounded()), swatch: swatch($0)) }, height: 26)
            ForEach(zones) { zone in
                HStack(spacing: Space.s) {
                    SwatchBox(swatch(zone)).frame(width: 14, height: 14).accessibilityHidden(true)
                    SideBySide {
                        Text(zone.title + (zone.from.map { ", từ \($0)" } ?? ""))
                    } trailing: {
                        Text(Format.exactDuration(zone.seconds)).monospacedDigit().foregroundStyle(Palette.faint)
                    }
                }
                .font(.subheadline)
                .accessibilityElement(children: .combine)
            }
        }
    }

    private func swatch(_ zone: HealthReport.Zone) -> Swatch {
        zone.id == 0 ? Swatch(Palette.muted, .empty) : Swatch(Palette.density(Double(zone.id - 1) / 4))
    }
}
