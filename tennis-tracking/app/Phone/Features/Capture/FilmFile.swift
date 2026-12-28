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
        /// What the player should know about the film.
        let notes: [String]
    }

    let engine: CaptureEngine
    let repository: SessionRepository

    /// `isKnown`: the session is already on this phone and gets one film more.
    func open(_ info: SessionInfo, isKnown: Bool, calibration: CalibrationRecord?) async throws {
        do {
            if isKnown {
                // The app may have been closed without closing the film.
                _ = await VideoParts.repair(in: repository.folder(info.sessionID), seconds: MovieRecorder.playableSeconds)
            } else {
                try await repository.create(info)
            }
            Log.file.follow(repository.folder(info.sessionID))
            try await run(info.sessionID, calibration)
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
    private func run(_ id: String, _ calibration: CalibrationRecord?) async throws {
        let (unix, uptime) = (Date().timeIntervalSince1970, CaptureEngine.hostTime())
        let clock = try await repository.work(id).clock ?? ClockAnchor(unix: unix, uptime: uptime)
        let shift = clock.shift(unix: unix, uptime: uptime)
        if var calibration {
            // Drawn before Start, so its time does not know yet what the clock has missed.
            calibration.validFrom += shift
            try await repository.appendCalibration(calibration, session: id)
        }
        try await repository.updateWork(id) {
            $0.recordingOpen = true
            $0.stopReason = nil
            $0.clock = clock
        }
        try await engine.startRecording(in: repository.folder(id), clock: clock, shift: shift)
    }

    /// `dropped`: the count so far, for a film that does not close.
    func close(dropped: Int) async -> Closed {
        do {
            let result = try await engine.stopRecording()
            var notes: [String] = []
            if result.frames == 0 { notes.append("Lần quay này không có hình nào. Số đo của Watch vẫn còn nếu Watch đã ghi.") }
            if !result.isWhole { notes.append("Video bị ngắt nên có thể thiếu vài giây cuối.") }
            if result.parts > 1 { notes.append(VideoParts.note(result.parts)) }
            return Closed(hasFilmed: result.frames > 0, dropped: result.dropped, notes: notes)
        } catch {
            Log.fail(.writer, "close the film", error)
            return Closed(hasFilmed: false, dropped: dropped, notes: ["Video không đóng được bình thường. Phần đã lưu có thể vẫn dùng được."])
        }
    }

    func noteEnd(of id: String, dropped: Int, note: String?) async {
        do {
            try await repository.updateWork(id) {
                $0.recordingOpen = false
                $0.droppedFrames = dropped
                $0.stopReason = note
            }
        } catch {
            Log.fail(.session, "note that the session is over", error)
        }
    }
}
