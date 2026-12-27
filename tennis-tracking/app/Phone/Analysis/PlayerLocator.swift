import CoreGraphics
import CoreImage
import Foundation
import TennisCore

/// Walks the video in time order and works out where the Watch wearer stands (features P9 and P19).
final class PlayerLocator {
    struct Checkpoint: Sendable {
        var records: [PositionRecord]
        /// Host time up to which the video has been seen.
        var until: Double
        var reducedDetail: Bool
    }

    private struct AskForWearer: Error { var time: Double }

    private let bundle: SessionBundle
    private let reader: VideoFrameReader
    private let detector = PersonDetector()
    private let start: Double

    private var tracker = PlayerTracker()
    private var records: [Double: PositionRecord] = [:]
    private var answers: [SessionWork.WearerAnswer]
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
        answers = bundle.work.wearer.filter { $0.tVideo >= resume ?? -Double.infinity }.sorted { $0.tVideo < $1.tVideo }
        if let resume {
            for record in bundle.positions where record.tVideo <= resume { records[record.tVideo] = record }
            lastSeen = bundle.positions.filter { $0.seen && $0.tVideo <= resume }.max { $0.tVideo < $1.tVideo }
                .flatMap { record in record.point.map { (record.tVideo, $0) } }
            absentSince = bundle.work.wearer.filter { $0.tVideo < resume }.max { $0.tVideo < $1.tVideo }
                .flatMap { $0.position == nil ? $0.tVideo : nil }
            // A short pause of the analysis is not a loss of the player.
            if let lastSeen, resume - lastSeen.t < TennisConfig.trackLostSeconds { tracker.reset(to: lastSeen.point, t: lastSeen.t) }
        }
    }

    var checkpoint: Checkpoint {
        Checkpoint(records: records.values.sorted { $0.tVideo < $1.tVideo }, until: until, reducedDetail: reducedDetail)
    }

    /// Returns the host time at which the player has to say who the wearer is, or `nil` when the video is finished.
    func run(progress: (Double) -> Void, save: (Checkpoint) async throws -> Void) async throws -> Double? {
        let duration = bundle.videoDuration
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
        }
        until = start + duration
        try await save(checkpoint)
        return nil
    }

    private func look(at batch: FrameBatch, duration: Double) async throws {
        if batch.level == 2 {
            var times = batch.times.filter { $0 + start >= until }
            if ProcessInfo.processInfo.thermalState.rawValue >= ProcessInfo.ThermalState.serious.rawValue {
                times = FrameSchedule.thinned(times)
                reducedDetail = true
            }
            try reader.frames(at: times) { try self.look(at: $0) }
            return
        }
        guard let time = batch.times.first, time + start >= until else { return }
        let frame = try await reader.keyFrame(near: time)
        guard host(frame) >= until else { return }
        try look(at: frame)
        // Level 3: just out of sight, so look harder for one second before giving up.
        if let seen = lastSeen, !tracker.isLost, records[host(frame)]?.seen == false, retriedAfter != seen.t {
            retriedAfter = seen.t
            let retry = FrameSampler.retry(after: seen.t - start, duration: duration).map(\.time)
            try reader.frames(at: retry) { try self.look(at: $0) }
        }
    }

    private func host(_ frame: VideoFrameReader.Frame) -> Double {
        FrameSchedule.nearest(start + frame.time, in: bundle.frames) ?? start + frame.time
    }

    private func look(at frame: VideoFrameReader.Frame) throws {
        let now = host(frame)
        applyAnswers(until: now)
        defer { until = max(until, now) }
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
            let near = try people([PersonDetector.around(lastBox, in: size)])
            if let point = tracker.update(t: now, candidates: near.map(\.point)) { return follow(near, point, now) }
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
        case .ask: throw AskForWearer(time: now)
        case .resume(let point):
            tracker.reset(to: point, t: now)
            follow(everyone, point, now)
        }
    }

    private func follow(_ people: [(box: CGRect, point: Point2)], _ point: Point2, _ now: Double) {
        lastBox = people.first { $0.point == point }?.box
        lastSeen = (now, point)
        absentSince = nil
        records[now] = PositionRecord(tVideo: now, point: point)
    }

    private func applyAnswers(until now: Double) {
        while let answer = answers.first, answer.tVideo <= now {
            answers.removeFirst()
            lastBox = nil
            if let position = answer.position {
                tracker.reset(to: position, t: answer.tVideo)
                lastSeen = (answer.tVideo, position)
                absentSince = nil
            } else {
                tracker = PlayerTracker()
                absentSince = answer.tVideo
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
