import CoreGraphics
import CoreImage
import Foundation
import TennisCore

/// Walks the video in time order and works out where the Watch wearer stands (features P9 and P19).
final class PlayerLocator {
    struct Checkpoint: Sendable {
        var records: [PositionRecord]
        /// Host time up to which the video has been seen; `nil` when nothing of it counts.
        var until: Double?
        var reducedDetail: Bool
        var unsure: [SessionWork.UnsurePlace]
        var readFrames: Int
        var unreadableFrames: Int
    }

    struct Unreadable: LocalizedError {
        var errorDescription: String? { "iPhone không đọc được hình của một đoạn dài trong video, nên chưa tìm xong vị trí. Các cú đã tìm được vẫn còn." }
    }

    /// Below this share of readable frames the result would be a guess.
    static let minimumReadable = 0.1
    /// So many failed reads one after another are no damaged spot any more. The camera loses at most ten seconds of film at once.
    static let maxFailuresInARow = 20

    private struct AskForWearer: Error { var time: Double }

    private let bundle: SessionBundle
    private let reader: VideoFrameReader
    private let detector = PersonDetector()
    private let start: Double

    private var tracker = PlayerTracker()
    private var records: [Double: PositionRecord] = [:]
    private var answers: [SessionWork.WearerAnswer]
    private var unsure: [SessionWork.UnsurePlace]
    /// Following someone the player has not confirmed: seen in the video, but written as unknown.
    private var isGuessing = false
    private var readFrames: Int
    private var unreadableFrames: Int
    private var failuresInARow = 0
    private var unreadableInARow = 0
    private var lastBox: CGRect?
    private var lastSeen: (t: Double, point: Point2)?
    private var absentSince: Double?
    private var lastFullScan = -Double.infinity
    private var retriedAfter: Double?
    private var until: Double
    private var reducedDetail: Bool
    private var maps: [Double: Homography] = [:]

    init?(bundle: SessionBundle, reader: VideoFrameReader) {
        guard let start = bundle.frames.first else { return nil }
        self.bundle = bundle
        self.reader = reader
        self.start = start
        let resume = bundle.work.locatedUntil
        until = resume ?? -Double.infinity
        reducedDetail = bundle.work.reducedDetail
        unsure = bundle.work.unsure
        readFrames = resume == nil ? 0 : bundle.work.readFrames
        unreadableFrames = resume == nil ? 0 : bundle.work.unreadableFrames
        answers = bundle.work.wearer.filter { $0.tVideo >= resume ?? -Double.infinity }.sorted { $0.tVideo < $1.tVideo }
        if let resume {
            for record in bundle.positions where record.tVideo <= resume { records[record.tVideo] = record }
            lastSeen = bundle.positions.filter { $0.seen && $0.tVideo <= resume }.max { $0.tVideo < $1.tVideo }
                .flatMap { record in record.point.map { (record.tVideo, $0) } }
            absentSince = bundle.work.wearer.filter { $0.tVideo < resume }.max { $0.tVideo < $1.tVideo }
                .flatMap { $0.position == nil ? $0.absentUntil ?? $0.tVideo : nil }
            if let place = unsure.last, lastSeen.map({ $0.t < place.tVideo }) ?? true,
               !bundle.work.wearer.contains(where: { $0.tVideo > place.tVideo && $0.tVideo < resume }) {
                isGuessing = true
                lastSeen = place.track.last.flatMap { record in record.point.map { (record.tVideo, $0) } } ?? lastSeen
            }
            // A short pause of the analysis is not a loss of the player.
            if let lastSeen, resume - lastSeen.t < TennisConfig.trackLostSeconds { tracker.reset(to: lastSeen.point, t: lastSeen.t) }
        }
    }

    var checkpoint: Checkpoint {
        Checkpoint(records: records.values.sorted { $0.tVideo < $1.tVideo }, until: until.isFinite ? until : nil, reducedDetail: reducedDetail,
                   unsure: unsure, readFrames: readFrames, unreadableFrames: unreadableFrames)
    }

