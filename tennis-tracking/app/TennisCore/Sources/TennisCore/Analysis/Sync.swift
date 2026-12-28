import Foundation

/// Groups of three claps, short gap then long gap. Each group is three times in seconds.
public enum ClapFinder {
    public static func watch(samples: [MotionSample]) -> [[Double]] {
        let t = samples.map(\.t)
        let peaks = Peaks.find(t: t, values: samples.map(\.acc.norm), minHeight: TennisConfig.clapWatchG,
                               minSeparation: TennisConfig.clapMinDistance)
        return groups(peaks.map { t[$0] })
    }

    public static func audio(samples: [Float], sampleRate: Double, startTime: Double) -> [[Double]] {
        groups(onsets(samples: samples, sampleRate: sampleRate, startTime: startTime))
    }

    /// Every short loud sound, a clap or a ball leaving a racket: the video side of `ClockSync.alignStrokes`.
    public static func onsets(samples: [Float], sampleRate: Double, startTime: Double) -> [Double] {
        let frame = Int((TennisConfig.clapAudioFrame * sampleRate).rounded())
        guard frame > 0, samples.count >= 3 * frame else { return [] }
        var filter = HighPass(cutoff: TennisConfig.clapHighpassHz, sampleRate: sampleRate, first: Double(samples[0]))
        let energy = samples.withUnsafeBufferPointer { samples in
            (0..<samples.count / frame).map { index -> Double in
                var sum = 0.0
                for sample in samples[(index * frame)..<((index + 1) * frame)] {
                    let value = filter?.next(Double(sample)) ?? Double(sample)
                    sum += value * value
                }
                return sum / Double(frame)
            }
        }
        let t = energy.indices.map { startTime + (Double($0) + 0.5) * Double(frame) / sampleRate }
        // Digital silence has a zero median; the floor keeps silent frames out.
        let height = max(TennisConfig.clapAudioRatio * Stats.median(energy), 1e-12)
        return Peaks.find(t: t, values: energy, minHeight: height, minSeparation: TennisConfig.clapMinDistance).map { t[$0] }
    }

    static func groups(_ times: [Double]) -> [[Double]] {
        var result: [[Double]] = []
        var i = 0
        while i + 2 < times.count {
            if TennisConfig.clapShort.contains(times[i + 1] - times[i]),
               TennisConfig.clapLong.contains(times[i + 2] - times[i + 1]) {
                result.append(Array(times[i...(i + 2)]))
                i += 3
            } else {
                i += 1
            }
        }
        return result
    }
}

/// Second-order Butterworth high-pass, as `scipy.signal.butter(2, cutoff, "highpass")`.
struct HighPass {
    private let b: (Double, Double, Double)
    private let a: (Double, Double)
    /// A constant level before the first sample leaves no click at the start.
    private let level: Double
    private var z = (0.0, 0.0)

    /// `nil` when the sound holds nothing above the cutoff.
    init?(cutoff: Double, sampleRate: Double, first: Double) {
        guard sampleRate > 2 * cutoff else { return nil }
        let c = tan(.pi * cutoff / sampleRate)
        let gain = 1 / (1 + 2.0.squareRoot() * c + c * c)
        b = (gain, -2 * gain, gain)
        a = (2 * (c * c - 1) * gain, (1 - 2.0.squareRoot() * c + c * c) * gain)
        level = first
    }

    mutating func next(_ sample: Double) -> Double {
        let x = sample - level
        let y = b.0 * x + z.0
        z = (b.1 * x - a.0 * y + z.1, b.2 * x - a.1 * y)
        return y
    }
}

public enum ClockSync {
    /// The strokes seen by both devices, one offset apart.
    public struct StrokeMatch: Equatable, Sendable {
        public var offset: Double
        public var matches: Int
        /// The most strokes any other offset explains.
        public var runnerUp: Int

        /// Rallies have a rhythm, so many offsets match many strokes by chance; the true one stands out.
        public var isClear: Bool { Double(matches - runnerUp) >= TennisConfig.alignClear * Double(runnerUp).squareRoot() }
    }

