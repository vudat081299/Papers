import Foundation
import TennisCore

/// The counts at which the app works an answer out again: 240, 480, 960 strokes, then every 960.
struct Milestones: Equatable, Sendable {
    let available: Int
    let next: Int
    let marks: [Int]
    /// The day of the last session that the answer covers; `nil` before the first milestone.
    let until: Date?

    init(_ look: SeasonLook, until: Date?) { self.init(available: look.have, next: look.next, until: until) }

    init(available: Int, next: Int, until: Date? = nil) {
        (self.available, self.next, self.until) = (available, next, until)
        var marks = [TennisConfig.adviceLook]
        while marks.count < 4 || marks[marks.count - 1] < next { marks.append(marks[marks.count - 1] + min(marks[marks.count - 1], TennisConfig.adviceEnough)) }
        self.marks = marks.suffix(4)
    }

    func isPassed(_ mark: Int) -> Bool { mark < next }

    /// Along a line on which the marks are equally far apart, 0 to 1.
    func position(_ count: Int) -> Double {
        let step = 1 / Double(marks.count)
        var (from, start) = (0, 0.0)
        for mark in marks {
            if count <= mark { return start + step * Double(count - from) / Double(mark - from) }
            (from, start) = (mark, start + step)
        }
        return 1
    }

    var remark: String {
        if until == nil, available >= next { return "Đủ cú cho lần tính đầu, còn thiếu buổi." }
        return (until.map { "Tính tới hết \(Format.shortDay($0)). Tính lại" } ?? "Tính lần đầu") + " khi có \(Format.count(next)) cú, đang có \(Format.count(available))."
    }
}
