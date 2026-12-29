import Foundation

extension WebSession {
    /// `found`: the strokes of `strokes.json`. `events`: those and the ones added by hand (`StrokeEvent.manual`).
    /// The curves and the ways of the wrist come from `curves` when it is there, else from `samples`; with neither no stroke has one.
    /// A session filmed without a Watch has the video clock, from `film.fromT` on.
    public init(info: SessionInfo, player: String? = nil, manifest: MotionManifest?, found: [StrokeEvent], events: [StrokeEvent], labels: [StrokeLabel],
                outcomes: [OutcomeRecord], positions: [PositionRecord], sync: SyncRecord?, blocks: [BlockRecord],
                samples: [MotionSample], synthetic: Bool, film: FilmRecord? = nil, plays: PlayFile? = nil, curves: CurveFile? = nil) {
        let filmOnly = manifest == nil && film?.withoutWatch == true ? film : nil
        let startT = filmOnly?.fromT ?? manifest?.firstT ?? samples.first?.t ?? events.map(\.tWatch).min() ?? 0
        let clock = filmOnly == nil ? sync.flatMap { $0.status == .failed ? nil : $0 } : SyncRecord(a: 1, b: 0, status: .ok)
        let isMeasured = info.measuresSwing && filmOnly == nil && manifest?.device?.measures(.rotation) != false
        let heart = manifest?.heart ?? []
        let track = TrackSmoother.track(clock == nil ? [] : positions)

        sessionID = info.sessionID; playerID = player; startedAt = info.startedAt; drill = info.drill
        racketHand = info.racketHand; watchWrist = info.watchWrist
        watchModel = info.watchModel; phoneModel = info.phoneModel
        self.synthetic = synthetic
        durationS = manifest.map { Self.rounded($0.lastT - $0.firstT, 1000) }
        gapS = manifest.map { Self.rounded($0.gaps.reduce(0) { $0 + $1.seconds }, 1000) }
        measuresSwing = isMeasured
        syncStatus = sync?.status
        curveFromS = TennisConfig.webCurveFromS
        curveStepS = TennisConfig.webCurveStepS
        wristFromS = TennisConfig.webWristFromS
        wristStepS = TennisConfig.webWristStepS
        self.track = clock.flatMap { Self.path(t: track.t, points: track.points, sync: $0, startT: startT) }
        devices = [manifest?.device, film?.device].compactMap { $0.map(WebDevice.init) }
        self.heart = heart.isEmpty ? nil : WebHeart(t: heart.map { Self.rounded($0.t - startT, 1000) }, bpm: heart.map(\.bpm))
        energyKcal = manifest?.energyKcal.flatMap(SwingCurve.whole)
        self.plays = clock.flatMap { clock in
            plays?.plays.map { WebPlay(startS: Self.rounded(clock.toWatch($0.startT) - startT, 1000), endS: Self.rounded(clock.toWatch($0.endT) - startT, 1000), sure: $0.sure) }
        }
        filmS = film.map { Self.rounded($0.toT - $0.fromT, 1000) }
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
        let known = curves.map { Dictionary($0.curves.map { ($0.eventID, $0) }, uniquingKeysWith: { first, _ in first }) }
        let knowsPath = isMeasured && rows.count <= TennisConfig.webWristMaxStrokes && Capabilities(motion: manifest, film: film, hasVideo: false).has(.kinds)
        let side = knowsPath && known == nil ? WristPath.side(samples) : 0
        strokes = rows.compactMap { row -> WebStroke? in
            guard let stroke = event[row.eventID] else { return nil }
            let place = stroke.tVideo.flatMap { TrackSmoother.position(at: $0, t: track.t, points: track.points) }.map(Court.fold)
            let path = !knowsPath ? WristRecord() : known.map { $0[row.eventID]?.path ?? WristRecord() }
                ?? WristRecord(samples, around: stroke.tWatch, side: side, hand: info.racketHand)
            return WebStroke(id: row.eventID, t: Self.rounded(stroke.tWatch - startT, 1000), kind: row.kind, modelKind: model[row.eventID]?.kind,
                             confidence: model[row.eventID].map { Self.rounded($0.confidence, 1000) },
                             corrected: labelled.contains(row.eventID), marked: marked.contains(row.eventID), outcome: row.outcome,
                             bpm: HeartRate.at(stroke.tWatch, in: heart),
                             // 0: a stroke added where the Watch recorded nothing, so there is no measurement.
                             swingDPS: isMeasured && row.swingDPS > 0 ? SwingCurve.whole(row.swingDPS) : nil,
                             runMPS: row.runMPS.map { Self.rounded($0, 100) }, depthM: row.depthM.map { Self.rounded($0, 100) },
                             x: place.map { Self.rounded($0.x, 100) }, y: place.map { Self.rounded($0.y, 100) },
                             curve: !isMeasured ? nil : known.map { $0[row.eventID]?.curve } ?? SwingCurve.make(samples, around: stroke.tWatch),
                             snapS: path.snapS, wrist: path.wrist, heightDeg: path.heightDeg, rollDeg: path.rollDeg)
        }
    }

    /// Halves go away from zero. The sum turns −0 into 0.
    static func rounded(_ value: Double, _ scale: Double) -> Double { (value * scale).rounded() / scale + 0 }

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