    /// Returns the host time at which the player has to say who the wearer is, or `nil` when the video is finished.
    /// Only the first question of a session stops the work; later ones are collected in the checkpoint.
    func run(progress: (Double) -> Void, save: (Checkpoint) async throws -> Void) async throws -> Double? {
        // The list of frames can be longer than the video when the recording was cut off.
        let duration = min(bundle.videoDuration, reader.duration)
        let strokes = bundle.events.compactMap { $0.tVideo.map { $0 - start } }
        let plan = FrameSampler.plan(duration: duration, strokes: strokes)
        let from = until.isFinite ? until - start : 0
        var savedAt = Date()
        do {
            for batch in FrameSchedule.batches(plan, from: from) {
                try Task.checkCancellation()
                try await look(at: batch, duration: duration)
                progress(duration > 0 ? min(1, max(0, (until - start) / duration)) : 1)
                if Date().timeIntervalSince(savedAt) > 10 {
                    try await save(checkpoint)
                    savedAt = Date()
                }
            }
        } catch let question as AskForWearer {
            until = question.time
            try await save(checkpoint)
            return question.time
        } catch is CancellationError {
            // Plain writes still work in a cancelled task, so nothing worked out so far is lost.
            try await save(checkpoint)
            throw CancellationError()
        } catch is Unreadable {
            // The next try begins after the last frame that could be read, and counts what follows once more.
            unreadableFrames -= unreadableInARow
            try await save(checkpoint)
            throw Unreadable()
        }
        guard unreadableFrames == 0 || Double(readFrames) >= Self.minimumReadable * Double(readFrames + unreadableFrames) else {
            // So little is worth nothing; the next try begins at the start.
            try await save(Checkpoint(records: [], until: nil, reducedDetail: false, unsure: [], readFrames: 0, unreadableFrames: 0))
            throw Unreadable()
        }
        until = max(until, start + duration)
        try await save(checkpoint)
        return nil
    }

    /// One frame or one stretch that cannot be decoded is left out; everything else still counts.
    private func skipping(_ times: [Double], _ read: () async throws -> Void) async throws {
        do {
            try await read()
            failuresInARow = 0
            unreadableInARow = 0
        } catch let question as AskForWearer {
            throw question
        } catch {
            // A stopped analysis and the background also show up as decoding errors; the pause lets the stop arrive first.
            failuresInARow += 1
            try await Task.sleep(nanoseconds: 50_000_000)
            let lost = times.filter { $0 + start > until }.count
            unreadableFrames += lost
            unreadableInARow += lost
            // `until` stays at the last frame that was really read, so a stop here loses nothing.
            if failuresInARow >= Self.maxFailuresInARow { throw Unreadable() }
        }
    }

    private func look(at batch: FrameBatch, duration: Double) async throws {
        if batch.level == 2 {
            var times = batch.times.filter { $0 + start >= until }
            if ProcessInfo.processInfo.thermalState.rawValue >= ProcessInfo.ThermalState.serious.rawValue {
                times = FrameSchedule.thinned(times)
                reducedDetail = true
            }
            try await skipping(times) { try self.reader.frames(at: times) { try self.look(at: $0) } }
            return
        }
        guard let time = batch.times.first, time + start >= until else { return }
        var shown: VideoFrameReader.Frame?
        try await skipping([time]) {
            let frame = try await self.reader.keyFrame(near: time)
            guard self.host(frame) >= self.until else { return }
            try self.look(at: frame)
            shown = frame
        }
        guard let frame = shown else { return }
        // Level 3: just out of sight, so look harder for one second before giving up.
        if let seen = lastSeen, !tracker.isLost, seen.t < host(frame), retriedAfter != seen.t {
            retriedAfter = seen.t
            let retry = FrameSampler.retry(after: seen.t - start, duration: duration).map(\.time)
            try await skipping(retry) { try self.reader.frames(at: retry) { try self.look(at: $0) } }
        }
    }

