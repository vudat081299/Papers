@preconcurrency import AVFoundation
import CoreImage

struct Snapshot: @unchecked Sendable {
    let image: CGImage
    /// Host time of the frame, the clock of `frames.tfrm`.
    let time: Double
}

enum CaptureFailure: Error, Equatable {
    case noCamera, noMicrophone, noFormat, notRunning

    var message: String {
        switch self {
        case .noCamera: return "Không mở được camera sau của máy."
        case .noMicrophone: return "Không mở được micro. App cần tiếng vỗ tay để khớp giờ với Watch."
        case .noFormat: return "Camera này không quay được 1080p, 60 hình/giây."
        case .notRunning: return "Camera chưa sẵn sàng. Hãy đợi vài giây rồi thử lại."
        }
    }
}

/// Camera and microphone. Set-up runs on `control`, everything that touches frames on `media`;
/// each stored property belongs to one of the two queues.
final class CaptureEngine: NSObject, @unchecked Sendable {
    enum Event: Sendable {
        case dropped(Int)
        case interrupted
        case interruptionEnded
        case failed(String)
    }

    enum Lens: Sendable {
        case wide, ultraWide
        var type: AVCaptureDevice.DeviceType { self == .wide ? .builtInWideAngleCamera : .builtInUltraWideCamera }
        static var hasUltraWide: Bool { AVCaptureDevice.default(.builtInUltraWideCamera, for: .video, position: .back) != nil }
    }

    let session = AVCaptureSession()
    private let control = DispatchQueue(label: "capture.control")
    private let media = DispatchQueue(label: "capture.media", qos: .userInitiated)
    private let videoOutput = AVCaptureVideoDataOutput()
    private let audioOutput = AVCaptureAudioDataOutput()
    private let onEvent: @Sendable (Event) -> Void
    private let pictures = CIContext(options: [.cacheIntermediates: false])

    // control
    private var device: AVCaptureDevice?
    private var observers: [NSObjectProtocol] = []

    // media
    private var recorder: MovieRecorder?
    private var waiting: [CheckedContinuation<Snapshot, Error>] = []

    init(onEvent: @escaping @Sendable (Event) -> Void) {
        self.onEvent = onEvent
        super.init()
        let center = NotificationCenter.default
        observers = [
            center.addObserver(forName: AVCaptureSession.wasInterruptedNotification, object: session, queue: nil) { _ in onEvent(.interrupted) },
            center.addObserver(forName: AVCaptureSession.interruptionEndedNotification, object: session, queue: nil) { _ in onEvent(.interruptionEnded) },
            center.addObserver(forName: AVCaptureSession.runtimeErrorNotification, object: session, queue: nil) { note in
                let error = note.userInfo?[AVCaptureSessionErrorKey] as? Error
                onEvent(.failed(error?.localizedDescription ?? "Camera dừng đột ngột."))
            },
        ]
    }

    deinit { observers.forEach(NotificationCenter.default.removeObserver) }

    // MARK: Set-up

    func configure(lens: Lens) async throws -> AVCaptureDevice {
        try await onControl { try self.setUp(lens: lens) }
    }

    func run() async {
        await withCheckedContinuation { continuation in
            control.async {
                if !self.session.isRunning { self.session.startRunning() }
                continuation.resume()
            }
        }
    }

    func halt() {
        control.async { if self.session.isRunning { self.session.stopRunning() } }
        media.async { self.failSnapshots() }
    }

