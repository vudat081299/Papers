import Accessibility
import Charts
import SwiftUI

/// The sessions of one drill in time order, this one standing out against the range that is usual for the player.
/// No line joins the sessions: from one to the next the number mostly moves by chance.
@MainActor
struct ComparisonChart: View {
    let comparison: SessionComparison
    @ScaledMetric private var height: CGFloat = 132
    /// The number and the name of this session stand above the plot.
    @ScaledMetric private var headroom: CGFloat = 16

    private var earlier: [SessionComparison.Entry] { Array(comparison.earlier.suffix(12)) }
    private var all: [SessionComparison.Entry] { earlier + (comparison.current.map { [$0] } ?? []) }

    private var scale: ChartScale {
        let values = all.map(\.value) + (comparison.usual.map { [$0.lowerBound, $0.upperBound] } ?? comparison.middle.map { [$0] } ?? [])
        return comparison.metric == .inRate ? ChartScale(values.map(shown), limits: 0...100) : ChartScale(values)
    }

    var body: some View {
        let scale = scale
        Chart {
            usual
            history
            thisSession
        }
        .chartYScale(domain: scale.domain)
        // Room for the number of this session at the right edge.
        .chartXScale(range: .plotDimension(padding: 28))
        .chartXAxis {
            AxisMarks(values: .automatic(desiredCount: 3)) { value in
                AxisValueLabel { if let date = value.as(Date.self) { Text(Format.shortDay(date)).font(.caption) } }
            }
        }
        .chartYAxis {
            AxisMarks(values: scale.marks) { value in
                AxisGridLine().foregroundStyle(Palette.hairline)
                AxisValueLabel { if let number = value.as(Double.self) { Text(tick(number)).font(.caption) } }
            }
        }
        .frame(height: height)
        .padding(.top, headroom)
        .overlay(alignment: .topLeading) { key }
        // The axes run out of room beyond this; the sentence above and VoiceOver say the same.
        .dynamicTypeSize(...DynamicTypeSize.xxxLarge)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(comparison.metric.title), \(comparison.earlier.count) buổi trước và buổi này. \(comparison.sentence)")
        .accessibilityChartDescriptor(ComparisonSound(title: comparison.metric.title, summary: comparison.sentence, entries: all, text: comparison.metric.text))
    }

    @ChartContentBuilder private var usual: some ChartContent {
        if let usual = comparison.usual {
            RectangleMark(yStart: .value("Thấp", shown(usual.lowerBound)), yEnd: .value("Cao", shown(usual.upperBound)))
                .foregroundStyle(Palette.jadePale)
        } else if let middle = comparison.middle {
            RuleMark(y: .value("Mức giữa", shown(middle)))
                .foregroundStyle(Palette.faint.opacity(0.6))
                .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 3]))
        }
    }

    @ChartContentBuilder private var history: some ChartContent {
        ForEach(earlier) { entry in
            PointMark(x: .value("Buổi", entry.date), y: .value("Số", shown(entry.value)))
                .foregroundStyle(Palette.jadeMid)
                .symbolSize(32)
        }
    }

    @ChartContentBuilder private var thisSession: some ChartContent {
        if let current = comparison.current {
            PointMark(x: .value("Buổi", current.date), y: .value("Số", shown(current.value)))
                .foregroundStyle(Palette.accent)
                .symbolSize(120)
                .annotation(position: .top) {
                    Text(comparison.metric.text(current.value))
                        .font(.caption.bold().monospacedDigit())
                        .foregroundStyle(Palette.accent)
                        .padding(.horizontal, 3)
                        .background(Palette.surface.opacity(0.85), in: RoundedRectangle(cornerRadius: Space.xs))
                }
        } else {
            // The day without a number: a mark at some height would look like one.
            RuleMark(x: .value("Buổi", comparison.date))
                .foregroundStyle(Palette.accent)
                .lineStyle(StrokeStyle(lineWidth: 1.5, dash: [3, 3]))
                .annotation(position: .top) { Text("Buổi này").font(.caption).foregroundStyle(Palette.accent) }
        }
    }

    /// Above the plot: inside it, a session would lie under the words.
    @ViewBuilder private var key: some View {
        if comparison.usual != nil {
            KeyItem("Khoảng thường gặp") { SwatchBox(Swatch(Palette.jadePale)).frame(height: 10) }.font(.caption)
        } else if comparison.middle != nil {
            KeyItem("Mức giữa các buổi trước") { DashedLine() }.font(.caption)
        }
    }

    private func shown(_ value: Double) -> Double { comparison.metric == .inRate ? value * 100 : value }
    private func tick(_ value: Double) -> String { comparison.metric == .inRate ? Format.number(value) + "%" : Format.number(value) }
}

/// Lets VoiceOver play the chart as sound.
private struct ComparisonSound: AXChartDescriptorRepresentable {
    let title: String
    let summary: String
    let entries: [SessionComparison.Entry]
    let text: (Double) -> String

    func makeChartDescriptor() -> AXChartDescriptor {
        let values = entries.map(\.value)
        let (low, high) = (values.min() ?? 0, values.max() ?? 1)
        let days = AXCategoricalDataAxisDescriptor(title: "Buổi", categoryOrder: entries.map { Format.dayAndTime($0.date) })
        let numbers = AXNumericDataAxisDescriptor(title: title, range: low...max(high, low + 0.01), gridlinePositions: [], valueDescriptionProvider: text)
        let points = entries.map { AXDataPoint(x: Format.dayAndTime($0.date), y: $0.value) }
        let series = AXDataSeriesDescriptor(name: title, isContinuous: true, dataPoints: points)
        return AXChartDescriptor(title: title, summary: summary, xAxis: days, yAxis: numbers, additionalAxes: [], series: [series])
    }
}