    private func host(_ frame: VideoFrameReader.Frame) -> Double {
        FrameSchedule.nearest(start + frame.time, in: bundle.frames) ?? start + frame.time
    }

    private func look(at frame: VideoFrameReader.Frame) throws {
        let now = host(frame)
        applyAnswers(until: now)
        defer { until = max(until, now) }
        readFrames += 1
        // While nobody is followed a full scan is needed, which is too heavy for every dense frame.
        if tracker.isLost, now - lastFullScan < 0.2, now >= lastFullScan { return }
        let size = frame.image.extent.size
        guard let map = homography(at: now), let calibration = bundle.calibration(at: now) else { return }
        let scale = calibration.imageWidth / size.width

        func people(_ regions: [CGRect]) throws -> [(box: CGRect, point: Point2)] {
            try detector.detect(in: frame.image, regions: regions).compactMap { box in
                // The middle of the bottom edge is the only part of a person known to be on the ground.
                let foot = Point2(x: box.midX * scale, y: box.maxY * scale)
                return map.isBelowHorizon(image: foot) ? (box, map.toCourt(foot)) : nil
            }
        }

        if !tracker.isLost, let lastBox {
            for area in PersonDetector.around(lastBox, in: size) {
                let near = try people([area])
                if let point = tracker.update(t: now, candidates: near.map(\.point)) { return follow(near, point, now) }
            }
        }
        if !tracker.isLost, lastBox != nil, now - lastFullScan < 0.1, now >= lastFullScan {
            records[now] = PositionRecord(tVideo: now, point: nil)
            return
        }
        lastFullScan = now
        let everyone = try people(PersonDetector.everywhere(size))
        if let point = tracker.update(t: now, candidates: everyone.map(\.point)) { return follow(everyone, point, now) }
        records[now] = PositionRecord(tVideo: now, point: nil)
        guard tracker.isLost else { return }
        switch WearerPolicy.decide(lastSeen: lastSeen, absentSince: absentSince, now: now, people: everyone.map(\.point)) {
        case .keepLooking: break
        case .ask:
            // An answer about the next few seconds is already there.
            if let next = answers.first, next.tVideo - now < WearerPolicy.resumeWithinSeconds { break }
            guard !bundle.work.wearer.isEmpty else { throw AskForWearer(time: now) }
            guard let guess = WearerPolicy.guess(lastSeen: lastSeen?.point, people: everyone.map(\.point)) else { break }
            unsure.append(SessionWork.UnsurePlace(tVideo: now, track: []))
            isGuessing = true
            tracker.reset(to: guess, t: now)
            follow(everyone, guess, now)
        case .resume(let point):
            tracker.reset(to: point, t: now)
            follow(everyone, point, now)
        }
    }

    private func follow(_ people: [(box: CGRect, point: Point2)], _ point: Point2, _ now: Double) {
        lastBox = people.first { $0.point == point }?.box
        lastSeen = (now, point)
        absentSince = nil
        records[now] = PositionRecord(tVideo: now, point: isGuessing ? nil : point)
        if isGuessing { unsure[unsure.count - 1].track.append(PositionRecord(tVideo: now, point: point)) }
    }

    private func applyAnswers(until now: Double) {
        while let answer = answers.first, answer.tVideo <= now {
            answers.removeFirst()
            lastBox = nil
            isGuessing = false
            if let position = answer.position {
                tracker.reset(to: position, t: answer.tVideo)
                lastSeen = (answer.tVideo, position)
                absentSince = nil
            } else {
                tracker = PlayerTracker()
                absentSince = answer.absentUntil ?? answer.tVideo
            }
        }
    }

    private func homography(at now: Double) -> Homography? {
        guard let record = bundle.calibration(at: now) else { return nil }
        if let known = maps[record.validFrom] { return known }
        let map = Homography(m: record.homography)
        maps[record.validFrom] = map
        return map
    }
}
