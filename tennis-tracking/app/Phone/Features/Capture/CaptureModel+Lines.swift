// Like the model, not part of the tests that run without Apple's frameworks.
import AudioToolbox
import AVFoundation
import TennisCore

/// The court lines, before Start and while filming: marked, taken over from the last time, or no longer true because the phone was moved.
extension CaptureModel {
    /// Those marked last, if the camera is set up as it was then. Only an offer: where the phone stands now, the picture has to tell.
    var rememberedLines: RememberedLines? {
        guard phase == .ready, camera.calibration == nil, let last = app.lines.last, last.fits(cameraNow) else { return nil }
        return last
    }

    private var cameraNow: RememberedLines.Setup {
        RememberedLines.Setup(deviceID: app.settings.deviceID, phoneModel: Device.model, place: stand.place, lens: lens.rawValue,
                              rotation: camera.rotation, imageWidth: CaptureDevices.pictureSize.width, imageHeight: CaptureDevices.pictureSize.height)
    }

    var stand: CourtGuide.Stand { app.settings.stand(lens) }

    /// A still to mark the lines on. `fromLast`: with the lines marked last, and whether the phone seems to stand where it stood then.
    func marking(fromLast: Bool) async -> Marking? {
        moves.rest()
        let last = fromLast ? rememberedLines : nil
        guard let still = await camera.still(focusedAt: last?.lensPosition) else {
            moves.goOn()
            return nil
        }
        let finder = await lineFinder(for: still)
        guard let last else { return Marking(still: still, stand: stand, lines: camera.calibration, finder: finder) }
        var verdict = CameraShift.Verdict.unsure
        if let picture = app.lines.picture.flatMap(CGImage.decoded) { verdict = await PictureMatch.compare(picture, still.image).verdict }
        var old = OldLines(record: last.record, age: Format.ago(Date(timeIntervalSince1970: last.savedAt), now: Date()), verdict: verdict)
        if verdict != .moved, let finder, let lines = Homography(m: last.record.homography) {
            old.check = await Task.detached(priority: .userInitiated) { finder.check(lines) }.value
        }
        return Marking(still: still, stand: stand, old: old, finder: finder)
    }

    /// Measured at 1× only. At 0.5× too the player looks at what it finds before it counts.
    private func lineFinder(for still: Snapshot) async -> CourtLineFinder? {
        guard camera.fieldOfView > 0 else { return nil }
        let focal = CameraLens.focal(angle: camera.fieldOfView, width: Double(still.image.width))
        return await Task.detached(priority: .userInitiated) { still.image.gray.map { CourtLineFinder(picture: $0, focal: focal) } }.value
    }

    /// `still`: the picture they were marked on, or seen to fit.
    func useCalibration(_ record: CalibrationRecord, on still: Snapshot) async {
        camera.use(record, on: still.image, from: stand)
        await remember(record, still)
        if phase == .ready { moves.wake() }
        // The film may end while they are being marked: from the Watch, or by itself. They still belong to it.
        while phase == .finishing { try? await Task.sleep(for: .milliseconds(200)) }
        if case .finished(let last) = phase { return await addLines(record, to: currentID(of: last)) }
        guard isRecording, let id = recording?.info.sessionID else { return }
        do {
            if let from = await moves.mark(on: still) {
                try await app.repository.forgetLines(from: from, settled: still.time, because: CalibrationRecord.moved, session: id)
            }
            try await app.repository.recalibrate(record, session: id)
        } catch {
            failedToSave(error)
        }
        push(stored: true)
    }

    private func addLines(_ record: CalibrationRecord, to id: String) async {
        do {
            try await app.analysis.whilePaused(id) { try await app.repository.recalibrate(record, session: id) }
        } catch {
            failedToSave(error)
        }
    }

    private func failedToSave(_ error: Error) {
        Log.fail(.session, "write a calibration", error)
        self.error = "Chưa lưu được lần đánh dấu vạch sân này."
    }

    private func remember(_ record: CalibrationRecord, _ still: Snapshot) async {
        let lines = RememberedLines(record: record, setup: cameraNow, lensPosition: camera.lensPosition, savedAt: Date().timeIntervalSince1970)
        app.lines.save(lines, picture: await Task.detached { still.image.jpeg }.value)
    }

    /// "Vạch vẫn khớp": the alarm was false, or the pictures could not tell.
    func keepLines() async {
        guard isRecording, let id = recording?.info.sessionID else { return }
        do {
            if moves.isMoved { try await app.repository.keepLines(at: engine.now(), session: id) }
        } catch {
            Log.fail(.session, "keep the lines", error)
            return self.error = "Chưa lưu được. Hãy bấm lại."
        }
        // Where a ball may fly counts again, see `noteMove`.
        engine.use(camera.calibration)
        await moves.trustPlace()
        push(stored: true)
    }

    /// The phone stands somewhere else, so places stay empty instead of wrong until the player says where the lines are.
    func noteMove(from: Double, settled: Double) async {
        guard let id = recording?.info.sessionID else { return }
        Log.note(.session, "the phone was moved")
        // Where the court was in the old picture says nothing, so balls are looked for again once it is known.
        engine.use(nil)
        do {
            try await app.repository.forgetLines(from: from, settled: settled, because: CalibrationRecord.moved, session: id)
        } catch {
            Log.fail(.session, "note that the phone was moved", error)
            self.error = "Máy đã bị xê dịch, chỗ đứng từ lúc này có thể sai."
        }
        guard isRecording else { return }
        // Soft, and without shaking the phone once more.
        AudioServicesPlaySystemSound(1007)
        push(stored: true)
    }
}
