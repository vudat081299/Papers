import Charts
import SwiftUI

/// Wrist rotation speed around a stroke. The cursor follows the video, and dragging moves the video.
@MainActor
struct SpeedCurve: View {
    let points: [CurvePoint]
    /// Seconds from the stroke that the video is showing; `nil` without video.
    var cursor: Double?
    /// Other strokes in the same clip, seconds from this one.
    var others: [Double] = []
    var onScrub: ((Double) -> Void)?

    private var peak: Double { points.map(\.dps).max() ?? 0 }

    var body: some View {
        if points.isEmpty {
            ContentUnavailableView("Không có dữ liệu cổ tay ở đoạn này", systemImage: "waveform.slash")
                .frame(height: 140)
        } else {
            chart
        }
    }

    private var chart: some View {
        Chart {
            ForEach(points) { point in
                LineMark(x: .value("Giây", point.time), y: .value("Tốc độ xoay", point.dps))
                    .foregroundStyle(Color.accentColor)
                    .lineStyle(StrokeStyle(lineWidth: 2))
            }
            RuleMark(x: .value("Cú này", 0.0))
                .foregroundStyle(.secondary)
                .lineStyle(StrokeStyle(lineWidth: 1, dash: [4, 3]))
            ForEach(others, id: \.self) { time in
                RuleMark(x: .value("Cú khác", time)).foregroundStyle(.quaternary)
            }
            if let cursor, abs(cursor) <= ClipPlanner.before {
                RuleMark(x: .value("Đang xem", cursor)).foregroundStyle(.red).lineStyle(StrokeStyle(lineWidth: 2))
            }
        }
        .chartXScale(domain: -ClipPlanner.before ... ClipPlanner.after)
        .chartYScale(domain: 0 ... max(peak * 1.1, 100))
        .chartXAxis {
            AxisMarks(values: [-2.0, -1.0, 0.0, 1.0, 2.0]) { value in
                AxisGridLine()
                AxisValueLabel { if let second = value.as(Double.self) { Text(second == 0 ? "cú" : "\(Int(second)) s") } }
            }
        }
        .chartYAxis {
            AxisMarks(position: .leading, values: .automatic(desiredCount: 3)) { value in
                AxisGridLine()
                AxisValueLabel { if let number = value.as(Double.self) { Text(Format.number(number)) } }
            }
        }
        .chartOverlay { proxy in
            GeometryReader { geometry in
                Rectangle().fill(.clear).contentShape(Rectangle())
                    .gesture(DragGesture(minimumDistance: 4).onChanged { value in
                        guard let onScrub, let frame = proxy.plotFrame else { return }
                        let x = value.location.x - geometry[frame].origin.x
                        guard let time: Double = proxy.value(atX: x) else { return }
                        onScrub(min(ClipPlanner.after, max(-ClipPlanner.before, time)))
                    })
            }
        }
        .frame(height: 140)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Đường tốc độ xoay cổ tay")
        .accessibilityValue("Đỉnh \(Format.swing(peak))")
        .accessibilityAdjustableAction { direction in
            guard let onScrub else { return }
            let step = direction == .increment ? 0.1 : -0.1
            onScrub(min(ClipPlanner.after, max(-ClipPlanner.before, (cursor ?? 0) + step)))
        }
    }
}
