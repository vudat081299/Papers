@preconcurrency import AVFoundation
import TennisCore

/// The camera and the microphone behind the picture: the lens, the pictures a second, the focus. `CaptureEngine` calls it on its control queue only.
final class CaptureDevices: @unchecked Sendable {
    typealias Receiver = AVCaptureVideoDataOutputSampleBufferDelegate & AVCaptureAudioDataOutputSampleBufferDelegate

    /// Of the film and of every still, see `format(of:)`.
    static let pictureSize = (width: 1920, height: 1080)

    /// Some phones have the lens but film with it at 30 frames a second only.
    static let hasUltraWide = AVCaptureDevice.default(.builtInUltraWideCamera, for: .video, position: .back).flatMap(format(of:)) != nil

    let session = AVCaptureSession()
    let videoOutput = AVCaptureVideoDataOutput()
    private let audioOutput = AVCaptureAudioDataOutput()
    private var device: AVCaptureDevice?
    /// What was asked for last, also before the camera is open.
    private(set) var framesPerSecond = 60
    /// Counts from the next `setFrameRate`.
    var shutter = CaptureOptions().shutter
    /// Where the focus was locked. Nobody promises that it is still there after the camera was off.
    private var lockedLens: Float?

    /// Before the camera opens.
    func deliver(to receiver: Receiver, on queue: DispatchQueue) {
        videoOutput.setSampleBufferDelegate(receiver, queue: queue)
        audioOutput.setSampleBufferDelegate(receiver, queue: queue)
    }

    // MARK: Opening

    func open(_ lens: CameraLens) throws -> AVCaptureDevice {
        guard let camera = AVCaptureDevice.default(lens == .wide ? .builtInWideAngleCamera : .builtInUltraWideCamera, for: .video, position: .back) else { throw CaptureFailure.noCamera }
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
            guard session.canAddOutput(videoOutput), session.canAddOutput(audioOutput) else { throw CaptureFailure.noCamera }
            session.addOutput(videoOutput)
            session.addOutput(audioOutput)
        }
        // Stabilisation moves the picture, which would shift the calibrated lines.
        videoOutput.connection(with: .video)?.preferredVideoStabilizationMode = .off

        try camera.lockForConfiguration()
        defer { camera.unlockForConfiguration() }
        camera.activeFormat = format
        camera.setFrameRate(framesPerSecond, shutter: shutter)
        camera.videoZoomFactor = 1
        Self.setAutomatic(camera)
        lockedLens = nil
        device = camera
        return camera
    }

    private static func format(of camera: AVCaptureDevice) -> AVCaptureDevice.Format? {
        camera.formats.filter { format in
            let size = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
            return Int(size.width) == pictureSize.width && Int(size.height) == pictureSize.height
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

    // MARK: While it runs

    /// `false` when the camera refused.
    func setFrameRate(_ framesPerSecond: Int) -> Bool {
        self.framesPerSecond = framesPerSecond
        guard let device else { return true }
        do {
            try device.lockForConfiguration()
            defer { device.unlockForConfiguration() }
            device.setFrameRate(framesPerSecond, shutter: shutter)
            return true
        } catch {
            Log.fail(.capture, "change to \(framesPerSecond) pictures a second", error)
            return false
        }
    }

    /// 0° or 180°, so a phone lying on either side records an upright picture.
    func setRotation(_ angle: CGFloat) {
        guard let connection = videoOutput.connection(with: .video), connection.isVideoRotationAngleSupported(angle) else { return }
        connection.videoRotationAngle = angle
    }

    /// Focus only: refocusing changes the scale of the picture. Light and colour change over an hour outdoors, so they stay
    /// automatic, within `shutter`. Zoom never moves after `open`.
    /// `position`: where the focus was locked at another time; `nil` where it is now. Returns where it is locked.
    func setLocked(_ locked: Bool, at position: Float?) throws -> Float? {
        guard let camera = device else { throw CaptureFailure.notRunning }
        try camera.lockForConfiguration()
        defer { camera.unlockForConfiguration() }
        guard locked else {
            lockedLens = nil
            Self.setAutomatic(camera)
            return nil
        }
        if let position, camera.isLockingFocusWithCustomLensPositionSupported {
            camera.setFocusModeLocked(lensPosition: position, completionHandler: nil)
            lockedLens = position
        } else {
            if camera.isFocusModeSupported(.locked) { camera.focusMode = .locked }
            lockedLens = camera.lensPosition
        }
        return lockedLens
    }

    /// After every stop of the camera.
    func findFocusAgain() {
        guard let camera = device, let lockedLens, camera.focusMode != .locked || abs(camera.lensPosition - lockedLens) > 0.001 else { return }
        do {
            try camera.lockForConfiguration()
            defer { camera.unlockForConfiguration() }
            if camera.isLockingFocusWithCustomLensPositionSupported {
                camera.setFocusModeLocked(lensPosition: lockedLens, completionHandler: nil)
            } else if camera.isFocusModeSupported(.locked) {
                camera.focusMode = .locked
            }
        } catch {
            Log.fail(.capture, "lock the focus again", error)
        }
    }
}

@MainActor
extension AppSettings {
    /// The chosen one, if this iPhone has it.
    var lens: CameraLens { wideLens && CaptureDevices.hasUltraWide ? .ultraWide : .wide }
    var stand: CourtGuide.Stand { stand(lens) }
}