    private func setUp(lens: Lens) throws -> AVCaptureDevice {
        guard let camera = AVCaptureDevice.default(lens.type, for: .video, position: .back) else { throw CaptureFailure.noCamera }
        guard let microphone = AVCaptureDevice.default(for: .audio) else { throw CaptureFailure.noMicrophone }
        guard let format = Self.format(of: camera) else { throw CaptureFailure.noFormat }
        session.beginConfiguration()
        defer { session.commitConfiguration() }
        session.sessionPreset = .inputPriority
        session.automaticallyConfiguresCaptureDeviceForWideColor = false
        session.inputs.forEach(session.removeInput)
        let cameraInput = try AVCaptureDeviceInput(device: camera)
        let microphoneInput = try AVCaptureDeviceInput(device: microphone)
        guard session.canAddInput(cameraInput) else { throw CaptureFailure.noCamera }
        session.addInput(cameraInput)
        guard session.canAddInput(microphoneInput) else { throw CaptureFailure.noMicrophone }
        session.addInput(microphoneInput)
        if session.outputs.isEmpty {
            videoOutput.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange]
            videoOutput.alwaysDiscardsLateVideoFrames = false
            videoOutput.setSampleBufferDelegate(self, queue: media)
            audioOutput.setSampleBufferDelegate(self, queue: media)
            guard session.canAddOutput(videoOutput), session.canAddOutput(audioOutput) else { throw CaptureFailure.noCamera }
            session.addOutput(videoOutput)
            session.addOutput(audioOutput)
        }
        // Stabilisation moves the picture, which would shift the calibrated lines.
        videoOutput.connection(with: .video)?.preferredVideoStabilizationMode = .off

