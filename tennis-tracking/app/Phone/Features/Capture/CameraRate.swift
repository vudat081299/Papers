import AVFoundation

extension AVCaptureDevice {
    /// Also while the session runs. Call it between `lockForConfiguration` and `unlockForConfiguration`. A camera that cannot do it takes the nearest rate it can.
    func setFrameRate(_ framesPerSecond: Int) {
        let wanted = CMTime(value: 1, timescale: CMTimeScale(framesPerSecond))
        let possible = activeFormat.videoSupportedFrameRateRanges.map { min(max(wanted, $0.minFrameDuration), $0.maxFrameDuration) }
        guard let duration = possible.min(by: { abs(($0 - wanted).seconds) < abs(($1 - wanted).seconds) }) else { return }
        // The shortest duration may never be longer than the longest one, not even in between.
        if duration > activeVideoMaxFrameDuration {
            activeVideoMaxFrameDuration = duration
            activeVideoMinFrameDuration = duration
        } else {
            activeVideoMinFrameDuration = duration
            activeVideoMaxFrameDuration = duration
        }
        // A short exposure keeps the arm sharp; the camera raises the gain when there is less light. A new rate must not undo it.
        let shortest = CMTime(value: 1, timescale: 240)
        if activeFormat.minExposureDuration <= shortest, shortest <= activeFormat.maxExposureDuration { activeMaxExposureDuration = shortest }
    }
}
