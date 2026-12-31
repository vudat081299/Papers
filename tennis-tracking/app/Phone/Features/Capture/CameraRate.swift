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
        // As short as it can be under lamps: on 50 Hz mains they go bright and dark every 1/100 s, and a picture that catches only a part of that
        // flickers. Longer would blur the arm. By daylight the camera itself stays far below. A new rate must not undo it.
        let longest = CMTime(value: 1, timescale: 100)
        if activeFormat.minExposureDuration <= longest, longest <= activeFormat.maxExposureDuration { activeMaxExposureDuration = longest }
    }
}
