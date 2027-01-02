import Foundation
import TennisCore

/// How a session was, a kind of stroke at a time: balls in once they are recorded, the swing speed of the Watch before that.
struct SessionResult: Equatable, Sendable {
    struct Row: Equatable, Identifiable, Sendable {
        let kind: StrokeKind
        let strokes: Int
        /// `nil` while not nearly all of them have a result.
        let value: Double?
        /// The same number of the earlier sessions of the drill, the oldest first.
        let earlier: [Double]
        let verdict: UnusualVerdict
        var id: StrokeKind { kind }
    }

    /// More rows than this take longer to read than the page promises.
    private static let mostRows = 3
    private static let mostEarlier = 12

    let isRate: Bool
    let rows: [Row]
    let drill: String?
    /// Only on the web: it cannot be given a name here.
    let isCopy: Bool

    init(_ now: SessionRows, among sessions: [SessionRows], isCopy: Bool = false) {
        let isRate = now.rates.contains { $0.share != nil }
        let counts = SessionSummary.counts(now.rows)
        // A number of fewer strokes would jump with every new one.
        let kinds = StrokeKind.playable.filter { counts[$0, default: 0] >= TennisConfig.adviceMinStrokes }.sorted { counts[$0, default: 0] > counts[$1, default: 0] }
        self.isRate = isRate
        drill = now.drill
        self.isCopy = isCopy
        rows = !isRate && !now.info.measuresSwing ? [] : kinds.prefix(Self.mostRows).map { kind in
            let comparison = SessionComparison.make(isRate ? .rate(kind) : .swing(kind), now, sessions)
            return Row(kind: kind, strokes: counts[kind, default: 0], value: comparison.current?.value, earlier: comparison.earlier.suffix(Self.mostEarlier).map(\.value),
                       verdict: comparison.verdict)
        }
    }

    /// `nil` before there are balls in to speak of.
    var headline: String? {
        guard isRate else { return nil }
        let words = rows.filter { $0.value != nil }.prefix(2).map { "\($0.kind.title.lowercased()) \(Format.percent($0.value ?? 0))" }
        guard let first = words.first else { return nil }
        return (["\(first.prefix(1).uppercased())\(first.dropFirst())".replacingOccurrences(of: "tay ", with: "tay vào ")] + words.dropFirst()).joined(separator: ", ")
    }

    func text(_ row: Row) -> String { row.value.map { isRate ? Format.percent($0) : Format.number($0) } ?? "–" }

    /// Both ends of the line of a row. Shares stand on one line for all rows, speeds of different kinds are far apart.
    func range(_ row: Row) -> ClosedRange<Double> {
        let all = (isRate ? rows : [row]).flatMap { $0.earlier + [$0.value].compactMap { $0 } }
        let (low, high) = (all.min() ?? 0, all.max() ?? 1)
        let room = max((high - low) * 0.08, high * 0.02, 0.001)
        return (low - room)...(high + room)
    }

    /// What the numbers and the dots are.
    var legend: String {
        guard !rows.isEmpty else { return "Chưa loại cú nào đủ \(TennisConfig.adviceMinStrokes) cú để nói con số." }
        let count = rows.map(\.earlier.count).max() ?? 0
        let number = isRate ? "Tỷ lệ vào sân." : "Tốc độ vung ở giữa, °/s."
        guard let drill else { return number + " " + (isCopy ? CopyWords.noDrill : "Đặt tên bài tập thì app so được với các buổi cùng bài.") }
        guard count > 0 else { return number + " Đây là buổi \(drill) đầu tiên có số này." }
        let dots = " Chấm mờ: \(count) buổi \(drill) trước."
        return number + dots + (count < TennisConfig.unusualMinHistory ? " Đủ \(TennisConfig.unusualMinHistory) buổi thì app mới nói khác thường hay không." : "")
    }

    /// Under the name of a kind.
    func remark(_ row: Row) -> String {
        let count = "\(row.strokes) cú"
        if row.value == nil { return count + ", chưa chấm đủ" }
        switch row.verdict {
        case .high: return count + ", cao hơn hay gặp"
        case .low: return count + ", thấp hơn hay gặp"
        default: return count
        }
    }
}