    /// The clock from everything heard and felt. `expected`: the offset the two clocks should have, from the real time both
    /// devices know, or else from the start of the two recordings. With enough strokes, claps count only when they fit the strokes.
    public static func resolve(watchClaps: [[Double]], videoClaps: [[Double]], watchStrokes: [Double], videoHits: [Double],
                               expected: Double, knowsRealTime: Bool) -> SyncRecord {
        let window = knowsRealTime ? TennisConfig.syncWallWindow : TennisConfig.syncStartWindow
        let nearby = fit(watch: watchClaps, video: videoClaps) { abs($0 - expected) <= window }
        guard let found = alignStrokes(watch: watchStrokes.map { $0 + expected }, video: videoHits, maxShift: window) else { return nearby }
        func strokes(with claps: SyncRecord, maxShift: Double) -> StrokeMatch? {
            alignStrokes(watch: watchStrokes.map(claps.toVideo), video: videoHits, maxShift: maxShift)
        }
        func checked(_ claps: SyncRecord) -> SyncRecord {
            var claps = claps
            claps.strokeOffsetS = strokes(with: claps, maxShift: 1)?.offset
            return claps
        }
        let offset = expected + found.offset
        let agreeing = fit(watch: watchClaps, video: videoClaps) { abs($0 - offset) <= TennisConfig.clapOffsetTolerance }
        if found.isClear { return agreeing.status == .failed ? SyncRecord(a: 1, b: offset, status: .unverified) : checked(agreeing) }

        // The strokes alone do not say. With many claps around, one pair that suits them is an ordinary coincidence.
        for claps in [agreeing, nearby] where claps.status != .failed && (knowsRealTime || claps.anchors.count >= 6) {
            let fitting = strokes(with: claps, maxShift: 0)?.matches ?? 0
            if !StrokeMatch(offset: 0, matches: found.matches, runnerUp: fitting).isClear { return checked(claps) }
        }
        // Three pairs at the right time of day hold without strokes, for example when the microphone hears no hits.
        return knowsRealTime && nearby.status == .ok ? nearby : SyncRecord(a: 1, b: 0, status: .failed)
    }

    /// The clock from claps alone. Takes every clap group each device heard, in any number: groups are paired here, so a ball
    /// hit in the same rhythm or a group only one device heard does no harm. `allowed`: offsets nothing else rules out.
    public static func fit(watch: [[Double]], video: [[Double]], allowed: (Double) -> Bool = { _ in true }) -> SyncRecord {
        let failed = SyncRecord(a: 1, b: 0, status: .failed)
        guard let pairs = pairGroups(watch, video, allowed), let first = pairs.first, let last = pairs.last else { return failed }
        let held = pairs.count >= 3 ? pairs.count / 2 : nil
        var anchors: [SyncAnchor] = []
        for (index, pair) in pairs.enumerated() {
            anchors += zip(pair.watch, pair.video).map { SyncAnchor(tWatch: $0, tVideo: $1, use: index == held ? .check : .fit) }
        }
        let fit = anchors.filter { $0.use == .fit }
        var record = SyncRecord(a: 1, b: Stats.median(fit.map { $0.tVideo - $0.tWatch }), status: .unverified, anchors: anchors)

        if last.watch[0] - first.watch[0] >= TennisConfig.syncMinSpan {
            let meanW = Stats.mean(fit.map(\.tWatch))
            let meanV = Stats.mean(fit.map(\.tVideo))
            let sxx = fit.reduce(0) { $0 + ($1.tWatch - meanW) * ($1.tWatch - meanW) }
            // Fitting a − 1 keeps the digits that matter: both clocks count from boot, so the times are large.
            let sxy = fit.reduce(0) { $0 + ($1.tWatch - meanW) * (($1.tVideo - meanV) - ($1.tWatch - meanW)) }
            let drift = sxy / sxx
            record.a = 1 + drift
            record.b = (meanV - meanW) - drift * meanW
            if abs(drift) > TennisConfig.syncMaxDrift { record.status = .failed }
        }
        if held != nil {
            let error = anchors.filter { $0.use == .check }.map { abs(record.toVideo($0.tWatch) - $0.tVideo) }.max() ?? 0
            record.holdoutErrorS = error
            if record.status != .failed { record.status = error > TennisConfig.syncMaxHoldout ? .failed : .ok }
        }
        return record
    }

    private struct GroupPair {
        let w: Int
        let v: Int
        let watch: [Double]
        let video: [Double]
        let offset: Double
        /// How differently the two devices heard the rhythm.
        let mismatch: Double
    }

