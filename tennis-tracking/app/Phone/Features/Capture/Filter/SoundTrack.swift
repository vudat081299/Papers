import AVFoundation

/// The sound of a film being written, with silence where there is none.
struct SoundTrack {
    enum Answer { case taken, busy, refused }

    private let input: AVAssetWriterInput
    private var line: SoundLine

    /// `start`: host time of the first picture.
    init(_ input: AVAssetWriterInput, from start: Double) {
        self.input = input
        line = SoundLine(from: start)
    }

    /// `busy`: ask again later, or leave this sound out; silence takes its place.
    mutating func append(_ sample: CMSampleBuffer) -> Answer {
        let time = CMSampleBufferGetPresentationTimeStamp(sample).seconds
        guard let rate = SoundPiece.rate(sample) else { return .refused }
        while true {
            guard input.isReadyForMoreMediaData else { return .busy }
            let silent = line.silence(before: time, rate: rate)
            guard silent > 0 else { break }
            guard let piece = SoundPiece.silence(silent, like: sample, at: line.end), input.append(piece) else { return .refused }
            line.add(from: line.end, count: silent, rate: rate)
        }
        guard input.append(sample) else { return .refused }
        line.add(from: time, count: CMSampleBufferGetNumSamples(sample), rate: rate)
        return .taken
    }

    func end() { input.markAsFinished() }
}
