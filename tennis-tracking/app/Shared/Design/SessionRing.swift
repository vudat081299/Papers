import SwiftUI
import TennisCore

/// The picture of a session on both devices: an hour once around, a tick for each minute, longer the more was hit in it. The red end of a tick
/// is the share of recorded misses, set apart by a gap so that it reads without colour. The ground is always dark.
@MainActor
struct SessionRing: View {
    /// Beside a title.
    static let small: CGFloat = 44

    let series: MinuteSeries
    /// Of the ticks, while the session is still worked on.
    var progress: Double?
    /// One colour for everything, for a state that must be seen from the corner of the eye.
    var tint: Color?
    /// Lights up the running minute.
    var isLive = false
    /// Longest tick, as a share of the width.
    var reach: CGFloat = 0.15
    /// Behind something that matters more: how much of the ring is left to see.
    var strength = 1.0
    /// The last ball stands out, right after it was set.
    var showsNewMark = false

    var body: some View {
        Canvas { canvas, size in
            var context = canvas
            context.opacity = strength
            let ring = RingShape(size: size, reach: reach)
            let most = Double(max(1, series.busiest))
            for index in 0..<MinuteSeries.capacity {
                guard index < series.ticks.count else {
                    // The rest of the hour. In a small ring every other dot is left out, or they would run into one line.
                    if !ring.isSmall {
                        context.fill(ring.dot(index), with: .color(.white.opacity(index.isMultiple(of: 5) ? 0.5 : 0.28)))
                    } else if index.isMultiple(of: 2) {
                        context.fill(ring.dot(index), with: .color(.white.opacity(0.5)))
                    }
                    continue
                }
                let tick = series.ticks[index]
                let length = CGFloat(Double(tick.strokes) / most)
                let missed = tint == nil ? CGFloat(Double(min(tick.missed, tick.strokes)) / most) : 0
                var ink = tint ?? Palette.nightJade
                if isLive, index == series.ticks.count - 1 { ink = .white }
                if let progress, Double(index) >= progress * Double(series.ticks.count) { ink = ink.opacity(0.28) }
                if missed > 0 {
                    context.stroke(ring.tick(index, from: 0, to: length - missed, gap: true), with: .color(ink), style: ring.style)
                    context.stroke(ring.tick(index, from: length - missed, to: length), with: .color(Palette.nightCoral), style: ring.style)
                } else {
                    context.stroke(ring.tick(index, from: 0, to: length), with: .color(ink), style: ring.style)
                }
            }
            for mark in series.marks { context.drawBall(at: ring.foot(mark), radius: max(2.5, size.width * 0.021)) }
            if showsNewMark, let mark = series.marks.last { canvas.drawBall(at: ring.foot(mark), radius: size.width * 0.038) }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

/// How far a count is on its way around the ring.
@MainActor
struct GoalRing: View {
    let share: Double
    var reach: CGFloat = 0.09

    var body: some View {
        Canvas { context, size in
            let ring = RingShape(size: size, reach: reach)
            for index in 0..<MinuteSeries.capacity {
                if Double(index) < share * Double(MinuteSeries.capacity) {
                    context.stroke(ring.tick(index, from: 0, to: 1), with: .color(Palette.nightJade), style: ring.style)
                } else {
                    context.fill(ring.dot(index), with: .color(.white.opacity(0.4)))
                }
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

/// A ring cut into parts: the ten strokes of a block, the blocks of a trial.
@MainActor
struct SegmentRing: View {
    struct Segment: Equatable {
        var color: Color
        var isCurrent = false
    }
    let segments: [Segment]
    /// Of the width.
    var thickness: CGFloat = 0.045

    var body: some View {
        Canvas { context, size in
            let side = min(size.width, size.height)
            let centre = CGPoint(x: size.width / 2, y: size.height / 2)
            let wide = side * thickness * 1.8
            let radius = (side - wide) / 2
            let step = 360 / Double(max(1, segments.count))
            for (index, segment) in segments.enumerated() {
                let width = segment.isCurrent ? wide : side * thickness
                // The round ends reach half a width further on both sides.
                let gap = min(step * 0.42, Double((width * 0.5 + side * 0.014) / radius) * 180 / .pi)
                var path = Path()
                path.addArc(center: centre, radius: radius, startAngle: .degrees(Double(index) * step + gap - 90),
                            endAngle: .degrees(Double(index + 1) * step - gap - 90), clockwise: false)
                context.stroke(path, with: .color(segment.color), style: StrokeStyle(lineWidth: width, lineCap: .round))
            }
        }
        .aspectRatio(1, contentMode: .fit)
        .accessibilityHidden(true)
    }
}

/// Where the ticks of a ring stand. They grow outwards from one circle.
private struct RingShape {
    let centre: CGPoint
    let base: CGFloat
    let reach: CGFloat
    let width: CGFloat
    /// Beside a title instead of in the middle of a page.
    let isSmall: Bool

    init(size: CGSize, reach share: CGFloat) {
        let side = min(size.width, size.height)
        centre = CGPoint(x: size.width / 2, y: size.height / 2)
        isSmall = side < 100
        // Thinner than this nothing is seen, thicker the minutes of the ring beside a title touch.
        width = max(1.2, side * 0.0185)
        reach = side * share
        base = side / 2 - width / 2 - reach
    }

    var style: StrokeStyle { StrokeStyle(lineWidth: width, lineCap: .round) }

    private func point(_ index: Int, _ radius: CGFloat) -> CGPoint {
        let angle: Double = (Double(index) + 0.5) / Double(MinuteSeries.capacity) * 2 * Double.pi
        return CGPoint(x: centre.x + radius * CGFloat(sin(angle)), y: centre.y - radius * CGFloat(cos(angle)))
    }

    /// `from` and `to` are shares of the longest tick. `gap` leaves room for the round end of the next part.
    func tick(_ index: Int, from: CGFloat, to: CGFloat, gap: Bool = false) -> Path {
        let start = base + reach * from
        let end = max(start + 0.4, base + reach * to - (gap ? width * 1.3 : 0))
        return Path { path in
            path.move(to: point(index, start))
            path.addLine(to: point(index, end))
        }
    }

    func dot(_ index: Int) -> Path {
        let place = point(index, base + width / 2)
        let radius = max(0.7, width * 0.28)
        return Path(ellipseIn: CGRect(x: place.x - radius, y: place.y - radius, width: radius * 2, height: radius * 2))
    }

    /// Where a tick begins. A ball there keeps clear of the words inside the ring.
    func foot(_ index: Int) -> CGPoint { point(index, base + width * 0.3) }
}

extension GraphicsContext {
    /// A tennis ball with its two seams.
    func drawBall(at centre: CGPoint, radius: CGFloat) {
        let box = CGRect(x: centre.x - radius, y: centre.y - radius, width: radius * 2, height: radius * 2)
        fill(Path(ellipseIn: box), with: .radialGradient(Gradient(colors: [Color(hex: 0xF4FF9A), Palette.ball, Color(hex: 0x8FA31C)]),
                                                         center: CGPoint(x: centre.x - radius * 0.3, y: centre.y - radius * 0.45), startRadius: 0, endRadius: radius * 1.7))
        var seams = self
        seams.clip(to: Path(ellipseIn: box))
        for side in [-1.0, 1.0] {
            let bend = radius * 0.92
            let middle = CGPoint(x: centre.x + CGFloat(side) * radius * 1.18, y: centre.y + CGFloat(side) * radius * 0.28)
            seams.stroke(Path(ellipseIn: CGRect(x: middle.x - bend, y: middle.y - bend, width: bend * 2, height: bend * 2)),
                         with: .color(.white.opacity(0.9)), lineWidth: max(0.8, radius * 0.1))
        }
    }
}
