import Foundation
import TennisCore

struct CurvePoint: Equatable, Sendable {
    var time: Double
    /// Rotation of the wrist, degrees per second.
    var dps: Double
}

/// Wrist speed on the time axis of the clip above it, so that one needle is right for both.
/// Times are movie seconds; without video they are seconds from the stroke.
struct ClipCurve: Equatable, Sendable {
    struct Stroke: Identifiable, Equatable, Sendable {
        var id: String
        var time: Double
        var kind: StrokeKind
    }

    /// First and last moment of the clip.
    var span: ClosedRange<Double>
    var points: [CurvePoint] = []
    var strokes: [Stroke] = []
    /// The stroke that the screen is about.
    var subject: String?
    /// Its swing speed; `nil` when the Watch was not on the racket hand.
    var peak: Double?
    /// The fastest swing of the session, so that a slow one looks slow.
    var ceiling = 0.0
    /// Earlier swings and what is usual, drawn behind the stroke that the screen is about.
    var company: SwingCompany?

    var length: Double { max(0.001, span.upperBound - span.lowerBound) }

    /// 0 at the left end, 1 at the right one.
    func share(of time: Double) -> Double { min(1, max(0, (time - span.lowerBound) / length)) }
    func time(at share: Double) -> Double { span.lowerBound + min(1, max(0, share)) * length }

    /// 0 at rest, 1 for the fastest swing of the session. A clip without a swing stays low instead of filling the picture with noise.
    func height(of dps: Double) -> Double { min(1, max(0, dps / max(Self.quiet, ceiling, fastest, company?.peaks?.upperBound ?? 0))) }

    /// How high the curve is around one stroke. The stroke itself is stored a few samples beside the highest one.
    func height(of stroke: Stroke) -> Double {
        height(of: points.filter { abs($0.time - stroke.time) <= TennisConfig.swingHalfWindow }.map(\.dps).max() ?? 0)
    }

    /// The speed at one moment, between the two samples around it. `nil` where nothing was recorded.
    func speed(at time: Double) -> Double? {
        let next = points.partitioningIndex { $0.time >= time }
        let near = points[max(0, next - 1)..<min(points.count, next + 1)].filter { abs($0.time - time) <= TennisConfig.webCurveReachS }
        guard near.count == 2, near[near.startIndex + 1].time > near[near.startIndex].time else { return near.first?.dps }
        let (a, b) = (near[near.startIndex], near[near.startIndex + 1])
        return a.dps + (time - a.time) / (b.time - a.time) * (b.dps - a.dps)
    }

    static let quiet = 400.0
    private var fastest: Double { points.map(\.dps).max() ?? 0 }

    /// The part of a whole video around one moment.
    static func page(at time: Double, of duration: Double, length: Double = 8) -> ClosedRange<Double> {
        let first = max(0, (min(time, duration - 0.001) / length).rounded(.down) * length)
        return first...max(first + 1, min(duration, first + length))
    }

    /// What the two ends of the time axis are called.
    var ends: (first: String, last: String) {
        guard let own = strokes.first(where: { $0.id == subject }) else { return (Format.clock(span.lowerBound), Format.clock(span.upperBound)) }
        return ("\(Format.number(own.time - span.lowerBound, digits: 1)) giây trước cú", "\(Format.number(span.upperBound - own.time, digits: 1)) giây sau cú")
    }

    /// Where the needle stands, for VoiceOver.
    func spoken(at time: Double) -> String {
        guard let own = strokes.first(where: { $0.id == subject }) else { return Format.clock(time) }
        let away = time - own.time
        guard abs(away) >= 0.05 else { return "đúng lúc đánh" }
        return "\(away < 0 ? "trước" : "sau") cú \(Format.number(abs(away), digits: 1)) giây"
    }
}

/// The other swings on the axis of the clip, each with its own jolt at the jolt of the stroke on screen.
extension ClipCurve {
    /// When the jolt of the stroke on screen is; `nil` until it is known, and without one.
    var jolt: Double? {
        guard let snap = company?.snapS, let own = strokes.first(where: { $0.id == subject }) else { return nil }
        return own.time + snap
    }

    /// One line for each earlier swing, more when a part of it is missing.
    var earlierLines: [[CurvePoint]] { (company?.earlier ?? []).flatMap { lines($0.curve.map { $0.map(Double.init) }) } }
    /// The upper and the lower edge of what is usual.
    var usualEdges: (high: [[CurvePoint]], low: [[CurvePoint]]) { (lines(company?.high ?? []), lines(company?.low ?? [])) }

    /// Values of a `CurveFile`. Without the part outside the clip, and broken where there is no value.
    private func lines(_ values: [Double?]) -> [[CurvePoint]] {
        guard let jolt else { return [] }
        var lines: [[CurvePoint]] = [[]]
        for (index, value) in values.enumerated() {
            let time = jolt + TennisConfig.webCurveFromS + Double(index) * TennisConfig.webCurveStepS
            if let value, span.contains(time) { lines[lines.count - 1].append(CurvePoint(time: time, dps: value)) } else if lines.last?.isEmpty == false { lines.append([]) }
        }
        return lines.filter { $0.count > 1 }
    }

    /// For VoiceOver, after the peak of the stroke itself.
    var spokenCompany: String {
        guard let company, let peaks = company.peaks else { return "" }
        let count = company.earlier.count
        let range = count == 1 ? Format.number(peaks.upperBound) : "từ \(Format.number(peaks.lowerBound)) đến \(Format.number(peaks.upperBound))"
        return ". \(count) cú cùng kiểu trước đó: đỉnh \(range) độ mỗi giây"
    }
}
