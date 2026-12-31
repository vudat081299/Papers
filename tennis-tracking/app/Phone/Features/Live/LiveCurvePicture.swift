import SwiftUI
import TennisCore

/// The last seconds of wrist speed, running out to the left, with the strokes on their peaks.
@MainActor
struct LiveCurvePicture: View {
    let samples: [MotionSample]
    let hits: [LiveHit]
    /// Session time at the right edge; `nil` before the first sample: then a dashed swing keeps the place.
    let right: Double?
    /// The highest speed so far.
    let top: Double

    /// Room above the highest peak for its mark.
    private static let head: CGFloat = 26

    var body: some View {
        Canvas { context, size in
            context.fill(Path(CGRect(x: 0, y: size.height - 1, width: size.width, height: 1)), with: .color(.white.opacity(0.25)))
            guard let right else {
                context.stroke(Self.outline(in: size), with: .color(.white.opacity(0.35)), style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [1, 7]))
                return
            }
            let scale = LiveScale(right: right, top: top)
            func place(_ t: Double, _ dps: Double) -> CGPoint {
                CGPoint(x: size.width * CGFloat(scale.across(t)), y: size.height - (size.height - Self.head) * CGFloat(scale.up(dps)))
            }
            for run in scale.runs(samples) {
                let line = run.map { place($0.t, $0.gyroDPS) }
                guard let first = line.first, let last = line.last else { continue }
                var area = Path()
                area.addLines(line)
                area.addLine(to: CGPoint(x: last.x, y: size.height))
                area.addLine(to: CGPoint(x: first.x, y: size.height))
                area.closeSubpath()
                context.fill(area, with: .color(Palette.nightJade.opacity(0.22)))
                var curve = Path()
                curve.addLines(line)
                context.stroke(curve, with: .color(Palette.nightJade), style: StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round))
            }
            for hit in hits.filter({ scale.contains($0.t) }).suffix(8) {
                // Without a speed there is only a moment: all the marks in one row on top.
                let peak = place(hit.t, hit.peakDPS ?? .infinity)
                let box = CGRect(x: peak.x - 8, y: max(0, peak.y - 24), width: 16, height: 16)
                context.fill(KindShape(kind: hit.shape).path(in: box), with: .color(hit.hasKind ? hit.shape.color : Palette.onNightFaint))
            }
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Đường tốc độ xoay cổ tay")
    }

    /// The shape of a swing, not of anybody's: no number belongs to it.
    private static func outline(in size: CGSize) -> Path {
        Path { path in
            path.addLines((0...80).map { step in
                let along = Double(step) / 80
                let up: Double = 0.62 * exp(-pow((along - 0.66) / 0.05, 2)) + 0.12 * exp(-pow((along - 0.5) / 0.06, 2)) + 0.04
                return CGPoint(x: size.width * CGFloat(along), y: size.height * CGFloat(1 - up))
            })
        }
    }
}
