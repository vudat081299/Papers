import Foundation
import TennisCore

/// One read of the video: a single frame, or a dense run around a stroke that is cheaper to decode in one go.
struct FrameBatch: Equatable, Sendable {
    var level: Int
    var times: [Double]
}

enum FrameSchedule {
    static func batches(_ plan: [(time: Double, level: Int)], from start: Double) -> [FrameBatch] {
        var result: [FrameBatch] = []
        for frame in plan where frame.time >= start {
            if frame.level == 2, let last = result.last, last.level == 2, let time = last.times.last, frame.time - time < 0.1 {
                result[result.count - 1].times.append(frame.time)
            } else {
                result.append(FrameBatch(level: frame.level, times: [frame.time]))
            }
        }
        return result
    }

    /// Half of the dense frames, for a warm phone.
    static func thinned(_ times: [Double]) -> [Double] {
        times.enumerated().filter { $0.offset % 2 == 0 }.map(\.element)
    }

    /// Nearest recorded frame, on the host clock. Never `index / 60`: frames can be dropped.
    static func nearest(_ time: Double, in frames: [Double]) -> Double? {
        guard !frames.isEmpty else { return nil }
        let next = frames.partitioningIndex { $0 >= time }
        if next == 0 { return frames[0] }
        if next == frames.count { return frames[frames.count - 1] }
        return time - frames[next - 1] <= frames[next] - time ? frames[next - 1] : frames[next]
    }
}
