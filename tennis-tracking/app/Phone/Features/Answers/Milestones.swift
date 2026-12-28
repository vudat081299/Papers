import TennisCore

/// The counts at which the app works an answer out again: 240 strokes, then twice as many each time.
struct Milestones: Equatable, Sendable {
    let available: Int
    /// `nil` when the strokes are enough and something else is missing.
    let next: Int?
    let marks: [Int]

    init(available: Int, next: Int?) {
        self.available = available
        self.next = next
        var last = TennisConfig.missMinTotal * 8
        while last < next ?? 0 { last *= 2 }
        marks = [last / 8, last / 4, last / 2, last]
    }

    func isPassed(_ mark: Int) -> Bool { mark < next ?? available + 1 }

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
        next.map { "Tính lại khi có \($0) cú, đang có \(available)." } ?? "Đang có \(available) cú."
    }
}