        try camera.lockForConfiguration()
        defer { camera.unlockForConfiguration() }
        camera.activeFormat = format
        camera.activeVideoMinFrameDuration = CMTime(value: 1, timescale: 60)
        camera.activeVideoMaxFrameDuration = CMTime(value: 1, timescale: 60)
        camera.videoZoomFactor = 1
        // A short exposure keeps the arm sharp; the camera raises the gain when there is less light.
        let shortest = CMTime(value: 1, timescale: 240)
        if format.minExposureDuration <= shortest, shortest <= format.maxExposureDuration { camera.activeMaxExposureDuration = shortest }
        Self.setAutomatic(camera)
        device = camera
        return camera
    }

    private static func format(of camera: AVCaptureDevice) -> AVCaptureDevice.Format? {
        camera.formats.filter { format in
            let size = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
            return size.width == 1920 && size.height == 1080
                && CMFormatDescriptionGetMediaSubType(format.formatDescription) == kCVPixelFormatType_420YpCbCr8BiPlanarVideoRange
                && format.videoSupportedFrameRateRanges.contains { $0.minFrameRate <= 60 && $0.maxFrameRate >= 60 }
        }
        // Formats made for slow motion read fewer pixels and see a narrower field.
        .max { a, b in
            if a.videoFieldOfView != b.videoFieldOfView { return a.videoFieldOfView < b.videoFieldOfView }
            return fastest(a) > fastest(b)
        }
    }

    private static func fastest(_ format: AVCaptureDevice.Format) -> Double {
        format.videoSupportedFrameRateRanges.map(\.maxFrameRate).max() ?? 0
    }

    private static func setAutomatic(_ camera: AVCaptureDevice) {
        if camera.isFocusModeSupported(.continuousAutoFocus) { camera.focusMode = .continuousAutoFocus }
        if camera.isExposureModeSupported(.continuousAutoExposure) { camera.exposureMode = .continuousAutoExposure }
        if camera.isWhiteBalanceModeSupported(.continuousAutoWhiteBalance) { camera.whiteBalanceMode = .continuousAutoWhiteBalance }
    }

    /// Focus, exposure and white balance stay as they are now. Zoom never moves after `configure`.
    func setLocked(_ locked: Bool) async throws {
        try await onControl {
            guard let camera = self.device else { throw CaptureFailure.notRunning }
            try camera.lockForConfiguration()
            defer { camera.unlockForConfiguration() }
            guard locked else { return Self.setAutomatic(camera) }
            if camera.isFocusModeSupported(.locked) { camera.focusMode = .locked }
            if camera.isExposureModeSupported(.locked) { camera.exposureMode = .locked }
            if camera.isWhiteBalanceModeSupported(.locked) { camera.whiteBalanceMode = .locked }
        }
    }

    /// 0° or 180°, so a phone lying on either side records an upright picture.
    func setRotation(_ angle: CGFloat) {
        control.async {
            guard let connection = self.videoOutput.connection(with: .video), connection.isVideoRotationAngleSupported(angle) else { return }
            connection.videoRotationAngle = angle
        }
    }

    private func onControl<T>(_ work: @escaping () throws -> T) async throws -> T {
        try await withCheckedThrowingContinuation { continuation in
            control.async { continuation.resume(with: Result(catching: work)) }
        }
    }

    // MARK: Recording

    func snapshot() async throws -> Snapshot {
        guard session.isRunning else { throw CaptureFailure.notRunning }
        return try await withCheckedThrowingContinuation { continuation in
            media.async { self.waiting.append(continuation) }
        }
    }

    func startRecording(in folder: URL) async throws {
        try await withCheckedThrowingContinuation { (continuation: CheckedContinuation<Void, Error>) in
            media.async {
                continuation.resume(with: Result { self.recorder = try MovieRecorder(folder: folder) })
            }
        }
    }

    func stopRecording() async throws -> RecordingResult {
        try await withCheckedThrowingContinuation { continuation in
            media.async {
                guard let recorder = self.recorder else { return continuation.resume(throwing: CaptureFailure.notRunning) }
                self.recorder = nil
                recorder.finish { continuation.resume(with: $0) }
            }
        }
    }

    /// Without frames a waiting snapshot would never be answered.
    func cancelSnapshots() { media.async { self.failSnapshots() } }

    private func failSnapshots() {
        waiting.forEach { $0.resume(throwing: CaptureFailure.notRunning) }
        waiting = []
    }

    private func answerSnapshots(_ sample: CMSampleBuffer) {
        guard !waiting.isEmpty, let pixels = CMSampleBufferGetImageBuffer(sample) else { return }
        let image = CIImage(cvPixelBuffer: pixels)
        guard let picture = pictures.createCGImage(image, from: image.extent) else { return }
        let snapshot = Snapshot(image: picture, time: CMSampleBufferGetPresentationTimeStamp(sample).seconds)
        waiting.forEach { $0.resume(returning: snapshot) }
        waiting = []
    }

    /// Capture times follow the session's clock, which may be the microphone's. Files use the host clock.
    private func onHostClock(_ sample: CMSampleBuffer) -> CMSampleBuffer? {
        let host = CMClockGetHostTimeClock()
        guard let clock = session.synchronizationClock, !CFEqual(clock, host) else { return sample }
        var count: CMItemCount = 0
        // Only asks for the count, so an "array too small" status is expected here.
        _ = CMSampleBufferGetSampleTimingInfoArray(sample, entryCount: 0, arrayToFill: nil, entriesNeededOut: &count)
        guard count > 0 else { return nil }
        var timing = [CMSampleTimingInfo](repeating: .invalid, count: count)
        guard CMSampleBufferGetSampleTimingInfoArray(sample, entryCount: count, arrayToFill: &timing, entriesNeededOut: nil) == noErr else { return nil }
        for index in timing.indices {
            timing[index].presentationTimeStamp = CMSyncConvertTime(timing[index].presentationTimeStamp, from: clock, to: host)
            timing[index].decodeTimeStamp = .invalid
        }
        var copy: CMSampleBuffer?
        guard CMSampleBufferCreateCopyWithNewTiming(allocator: kCFAllocatorDefault, sampleBuffer: sample, sampleTimingEntryCount: count,
                                                    sampleTimingArray: &timing, sampleBufferOut: &copy) == noErr else { return nil }
        return copy
    }
}

extension CaptureEngine: AVCaptureVideoDataOutputSampleBufferDelegate, AVCaptureAudioDataOutputSampleBufferDelegate {
    func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard recorder != nil || !waiting.isEmpty, let sample = onHostClock(sampleBuffer) else { return }
        do {
            if output === videoOutput {
                answerSnapshots(sample)
                let before = recorder?.dropped ?? 0
                try recorder?.append(video: sample)
                if let after = recorder?.dropped, after != before { onEvent(.dropped(after)) }
            } else {
                try recorder?.append(audio: sample)
            }
        } catch {
            // The model stops the recording; closing what is written so far is still worth trying.
            onEvent(.failed(error.localizedDescription))
        }
    }

    func captureOutput(_ output: AVCaptureOutput, didDrop sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
        guard output === videoOutput, let recorder else { return }
        recorder.countDropped()
        onEvent(.dropped(recorder.dropped))
    }
}
