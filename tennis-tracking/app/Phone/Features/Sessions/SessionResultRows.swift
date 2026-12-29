import SwiftUI
import TennisCore

/// One line for each kind of stroke on the dark top: today large, the earlier sessions of the drill pale.
@MainActor
struct SessionResultRows: View {
    let result: SessionResult
    @Environment(\.dynamicTypeSize) private var typeSize
    @ScaledMetric(relativeTo: .headline) private var nameWidth: CGFloat = 104

    var body: some View {
        VStack(alignment: .leading, spacing: Space.l) {
            ForEach(result.rows) { row in
                Group {
                    if typeSize.isAccessibilitySize {
                        VStack(alignment: .leading, spacing: Space.xs) { name(row); value(row); strip(row) }
                    } else {
                        HStack(spacing: Space.m) {
                            name(row).frame(width: nameWidth, alignment: .leading)
                            strip(row)
                            value(row).frame(minWidth: 64, alignment: .trailing)
                        }
                    }
                }
                .accessibilityElement(children: .ignore)
                .accessibilityLabel("\(row.kind.title), \(result.remark(row)): \(result.text(row))")
            }
            Text(result.legend).font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, Space.page)
    }

    private func name(_ row: SessionResult.Row) -> some View {
        VStack(alignment: .leading, spacing: 1) {
            Text(row.kind.shortTitle).font(.headline)
            Text(result.remark(row)).font(.footnote.weight(.medium)).foregroundStyle(Palette.onNightFaint)
        }
        .fixedSize(horizontal: false, vertical: true)
    }

    private func strip(_ row: SessionResult.Row) -> some View { DotStrip(value: row.value, earlier: row.earlier, range: result.range(row)).frame(height: 28) }

    private func value(_ row: SessionResult.Row) -> some View { Text(result.text(row)).font(.title2.bold().monospacedDigit()).lineLimit(1).fixedSize() }
}
