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
        var company: WearerPolicy.Company
        var readFrames: Int
        var unreadableFrames: Int
    }

    struct Unreadable: Error {
        let message = "iPhone không đọc được hình của một đoạn dài trong video, nên chưa tìm xong vị trí. Các cú đã tìm được vẫn còn."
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
    /// Host time of every stroke.
    private let strokes: [Double]

    private var tracker = PlayerTracker()
    private var records: [Double: PositionRecord] = [:]
    private var answers: [SessionWork.WearerAnswer]
    private var unsure: [SessionWork.UnsurePlace]
    /// Following someone the player has not confirmed: seen in the video, but written as unknown.
    private var isGuessing = false
    private var company: WearerPolicy.Company
    private var mixedUpAt: Double?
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
    /// Which lines the player is being followed with.
    private var linesFrom: Double?

    init?(bundle: SessionBundle, reader: VideoFrameReader) {
        guard let start = bundle.frames.first else { return nil }
        self.bundle = bundle
        self.reader = reader
        self.start = start
        strokes = bundle.events.compactMap(\.tVideo)
        let resume = bundle.work.locatedUntil
        until = resume ?? -Double.infinity
        reducedDetail = bundle.work.reducedDetail
        unsure = bundle.work.unsure
        company = bundle.work.company ?? WearerPolicy.Company()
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
            // A short pause of the analysis is not a loss of the player, unless the player has just said who it is.
            if let lastSeen, !company.isMixedUp, !isAnswered(soonAfter: resume, within: TennisConfig.trackLostSeconds),
               resume - lastSeen.t < TennisConfig.trackLostSeconds {
                tracker.reset(to: lastSeen.point, t: lastSeen.t)
                linesFrom = bundle.calibration(at: lastSeen.t)?.validFrom
            }
        }
    }

    var checkpoint: Checkpoint {
        Checkpoint(records: records.values.sorted { $0.tVideo < $1.tVideo }, until: until.isFinite ? until : nil, reducedDetail: reducedDetail,
                   unsure: unsure, company: company, readFrames: readFrames, unreadableFrames: unreadableFrames)
    }

    /// Returns the host time at which the player has to say who the wearer is, or `nil` when the video is finished.
    /// Only the first question of a session stops the work; later ones are collected in the checkpoint.
    func run(progress: (Double) -> Void, save: (Checkpoint) async throws -> Void) async throws -> Double? {
        // The list of frames can be longer than the video when the recording was cut off.
        let duration = min(bundle.videoDuration, reader.duration)
        let film = FilmSpans(frames: bundle.frames)
        // Where a rest was left out there is no key frame to read, and nothing to see. Without lines nothing seen has a place.
        let spans = bundle.spans
        let plan = FrameSampler.plan(duration: duration, strokes: strokes.map { $0 - start })
            .filter { film.contains($0.time + start, reach: 0.25) && spans.record(at: $0.time + start) != nil }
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
            try await save(Checkpoint(records: [], until: nil, reducedDetail: false, unsure: [], company: .init(), readFrames: 0, unreadableFrames: 0))
            throw Unreadable()
        }
        until = max(until, start + duration)
        dropIdleQuestions()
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
        defer { until = max(until, now) }
        readFrames += 1
        // No row at all: an empty one would say that the player was not in the picture.
        guard let calibration = bundle.calibration(at: now), let map = homography(calibration) else { return }
        if calibration.validFrom != linesFrom { startWithNewLines(from: calibration.validFrom) }
        applyAnswers(until: now)
        tracker.hasCompany = company.count > 1
        // While nobody is followed a full scan is needed, which is too heavy for every dense frame.
        if tracker.isLost, now - lastFullScan < 0.2, now >= lastFullScan { return }
        let size = frame.image.extent.size
        let scale = calibration.imageWidth / size.width

        func people(_ regions: [CGRect]) throws -> [(box: CGRect, point: Point2)] {
            try detector.detect(in: frame.image, regions: regions).compactMap { box in
                // From the net, whoever comes forward stands metres nearer than the lower edge of the picture shows. From a corner the edge
                // lies behind the baseline, and is as close to a player who steps back there as other places are.
                guard calibration.cameraPlace == .corner || PersonBoxes.showsFeet(box, in: size) else { return nil }
                // The middle of the bottom edge is the only part of a person known to be on the ground.
                let foot = Point2(x: box.midX * scale, y: box.maxY * scale)
                return map.isBelowHorizon(image: foot) ? (box, map.toCourt(foot)) : nil
            }
        }

        /// The wearer among them. One frame may take several looks.
        func wearer(among people: [(box: CGRect, point: Point2)]) -> Point2? {
            let point = tracker.update(t: now, candidates: people.map(\.point))
            if tracker.isMixedUp { company.doubt(at: now) }
            return point
        }

        if !tracker.isLost, let lastBox,
           now - lastFullScan < (company.needsLook(at: now) ? WearerPolicy.confirmSeconds : WearerPolicy.lookAroundSeconds) {
            for area in PersonBoxes.around(lastBox, in: size) {
                let near = try people([area])
                if let point = wearer(among: near) { return follow(near, point, now) }
            }
        }
        if !tracker.isLost, lastBox != nil, now - lastFullScan < 0.1, now >= lastFullScan {
            records[now] = PositionRecord(tVideo: now, point: nil)
            return
        }
        lastFullScan = now
        let everyone = try people(PersonBoxes.everywhere(size))
        if let point = wearer(among: everyone) { return follow(everyone, point, now) }
        if let lastSeen { company.saw(everyone.map(\.point), onHalfOf: lastSeen.point, at: now, isWearerThere: false) }
        records[now] = PositionRecord(tVideo: now, point: nil)
        guard tracker.isLost, !isAnswered(soonAfter: now, within: TennisConfig.trackLostSeconds) else { return }
        switch WearerPolicy.decide(lastSeen: lastSeen, absentSince: absentSince, now: now, people: everyone.map(\.point),
                                    known: company.isMixedUp || tracker.isDoubtful || company.possible == 1 ? [] : tracker.bystanders,
                                    company: company, place: calibration.cameraPlace) {
        case .keepLooking: break
        case .ask:
            if isAnswered(soonAfter: now) { break }
            guard !bundle.work.wearer.isEmpty else { throw AskForWearer(time: now) }
            // With somebody right beside the guess, an answer would fit both.
            guard let guess = WearerPolicy.guess(lastSeen: lastSeen?.point, people: everyone.map(\.point)),
                  everyone.allSatisfy({ $0.point == guess || $0.point.distance(to: guess) >= WearerPolicy.apart }) else { break }
            ask(at: now)
            pickUp(guess, among: everyone, now)
        case .resume(let point): pickUp(point, among: everyone, now)
        }
    }

    private func isAnswered(soonAfter now: Double, within seconds: Double = WearerPolicy.resumeWithinSeconds) -> Bool {
        answers.first.map { $0.tVideo - now < seconds } ?? false
    }

    /// Whoever is followed from here on counts only once the player says that it is them.
    private func ask(at now: Double) {
        dropIdleQuestions()
        unsure.append(SessionWork.UnsurePlace(tVideo: now, track: []))
        isGuessing = true
        settle()
    }

    /// It is known again, or guessed, who is followed.
    private func settle() {
        company.isMixedUp = false
        mixedUpAt = nil
    }

    /// Places count only around strokes, so a stretch without one is not worth a question.
    private func dropIdleQuestions() {
        unsure.removeAll { place in
            guard let last = place.track.last?.tVideo else { return true }
            return !strokes.contains { $0 >= place.tVideo && $0 <= last }
        }
    }

    private func pickUp(_ point: Point2, among people: [(box: CGRect, point: Point2)], _ now: Double) {
        settle()
        tracker.reset(to: point, t: now, among: people.map(\.point))
        follow(people, point, now)
    }

    private func follow(_ people: [(box: CGRect, point: Point2)], _ point: Point2, _ now: Double) {
        lastBox = people.first { $0.point == point }?.box
        absentSince = nil
        let doubtful = company.suspicion?.mixedUpSince
        company.saw(people.map(\.point), onHalfOf: point, at: now, isWearerThere: true)
        if company.isMixedUp, let doubtful { forget(from: doubtful) }
        if tracker.isDoubtful, !company.isMixedUp, company.count > 1 || company.suspicion != nil {
            // The next frames tell who is who, or that nobody can.
            records[now] = PositionRecord(tVideo: now, point: nil)
            return
        }
        if company.isMixedUp {
            // The question comes once the two have parted: on this frame the player could not tell them apart either.
            // Somebody missing on this frame may still stand beside the one in sight.
            let since = mixedUpAt ?? now
            mixedUpAt = since
            let isEverybodyThere = company.isComplete(people.map(\.point), onHalfOf: point) || now - since > TennisConfig.trackOthersSeconds
            guard !tracker.isDoubtful, tracker.clearance >= WearerPolicy.apart, isEverybodyThere, !isAnswered(soonAfter: now) else {
                records[now] = PositionRecord(tVideo: now, point: nil)
                return
            }
            ask(at: now)
        }
        lastSeen = (now, point)
        records[now] = PositionRecord(tVideo: now, point: isGuessing ? nil : point)
        if isGuessing { unsure[unsure.count - 1].track.append(PositionRecord(tVideo: now, point: point)) }
    }

    /// Somebody else was there after all, so whoever was followed since then may not be the wearer.
    private func forget(from time: Double) {
        for seen in records.keys where seen >= time { records[seen] = PositionRecord(tVideo: seen, point: nil) }
        if isGuessing { unsure[unsure.count - 1].track.removeAll { $0.tVideo >= time } }
    }

    private func applyAnswers(until now: Double) {
        while let answer = answers.first, answer.tVideo <= now {
            answers.removeFirst()
            lastBox = nil
            isGuessing = false
            settle()
            tracker = PlayerTracker()
            if let position = answer.position {
                tracker.reset(to: position, t: answer.tVideo)
                lastSeen = (answer.tVideo, position)
                absentSince = nil
            } else {
                absentSince = answer.absentUntil ?? answer.tVideo
            }
        }
    }

    /// The phone stood somewhere else before, so where somebody was seen then does not lead to where they are seen now.
    private func startWithNewLines(from validFrom: Double) {
        linesFrom = validFrom
        tracker = PlayerTracker()
        lastBox = nil
        lastFullScan = -.infinity
    }

    private func homography(_ record: CalibrationRecord) -> Homography? {
        if let known = maps[record.validFrom] { return known }
        let map = Homography(m: record.homography)
        maps[record.validFrom] = map
        return map
    }
}
