@preconcurrency import AVFoundation
import SoundAnalysis

/// Asks the classifier that comes with iOS whether a sound is tennis. How well it tells one hit from another bang is not measured.
final class SoundJudge: @unchecked Sendable {
    private static let tennis = "playing_tennis"
    private static let windowS = 1.0

    private let queue = DispatchQueue(label: "capture.judge", qos: .utility)
    // queue
    private lazy var request: SNClassifySoundRequest? = {
        do {
            let request = try SNClassifySoundRequest(classifierIdentifier: .version1)
            guard request.knownClassifications.contains(Self.tennis) else { return nil }
            request.windowDuration = CMTime(seconds: Self.windowS, preferredTimescale: 48_000)
            return request
        } catch {
            Log.fail(.capture, "open the sound classifier", error)
            return nil
        }
    }()
    /// They have to outlive their work, and nobody else holds them.
    private var hearings: Set<Hearing> = []

    /// Answers with 0…1 on a queue of its own, or with `nil` when it cannot tell.
    func judge(_ samples: [Float], rate: Double, then: @escaping @Sendable (Double?) -> Void) {
        queue.async {
            guard let request = self.request, let buffer = Self.buffer(samples, rate) else { return then(nil) }
            let hearing = Hearing(SNAudioStreamAnalyzer(format: buffer.format)) { hearing in
                self.queue.async {
                    guard self.hearings.remove(hearing) != nil else { return }
                    then(hearing.confidence)
                }
            }
            self.hearings.insert(hearing)
            do { try hearing.analyzer.add(request, withObserver: hearing) } catch {
                self.hearings.remove(hearing)
                return then(nil)
            }
            hearing.analyzer.analyze(buffer, atAudioFramePosition: 0)
            hearing.analyzer.completeAnalysis()
        }
    }

    private static func buffer(_ samples: [Float], _ rate: Double) -> AVAudioPCMBuffer? {
        guard Double(samples.count) >= windowS * rate, let format = AVAudioFormat(standardFormatWithSampleRate: rate, channels: 1),
              let buffer = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(samples.count)), let channel = buffer.floatChannelData?[0] else { return nil }
        for (index, sample) in samples.enumerated() { channel[index] = sample }
        buffer.frameLength = AVAudioFrameCount(samples.count)
        return buffer
    }

    /// The analysis of one sound.
    private final class Hearing: NSObject, SNResultsObserving, @unchecked Sendable {
        let analyzer: SNAudioStreamAnalyzer
        private(set) var confidence: Double?
        private let onEnd: (Hearing) -> Void

        init(_ analyzer: SNAudioStreamAnalyzer, onEnd: @escaping (Hearing) -> Void) {
            self.analyzer = analyzer
            self.onEnd = onEnd
        }

        func request(_ request: SNRequest, didProduce result: SNResult) {
            guard let found = (result as? SNClassificationResult)?.classification(forIdentifier: SoundJudge.tennis)?.confidence else { return }
            confidence = max(found, confidence ?? 0)
        }

        func requestDidComplete(_ request: SNRequest) { onEnd(self) }
        func request(_ request: SNRequest, didFailWithError error: Error) { onEnd(self) }
    }
}
