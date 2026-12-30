import AVFoundation

/// The clock of every time in a film: that of the phone, which stands still while the phone sleeps. `shift` is what it has missed.
enum HostClock {
    static var now: Double { CMClockGetTime(CMClockGetHostTimeClock()).seconds }

    /// Capture times follow the session's `clock`, which may be the microphone's.
    static func sample(_ sample: CMSampleBuffer, from clock: CMClock?, shift: Double) -> CMSampleBuffer? {
        let host = CMClockGetHostTimeClock()
        let clock = clock ?? host
        if CFEqual(clock, host), shift == 0 { return sample }
        var count: CMItemCount = 0
        // Only asks for the count, so an "array too small" status is expected here.
        _ = CMSampleBufferGetSampleTimingInfoArray(sample, entryCount: 0, arrayToFill: nil, entriesNeededOut: &count)
        guard count > 0 else { return nil }
        var timing = [CMSampleTimingInfo](repeating: .invalid, count: count)
        guard CMSampleBufferGetSampleTimingInfoArray(sample, entryCount: count, arrayToFill: &timing, entriesNeededOut: nil) == noErr else { return nil }
        for index in timing.indices {
            let time = CMSyncConvertTime(timing[index].presentationTimeStamp, from: clock, to: host)
            timing[index].presentationTimeStamp = shift == 0 ? time : CMTimeAdd(time, CMTime(seconds: shift, preferredTimescale: 90_000))
            timing[index].decodeTimeStamp = .invalid
        }
        var copy: CMSampleBuffer?
        guard CMSampleBufferCreateCopyWithNewTiming(allocator: kCFAllocatorDefault, sampleBuffer: sample, sampleTimingEntryCount: count,
                                                    sampleTimingArray: &timing, sampleBufferOut: &copy) == noErr else { return nil }
        return copy
    }
}
