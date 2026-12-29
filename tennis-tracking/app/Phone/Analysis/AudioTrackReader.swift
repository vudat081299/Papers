@preconcurrency import AVFoundation
import TennisCore

/// Claps and hits in the sound of the video, read in overlapping minutes so two hours never sit in memory.
struct AudioTrackReader {
    static let sampleRate = 16_000.0
    private static let windowSeconds = 60.0
    /// Longer than a whole clap group, so one that crosses a boundary is complete in the next window.
    private static let overlapSeconds = 4.0

    struct Sounds: Sendable {
        var claps: [[Double]] = []
        var hits: [Double] = []
    }

    /// `startTime` is the host time of movie time zero. `holes`: movie times without pictures. Silence there says nothing about the court,
    /// and would make every breath of wind after it sound like a ball.
    static func sounds(in url: URL, startTime: Double, holes: [ClosedRange<Double>] = [], progress: (Double) -> Void) async throws -> Sounds {
        let asset = AVURLAsset(url: url)
        guard let track = try await asset.loadTracks(withMediaType: .audio).first else { return Sounds() }
        let duration = try await asset.load(.duration).seconds
        let reader = try AVAssetReader(asset: asset)
        let output = AVAssetReaderTrackOutput(track: track, outputSettings: [
            AVFormatIDKey: kAudioFormatLinearPCM,
            AVSampleRateKey: sampleRate,
            AVNumberOfChannelsKey: 1,
            AVLinearPCMBitDepthKey: 32,
            AVLinearPCMIsFloatKey: true,
            AVLinearPCMIsBigEndianKey: false,
            AVLinearPCMIsNonInterleaved: false,
        ])
        reader.add(output)
        guard reader.startReading() else { throw reader.error ?? CocoaError(.fileReadCorruptFile) }
        defer { reader.cancelReading() }

        var sounds = Sounds()
        var window: [Float] = []
        var windowStart = 0.0
        var hole = 0
        let full = Int(windowSeconds * sampleRate)
        let overlap = Int(overlapSeconds * sampleRate)

        func flush() {
            let start = startTime + windowStart
            sounds.claps += ClapFinder.audio(samples: window, sampleRate: sampleRate, startTime: start)
            sounds.hits += ClapFinder.onsets(samples: window, sampleRate: sampleRate, startTime: start)
        }

        while let sample = output.copyNextSampleBuffer() {
            try Task.checkCancellation()
            guard let block = CMSampleBufferGetDataBuffer(sample) else { continue }
            let count = CMBlockBufferGetDataLength(block) / MemoryLayout<Float>.size
            guard count > 0 else { continue }
            let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
            let middle = time + Double(count) / sampleRate / 2
            while hole < holes.count, holes[hole].upperBound < middle { hole += 1 }
            if hole < holes.count, holes[hole].contains(middle) { continue }
            let expected = windowStart + Double(window.count) / sampleRate
            let gap = window.isEmpty ? 0 : time - expected
            if gap > overlapSeconds {
                flush()
                window = []
            } else if gap > 0.002 {
                // A hole in the sound stays a hole in time; closing it would shift every later clap.
                window += [Float](repeating: 0, count: Int((gap * sampleRate).rounded()))
            }
            // Anchored to the newest buffer, so rounding never adds up over two hours.
            windowStart = time - Double(window.count) / sampleRate
            var values = [Float](repeating: 0, count: count)
            let status = values.withUnsafeMutableBytes { bytes in
                CMBlockBufferCopyDataBytes(block, atOffset: 0, dataLength: bytes.count, destination: bytes.baseAddress!)
            }
            guard status == kCMBlockBufferNoErr else { continue }
            window += values
            if window.count >= full {
                flush()
                let removed = window.count - overlap
                window.removeFirst(removed)
                windowStart += Double(removed) / sampleRate
                if duration > 0 { progress(min(1, windowStart / duration)) }
            }
        }
        if reader.status == .failed { throw reader.error ?? CocoaError(.fileReadCorruptFile) }
        flush()
        sounds.claps = ClapPairing.merged(sounds.claps)
        sounds.hits = sounds.hits.sorted().reduce(into: []) { result, time in
            if let last = result.last, time - last < 0.2 { return }
            result.append(time)
        }
        return sounds
    }
}
