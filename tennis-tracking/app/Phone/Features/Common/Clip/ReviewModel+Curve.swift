import Foundation
import TennisCore

/// Wrist speed for a stretch of the video, or of the Watch clock when there is no video.
extension ReviewModel {
    var frameSeconds: Double { bundle?.frameSeconds ?? SessionBundle.usualFrameSeconds }

    /// Under the clip of one stroke, from its first frame to its last.
    func curve(of item: StrokeItem) async -> ClipCurve {
        if isReadOnly { return await curveOfWeb(item) }
        if let span = clip(of: item), let curve = await curve(over: span, about: item) { return curve }
        return await curveOnWatch(of: item)
    }

    /// `nil` when there is no other swing to show with it.
    func company(of item: StrokeItem) async -> SwingCompany? {
        guard let bundle else { return nil }
        return await swings.company(of: item, in: bundle)
    }

    /// By the Watch alone, in seconds from the stroke.
    func curveOnWatch(of item: StrokeItem) async -> ClipCurve {
        await read(-ClipPlanner.before...ClipPlanner.after, about: item, toWatch: { item.tWatch + $0 }, toAxis: { $0 - item.tWatch })
    }

    /// The second before the stroke and the one after it are all the web has.
    private func curveOfWeb(_ item: StrokeItem) async -> ClipCurve {
        let file = if let bundle { await app.library.curves(bundle) } else { CurveFile?.none }
        let points = (file?.byStroke[item.id]?.curve ?? []).enumerated().compactMap { index, dps in
            dps.map { CurvePoint(time: TennisConfig.webCurveFromS + Double(index) * TennisConfig.webCurveStepS, dps: Double($0)) }
        }
        return picture(points, over: TennisConfig.webCurveFromS...(-TennisConfig.webCurveFromS), about: item) { $0 - item.tWatch }
    }

    /// `span` in movie seconds. `nil` while the clocks of the two devices are not matched.
    func curve(over span: ClosedRange<Double>, about item: StrokeItem? = nil) async -> ClipCurve? {
        guard let sync = bundle?.sync, sync.status != .failed else { return nil }
        let start = videoStart
        return await read(span, about: item, toWatch: { sync.toWatch(start + $0) }, toAxis: { sync.toVideo($0) - start })
    }

    private func read(_ span: ClosedRange<Double>, about item: StrokeItem?, toWatch: (Double) -> Double, toAxis: (Double) -> Double) async -> ClipCurve {
        let samples = (try? await app.repository.motion(sessionID, from: toWatch(span.lowerBound), to: toWatch(span.upperBound))) ?? []
        return picture(samples.map { CurvePoint(time: toAxis($0.t), dps: $0.gyroDPS) }, over: span, about: item, toAxis: toAxis)
    }

    private func picture(_ points: [CurvePoint], over span: ClosedRange<Double>, about item: StrokeItem?, toAxis: (Double) -> Double) -> ClipCurve {
        // A turn of the wrist that was no stroke is shown only on its own page.
        let known = items + (item?.kind == StrokeKind.none ? [item].compactMap { $0 } : [])
        let strokes = known.map { ClipCurve.Stroke(id: $0.id, time: toAxis($0.tWatch), kind: $0.kind) }.filter { span.contains($0.time) }
        return ClipCurve(span: span, points: points, strokes: strokes,
                         subject: item?.id, peak: item?.peakDPS, ceiling: items.compactMap(\.peakDPS).max() ?? 0)
    }
}