    /// The largest set of pairs whose offsets agree with one of them, in time order; `nil` when there is none, or when
    /// two offsets that do not agree explain equally many groups.
    private static func pairGroups(_ watch: [[Double]], _ video: [[Double]], _ allowed: (Double) -> Bool) -> [GroupPair]? {
        var candidates: [GroupPair] = []
        for (w, a) in watch.enumerated() where a.count == 3 {
            for (v, b) in video.enumerated() where b.count == 3 {
                let short = abs((a[1] - a[0]) - (b[1] - b[0]))
                let long = abs((a[2] - a[1]) - (b[2] - b[1]))
                let offset = Stats.median(zip(a, b).map { $1 - $0 })
                guard short <= TennisConfig.clapGapTolerance, long <= TennisConfig.clapGapTolerance, allowed(offset) else { continue }
                candidates.append(GroupPair(w: w, v: v, watch: a, video: b, offset: offset,
                                            mismatch: short + long))
            }
        }

        // Clocks may drift, so the further apart two pairs are, the more their offsets may differ.
        func agree(_ a: GroupPair, _ b: GroupPair) -> Bool {
            abs(a.offset - b.offset) <= TennisConfig.clapOffsetTolerance
                + TennisConfig.syncMaxDrift * abs(a.watch[0] - b.watch[0])
        }
        let sets = candidates.map { anchor -> (anchor: GroupPair, pairs: [GroupPair]) in
            func distance(_ pair: GroupPair) -> Double { abs(pair.offset - anchor.offset) }
            var chosen: [GroupPair] = []
            // A group of claps is used once; the pair nearest to the anchor has the first claim.
            for pair in candidates.filter({ agree($0, anchor) }).sorted(by: {
                (distance($0), $0.mismatch, $0.w, $0.v) < (distance($1), $1.mismatch, $1.w, $1.v)
            }) where !chosen.contains(where: { $0.w == pair.w || $0.v == pair.v }) {
                chosen.append(pair)
            }
            return (anchor, chosen)
        }
        guard let size = sets.map(\.pairs.count).max() else { return nil }
        let largest = sets.filter { $0.pairs.count == size }
        for (index, set) in largest.enumerated() where !largest[(index + 1)...].allSatisfy({ agree($0.anchor, set.anchor) }) {
            return nil
        }
        func spread(_ set: (anchor: GroupPair, pairs: [GroupPair])) -> Double {
            set.pairs.reduce(0) { $0 + abs($1.offset - set.anchor.offset) }
        }
        return largest.min { spread($0) < spread($1) }?.pairs.sorted { $0.watch[0] < $1.watch[0] }
    }

    /// The offset to add to Watch times so that the strokes line up. `nil` when either side, or the match, has fewer than 20.
    public static func alignStrokes(watch: [Double], video: [Double], maxShift: Double) -> StrokeMatch? {
        guard min(watch.count, video.count) >= TennisConfig.alignMinStrokes, maxShift >= 0, maxShift.isFinite else {
            return nil
        }
        let watch = watch.sorted()
        let video = video.sorted()
        let steps = Int((maxShift / TennisConfig.alignStep + 1e-9).rounded(.down))
        var best: [Double] = []
        var bestError = Double.infinity
        var bestIndex = 0
        var counts: [Int] = []
        for step in -steps...steps {
            let shift = Double(step) * TennisConfig.alignStep
            let differences = nearDifferences(watch, video, shift: shift)
            // Neighbouring shifts often match the same strokes; the total error settles it. Rounded so that both
            // implementations see the same ties.
            let error = (differences.reduce(0) { $0 + abs($1 - shift) } * 1e9).rounded() / 1e9
            if differences.count > best.count || (differences.count == best.count && error < bestError) {
                best = differences
                bestError = error
                bestIndex = counts.count
            }
            counts.append(differences.count)
        }
        guard best.count >= TennisConfig.alignMinStrokes else { return nil }
        let near = Int((TennisConfig.alignRivalSeconds / TennisConfig.alignStep).rounded())
        let rivals = counts.enumerated().filter { abs($0.offset - bestIndex) > near }.map(\.element)
        return StrokeMatch(offset: Stats.median(best), matches: best.count, runnerUp: rivals.max() ?? 0)
    }

    /// `video − watch` for each Watch stroke whose nearest video stroke is within the tolerance.
    private static func nearDifferences(_ watch: [Double], _ video: [Double], shift: Double) -> [Double] {
        var result: [Double] = []
        var j = 0
        for time in watch {
            let moved = time + shift
            while j + 1 < video.count, video[j + 1] <= moved || video[j + 1] - moved < moved - video[j] { j += 1 }
            if abs(video[j] - moved) < TennisConfig.alignTolerance { result.append(video[j] - time) }
        }
        return result
    }
}

public enum Stats {
    static func mean(_ values: [Double]) -> Double { values.isEmpty ? .nan : values.reduce(0, +) / Double(values.count) }

    public static func median(_ values: [Double]) -> Double { quantile(values, 0.5) }

    /// Linear interpolation between order statistics, the default of `numpy.quantile`.
    public static func quantile(_ values: [Double], _ q: Double) -> Double {
        guard !values.isEmpty else { return .nan }
        let sorted = values.sorted()
        let position = q * Double(sorted.count - 1)
        let low = Int(position.rounded(.down))
        let high = min(low + 1, sorted.count - 1)
        return sorted[low] + (position - Double(low)) * (sorted[high] - sorted[low])
    }
}
