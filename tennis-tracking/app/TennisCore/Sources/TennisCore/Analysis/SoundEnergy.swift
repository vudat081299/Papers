import Foundation

/// How loud a sound is, without its low rumble: the mean square of every whole 5 ms. It can be fed in pieces of any length.
struct SoundEnergy: Sendable {
    /// Samples in 5 ms.
    let frame: Int
    private let sampleRate: Double
    private var filter: HighPass?
    private var isFirst = true
    private var sum = 0.0
    private var filled = 0

    /// `nil` when there is less than one sample in 5 ms.
    init?(sampleRate: Double) {
        frame = Int((TennisConfig.clapAudioFrame * sampleRate).rounded())
        self.sampleRate = sampleRate
        guard frame > 0 else { return nil }
    }

    /// The frames that are complete now.
    mutating func add(_ samples: [Float]) -> [Double] {
        if isFirst, let first = samples.first {
            filter = HighPass(cutoff: TennisConfig.clapHighpassHz, sampleRate: sampleRate, first: Double(first))
            isFirst = false
        }
        var energy: [Double] = []
        energy.reserveCapacity(samples.count / frame + 1)
        samples.withUnsafeBufferPointer { samples in
            for sample in samples {
                let value = filter?.next(Double(sample)) ?? Double(sample)
                sum += value * value
                filled += 1
                if filled == frame {
                    energy.append(sum / Double(frame))
                    (sum, filled) = (0, 0)
                }
            }
        }
        return energy
    }

    /// The middle of a frame, when the first sample was heard at `start`.
    func time(of index: Int, from start: Double) -> Double { start + (Double(index) + 0.5) * Double(frame) / sampleRate }
}

/// Second-order Butterworth high-pass, as `scipy.signal.butter(2, cutoff, "highpass")`.
struct HighPass {
    private let b: (Double, Double, Double)
    private let a: (Double, Double)
    /// A constant level before the first sample leaves no click at the start.
    private let level: Double
    private var z = (0.0, 0.0)

    /// `nil` when the sound holds nothing above the cutoff.
    init?(cutoff: Double, sampleRate: Double, first: Double) {
        guard sampleRate > 2 * cutoff else { return nil }
        let c = tan(.pi * cutoff / sampleRate)
        let gain = 1 / (1 + 2.0.squareRoot() * c + c * c)
        b = (gain, -2 * gain, gain)
        a = (2 * (c * c - 1) * gain, (1 - 2.0.squareRoot() * c + c * c) * gain)
        level = first
    }

    mutating func next(_ sample: Double) -> Double {
        let x = sample - level
        let y = b.0 * x + z.0
        z = (b.1 * x - a.0 * y + z.1, b.2 * x - a.1 * y)
        return y
    }
}
