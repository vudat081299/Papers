import AVFoundation

extension AVCaptureDevice {
    /// Also while the session runs. Call it between `lockForConfiguration` and `unlockForConfiguration`. A camera that cannot do it takes the nearest rate it can.
    /// `shutter`: see `CaptureOptions`.
    func setFrameRate(_ framesPerSecond: Int, shutter: Int) {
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
        // Every time: a new rate must not undo it.
        let longest = CMTime(value: 1, timescale: CMTimeScale(shutter))
        if activeFormat.minExposureDuration <= longest, longest <= activeFormat.maxExposureDuration { activeMaxExposureDuration = longest }
    }
}
