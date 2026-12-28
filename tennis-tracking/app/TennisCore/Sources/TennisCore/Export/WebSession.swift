import Foundation

extension WebSession {
    /// `found`: the strokes of `strokes.json`. `events`: those and the ones added by hand (`StrokeEvent.manual`).
    /// `samples` may be empty; then no stroke has a curve.
    public init(info: SessionInfo, manifest: MotionManifest?, found: [StrokeEvent], events: [StrokeEvent], labels: [StrokeLabel],
                outcomes: [OutcomeRecord], positions: [PositionRecord], sync: SyncRecord?, blocks: [BlockRecord],
                samples: [MotionSample], synthetic: Bool) {
        let startT = manifest?.firstT ?? samples.first?.t ?? events.map(\.tWatch).min() ?? 0
        let clock = sync.flatMap { $0.status == .failed ? nil : $0 }
        let track = TrackSmoother.track(clock == nil ? [] : positions)

        sessionID = info.sessionID; startedAt = info.startedAt; drill = info.drill
        racketHand = info.racketHand; watchWrist = info.watchWrist
        watchModel = info.watchModel; phoneModel = info.phoneModel
        self.synthetic = synthetic
        durationS = manifest.map { Self.rounded($0.lastT - $0.firstT, 1000) }
        gapS = manifest.map { Self.rounded($0.gaps.reduce(0) { $0 + $1.seconds }, 1000) }
        measuresSwing = info.measuresSwing
        syncStatus = sync?.status
        curveFromS = TennisConfig.webCurveFromS
        curveStepS = TennisConfig.webCurveStepS
        self.track = clock.flatMap { Self.path(t: track.t, points: track.points, sync: $0, startT: startT) }
        self.blocks = blocks.map { block in
            WebBlock(blockID: block.blockID, trialID: block.trialID, drill: block.drill, arm: block.arm,
                     startS: clock.map { Self.rounded($0.toWatch(block.startT) - startT, 1000) },
                     endS: clock.map { Self.rounded($0.toWatch(block.endT) - startT, 1000) })
        }

        let rows = ShotTable.build(session: info, strokes: events, labels: labels, outcomes: outcomes, positions: positions, startT: startT)
        let event = Dictionary(events.map { ($0.eventID, $0) }, uniquingKeysWith: { first, _ in first })
        let model = Dictionary(found.map { ($0.eventID, $0) }, uniquingKeysWith: { first, _ in first })
        let labelled = Set(labels.map(\.eventID))
        let marked = Marks.strokes(manifest?.marks ?? [], in: rows.compactMap { row in event[row.eventID].map { (id: row.eventID, t: $0.tWatch) } })
        strokes = rows.compactMap { row -> WebStroke? in
            guard let stroke = event[row.eventID] else { return nil }
            let place = stroke.tVideo.flatMap { TrackSmoother.position(at: $0, t: track.t, points: track.points) }.map(Court.fold)
            return WebStroke(id: row.eventID, t: Self.rounded(stroke.tWatch - startT, 1000), kind: row.kind, modelKind: model[row.eventID]?.kind,
                             confidence: model[row.eventID].map { Self.rounded($0.confidence, 1000) },
                             corrected: labelled.contains(row.eventID), marked: marked.contains(row.eventID), outcome: row.outcome,
                             // 0: a stroke added where the Watch recorded nothing, so there is no measurement.
                             swingDPS: info.measuresSwing && row.swingDPS > 0 ? Self.whole(row.swingDPS) : nil,
                             runMPS: row.runMPS.map { Self.rounded($0, 100) }, depthM: row.depthM.map { Self.rounded($0, 100) },
                             x: place.map { Self.rounded($0.x, 100) }, y: place.map { Self.rounded($0.y, 100) },
                             curve: info.measuresSwing ? Self.curve(samples, around: stroke.tWatch) : nil)
        }
    }

    /// Halves go away from zero. The sum turns −0 into 0.
    static func rounded(_ value: Double, _ scale: Double) -> Double { (value * scale).rounded() / scale + 0 }

    /// `nil` for what is no number at all.
    static func whole(_ value: Double) -> Int? { Int(exactly: value.rounded()) }

    /// Linear between samples; before the first and after the last one, their value.
    static func curve(_ samples: [MotionSample], around center: Double) -> [Int?]? {
        guard !samples.isEmpty else { return nil }
        let from = TennisConfig.webCurveFromS
        let step = TennisConfig.webCurveStepS
        let count = Int((-2 * from / step).rounded()) + 1
        var result: [Int?] = []
        result.reserveCapacity(count)
        // First sample at or after the instant.
        var next = samples.partitioningIndex { $0.t >= center + from }
        for index in 0..<count {
            let time = center + from + Double(index) * step
            while next < samples.count, samples[next].t < time { next += 1 }
            let after = samples[min(next, samples.count - 1)]
            let before = samples[max(min(next, samples.count - 1) - 1, 0)]
            guard min(abs(after.t - time), abs(before.t - time)) <= TennisConfig.webCurveReachS else {
                result.append(nil)
                continue
            }
            if next == 0 || next == samples.count || after.t == time {
                result.append(whole(after.gyroDPS))
            } else {
                let weight = (time - before.t) / (after.t - before.t)
                result.append(whole(before.gyroDPS + weight * (after.gyroDPS - before.gyroDPS)))
            }
        }
        return result
    }

    /// `t` is on the video clock; breaks are measured there, where frame times are exact.
    static func path(t: [Double], points: [Point2], sync: SyncRecord, startT: Double) -> WebTrack? {
        let step = TennisConfig.webTrackStepS
        let own = t.map { sync.toWatch($0) - startT }
        guard let begin = own.first, let end = own.last,
              let first = Int(exactly: (begin / step).rounded(.up)), let last = Int(exactly: (end / step).rounded(.down)),
              first <= last else { return nil }
        var track = WebTrack(stepS: step, fromS: Double(first) * step, x: [], y: [])
        // First sighting at or after the instant.
        var next = 0
        for index in first...last {
            let time = Double(index) * step
            while next < own.count - 1, own[next] < time { next += 1 }
            var place: Point2?
            if own[next] == time {
                place = points[next]
            } else if next > 0, t[next] - t[next - 1] <= TennisConfig.webTrackMaxGapS {
                let weight = (time - own[next - 1]) / (own[next] - own[next - 1])
                let (a, b) = (points[next - 1], points[next])
                place = Point2(x: a.x + weight * (b.x - a.x), y: a.y + weight * (b.y - a.y))
            }
            track.x.append(place.map { rounded($0.x, 100) })
            track.y.append(place.map { rounded($0.y, 100) })
        }
        return track
    }
}
