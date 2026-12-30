// Like the model, not part of the tests that run without Apple's frameworks.
import AVFoundation
import TennisCore

/// The film of one session on disk: opened at Start, also for a session that already has one, and closed at Stop.
@MainActor
struct FilmFile {
    struct Closed {
        /// At least one picture was filmed.
        let hasFilmed: Bool
        let dropped: Int
        /// Unix time of the Stop.
        let stoppedAt: Double
        /// What the player should know about the film.
        let notes: [String]
    }

    /// What the player chose before Start.
    struct Plan {
        let device: DeviceInfo
        let options: CaptureOptions
        let withoutWatch: Bool
    }

    /// The court lines at the start of this film.
    enum Lines {
        case marked(CalibrationRecord)
        /// Those the session has, if any: the phone still stands where it stood.
        case same
        /// The phone may have been put down anew, so the lines of the session hold no longer. The player marks them again, now or later on the video.
        case unknown
    }

    let engine: CaptureEngine
    let repository: SessionRepository

    /// `isKnown`: the session is already on this phone and gets one film more. The analysis must not work on it meanwhile.
    func open(_ info: SessionInfo, isKnown: Bool, lines: Lines, plan: Plan) async throws -> FilmRecord {
        do {
            if isKnown {
                // First of all: a film that waits to replace the old one can name the number the new part gets as one to delete.
                try await repository.useShortFilm(info.sessionID)
                // The app may have been closed without closing the film. After a proper Stop the times are right as they are.
                if try await repository.work(info.sessionID).recordingOpen {
                    await VideoParts.repair(in: repository.folder(info.sessionID), seconds: MovieRecorder.playableSeconds)
                }
            } else {
                try await repository.create(info)
            }
            Log.file.follow(repository.folder(info.sessionID))
            return try await run(info.sessionID, lines, plan)
        } catch {
            if isKnown {
                try? await repository.updateWork(info.sessionID) { $0.recordingOpen = false }
            } else {
                try? await repository.delete(info.sessionID)
            }
            throw error
        }
    }

    /// Every film of a session is on the clock of its first one.
    private func run(_ id: String, _ lines: Lines, _ plan: Plan) async throws -> FilmRecord {
        let (unix, uptime) = (Date().timeIntervalSince1970, CaptureEngine.hostTime())
        let clock = try await repository.work(id).clock ?? ClockAnchor(unix: unix, uptime: uptime)
        let shift = clock.shift(unix: unix, uptime: uptime)
        let start = uptime + shift
        switch lines {
        case .marked(var record):
            // Drawn before Start, so its time does not know yet what the clock has missed.
            record.validFrom += shift
            try await repository.appendCalibration(record, session: id)
        case .unknown: try await repository.forgetLines(from: start, session: id)
        case .same: break
        }
        try await repository.updateWork(id) {
            $0.recordingOpen = true
            $0.stoppedAt = nil
            $0.stopReason = nil
            // There will be one part more, so whatever kept the others apart is looked at anew.
            $0.joinRefused = nil
            $0.clock = clock
        }
        let new = FilmRecord(device: plan.device, keeps: plan.options.keeps, fromT: start, toT: start, withoutWatch: plan.withoutWatch ? true : nil,
                             options: plan.options)
        let film = try await repository.openFilm(new, session: id)
        try await engine.startRecording(in: repository.folder(id), clock: clock, shift: shift, options: film.options ?? plan.options)
        return film
    }

    /// `dropped`: the count so far, for a film that does not close.
    func close(dropped: Int, hasWatch: Bool) async -> Closed {
        let stoppedAt = Date().timeIntervalSince1970
        do {
            let result = try await engine.stopRecording()
            var notes: [String] = []
            if result.frames == 0 { notes.append("Lần quay này không có hình nào." + (hasWatch ? " Số đo của Watch vẫn còn nếu Watch đã ghi." : "")) }
            if !result.isWhole { notes.append("Video bị ngắt nên có thể thiếu vài giây cuối.") }
            return Closed(hasFilmed: result.frames > 0, dropped: result.dropped, stoppedAt: stoppedAt, notes: notes)
        } catch {
            Log.fail(.writer, "close the film", error)
            return Closed(hasFilmed: false, dropped: dropped, stoppedAt: stoppedAt, notes: ["Video không đóng được bình thường. Phần đã lưu có thể vẫn dùng được."])
        }
    }

    /// Now and then while filming, and at every pause, for the case that the app is closed: a rest at the end leaves no picture to tell how long it was.
    func noteTime(_ id: String, _ hold: FilmingHold) async {
        let end = hold.end(at: engine.now())
        do { try await repository.extendFilm(id, to: end.toT, pausedS: end.pausedS) } catch { Log.fail(.session, "note how long the film is", error) }
    }

    func noteEnd(of id: String, _ closed: Closed, note: String?) async {
        do {
            try await repository.updateWork(id) {
                $0.recordingOpen = false
                $0.stoppedAt = closed.stoppedAt
                $0.droppedFrames = closed.dropped
                $0.stopReason = note
            }
        } catch {
            Log.fail(.session, "note that the session is over", error)
        }
    }
}
