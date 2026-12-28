import SwiftUI
import TennisCore

@MainActor
struct StrokeRow: View {
    let item: StrokeItem

    var body: some View {
        HStack(spacing: 12) {
            KindBadge(kind: item.kind)
            VStack(alignment: .leading, spacing: 2) {
                Text(item.kind.title).font(.body.weight(.medium))
                Text(facts)
                    .font(.footnote).foregroundStyle(.secondary)
                if item.depth != nil { Text(item.zone.title).font(.footnote).foregroundStyle(.secondary) }
            }
            Spacer(minLength: 8)
            if item.isMarked { Image(systemName: "flag.fill").font(.footnote).foregroundStyle(.orange) }
            if item.isCorrected { Image(systemName: "pencil").font(.footnote).foregroundStyle(.secondary) }
            if let outcome = item.outcome {
                Label(outcome.title, systemImage: outcome.symbol)
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Theme.color(outcome))
                    .labelStyle(.titleOnly)
                    .padding(.horizontal, 8).padding(.vertical, 4)
                    .background(Theme.color(outcome).opacity(0.14), in: Capsule())
            }
        }
        .frame(minHeight: Theme.minTouch)
        .contentShape(Rectangle())
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(spoken)
    }

    private var facts: String {
        var parts = [Format.clock(item.minute * 60)]
        if let peak = item.peakDPS { parts.append(Format.swing(peak)) }
        return parts.joined(separator: " · ")
    }

    private var spoken: String {
        var parts = [item.kind.title, "phút \(Int(item.minute))"]
        if let peak = item.peakDPS { parts.append("tốc độ xoay \(Format.number(peak)) độ mỗi giây") }
        if item.depth != nil { parts.append(item.zone.title) }
        parts.append(item.outcome.map { "kết quả " + $0.title } ?? "chưa ghi kết quả")
        if item.isCorrected { parts.append("bạn đã sửa") }
        if item.isMarked { parts.append("đã đánh dấu") }
        return parts.joined(separator: ", ")
    }
}
