import Accessibility
import SwiftUI
import TennisCore

/// One number of this session on the band of what is usual for the player.
@MainActor
struct ComparisonPart: View {
    let comparison: SessionComparison
    var isFirst = false

    private static let mostShown = 12

    var body: some View {
        PagePart(comparison.metric.title, remark: comparison.headline, isFirst: isFirst) {
            // Without a number of its own, the last dot would be another session.
            if let current = comparison.current, !comparison.earlier.isEmpty { chart(comparison.earlier.suffix(Self.mostShown) + [current]) }
            if comparison.usual != nil, comparison.current != nil {
                Text("Vệt nhạt là khoảng hay gặp của bạn.").font(.footnote.weight(.medium)).foregroundStyle(Palette.faint)
            }
        } trailing: {
            if let current = comparison.current { Text(comparison.metric.text(current.value)).font(.title2.bold().monospacedDigit()) }
        }
    }

    private func chart(_ entries: [SessionComparison.Entry]) -> some View {
        BandChart(values: entries.map(\.value), band: comparison.usual, label: end)
            .accessibilityElement(children: .ignore)
            .accessibilityLabel(comparison.sentence)
            .accessibilityChartDescriptor(ComparisonSound(comparison: comparison, entries: entries))
    }

    /// An end of the band; the unit of a speed already stands beside the title.
    private func end(_ value: Double) -> String { comparison.metric == .inRate ? Format.percent(value) : Format.number(value) }
}

/// Lets VoiceOver play the chart as sound.
private struct ComparisonSound: AXChartDescriptorRepresentable {
    let comparison: SessionComparison
    let entries: [SessionComparison.Entry]

    func makeChartDescriptor() -> AXChartDescriptor {
        let metric = comparison.metric
        let values = entries.map(\.value)
        let (low, high) = (values.min() ?? 0, values.max() ?? 1)
        let days = AXCategoricalDataAxisDescriptor(title: "Buổi", categoryOrder: entries.map { Format.dayAndTime($0.date) })
        let numbers = AXNumericDataAxisDescriptor(title: metric.title, range: low...max(high, low + 0.01), gridlinePositions: []) { metric.text($0) }
        let points = entries.map { AXDataPoint(x: Format.dayAndTime($0.date), y: $0.value) }
        let series = AXDataSeriesDescriptor(name: metric.title, isContinuous: true, dataPoints: points)
        return AXChartDescriptor(title: metric.title, summary: comparison.sentence, xAxis: days, yAxis: numbers, additionalAxes: [], series: [series])
    }
}
