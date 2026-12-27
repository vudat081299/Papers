import Charts
import SwiftUI

@MainActor
struct ComparisonChart: View {
    let comparison: SessionComparison

    var body: some View {
        Chart {
            ForEach(comparison.earlier.suffix(12)) { entry in
                PointMark(x: .value("Buổi", entry.date), y: .value(comparison.metric.title, shown(entry.value)))
                    .foregroundStyle(.secondary)
            }
            if let current = comparison.current {
                PointMark(x: .value("Buổi", current.date), y: .value(comparison.metric.title, shown(current.value)))
                    .foregroundStyle(Color.accentColor)
                    .symbolSize(120)
                    .annotation(position: .top) { Text("Buổi này").font(.caption2) }
            }
        }
        .chartYScale(domain: .automatic(includesZero: false))
        // Room for the first and the last date.
        .chartXScale(range: .plotDimension(padding: 16))
        .chartXAxis { 
            AxisMarks(values: .automatic(desiredCount: 4)) { value in
                AxisValueLabel { if let date = value.as(Date.self) { Text(Format.shortDay(date)) } }
            }
        }
        .chartYAxis {
            AxisMarks { value in
                AxisGridLine()
                AxisValueLabel { if let number = value.as(Double.self) { Text(Format.number(number)) } }
            }
        }
        .frame(height: 120)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(comparison.metric.title) của \(comparison.earlier.count) buổi trước và buổi này. \(comparison.sentence)")
    }

    private func shown(_ value: Double) -> Double { comparison.metric == .inRate ? value * 100 : value }
}
