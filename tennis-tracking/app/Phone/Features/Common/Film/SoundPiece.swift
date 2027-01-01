import AVFoundation

/// One buffer of uncompressed sound.
enum SoundPiece {
    /// The first channel as −1…1; `nil` for a format the app does not know.
    static func values(_ sample: CMSampleBuffer) -> (values: [Float], rate: Double)? {
        guard let sound = layout(sample), sound.mFormatID == kAudioFormatLinearPCM, sound.mFormatFlags & kAudioFormatFlagIsBigEndian == 0, let bytes = bytes(sample) else { return nil }
        // Channels follow one another when they are not mixed sample by sample.
        let step = sound.mFormatFlags & kAudioFormatFlagIsNonInterleaved == 0 ? max(1, Int(sound.mChannelsPerFrame)) : 1
        let count = CMSampleBufferGetNumSamples(sample)
        let isFloat = sound.mFormatFlags & kAudioFormatFlagIsFloat != 0
        switch (isFloat, sound.mBitsPerChannel) {
        case (true, 32): return (read(bytes, count, step) { (value: Float) in value }, sound.mSampleRate)
        case (false, 16): return (read(bytes, count, step) { (value: Int16) in Float(value) / 32_768 }, sound.mSampleRate)
        default: return nil
        }
    }

    /// The buffers of the microphone are lent and must go back soon; this one may wait.
    static func copy(_ sample: CMSampleBuffer) -> CMSampleBuffer? {
        guard let format = CMSampleBufferGetFormatDescription(sample), let bytes = bytes(sample) else { return nil }
        return make(bytes, count: CMSampleBufferGetNumSamples(sample), format: format, at: CMSampleBufferGetPresentationTimeStamp(sample))
    }

    static func rate(_ sample: CMSampleBuffer) -> Double? { layout(sample)?.mSampleRate }

    static func silence(_ count: Int, like sample: CMSampleBuffer, at time: Double) -> CMSampleBuffer? {
        guard let format = CMSampleBufferGetFormatDescription(sample), let sound = layout(sample) else { return nil }
        // Channels that are not mixed sample by sample count their bytes one by one.
        let channels = sound.mFormatFlags & kAudioFormatFlagIsNonInterleaved == 0 ? 1 : Int(sound.mChannelsPerFrame)
        return make([UInt8](repeating: 0, count: count * Int(sound.mBytesPerFrame) * channels), count: count, format: format,
                    at: CMTime(seconds: time, preferredTimescale: 1_000_000_000))
    }

    private static func layout(_ sample: CMSampleBuffer) -> AudioStreamBasicDescription? {
        CMSampleBufferGetFormatDescription(sample).flatMap { CMAudioFormatDescriptionGetStreamBasicDescription($0)?.pointee }
    }

    static func make(_ bytes: [UInt8], count: Int, format: CMFormatDescription, at time: CMTime) -> CMSampleBuffer? {
        var block: CMBlockBuffer?
        guard CMBlockBufferCreateWithMemoryBlock(allocator: kCFAllocatorDefault, memoryBlock: nil, blockLength: bytes.count, blockAllocator: nil,
                                                 customBlockSource: nil, offsetToData: 0, dataLength: bytes.count, flags: kCMBlockBufferAssureMemoryNowFlag,
                                                 blockBufferOut: &block) == kCMBlockBufferNoErr, let block,
              CMBlockBufferReplaceDataBytes(with: bytes, blockBuffer: block, offsetIntoDestination: 0, dataLength: bytes.count) == kCMBlockBufferNoErr
        else { return nil }
        var sample: CMSampleBuffer?
        guard CMAudioSampleBufferCreateReadyWithPacketDescriptions(allocator: kCFAllocatorDefault, dataBuffer: block, formatDescription: format,
                                                                   sampleCount: count, presentationTimeStamp: time, packetDescriptions: nil,
                                                                   sampleBufferOut: &sample) == noErr else { return nil }
        return sample
    }

    private static func bytes(_ sample: CMSampleBuffer) -> [UInt8]? {
        guard let block = CMSampleBufferGetDataBuffer(sample) else { return nil }
        var bytes = [UInt8](repeating: 0, count: CMBlockBufferGetDataLength(block))
        guard !bytes.isEmpty, CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: bytes.count, destination: &bytes) == kCMBlockBufferNoErr else { return nil }
        return bytes
    }

    private static func read<Value>(_ bytes: [UInt8], _ count: Int, _ step: Int, _ scale: (Value) -> Float) -> [Float] {
        bytes.withUnsafeBytes { raw in
            let values = raw.bindMemory(to: Value.self)
            return stride(from: 0, to: min(count * step, values.count), by: step).map { scale(values[$0]) }
        }
    }
}
