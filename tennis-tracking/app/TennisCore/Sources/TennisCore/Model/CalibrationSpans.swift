/// Which lines hold at which moment of a session. The records are only ever added to, so an answer can always be corrected by a later one.
public struct CalibrationSpans: Equatable, Sendable {
    /// By the moment they begin; of two that begin together the one added later counts.
    private let records: [CalibrationRecord]

    public init(_ records: [CalibrationRecord]) {
        self.records = records.enumerated().sorted { ($0.element.validFrom, $0.offset) < ($1.element.validFrom, $1.offset) }.map(\.element)
    }

    public var hasLines: Bool { records.contains(where: \.hasLines) }

    /// `nil`: nobody knows where the lines were.
    public func record(at t: Double) -> CalibrationRecord? {
        let holding = holding(at: t) ?? records.first.flatMap { first in records.last { $0.validFrom == first.validFrom } }
        return holding.flatMap { $0.hasLines ? $0 : nil }
    }

    /// From when on lines hold that were marked on the picture at `t`. `nil`: the phone was still moving, so they would hold for nothing.
    public func validFrom(markedAt t: Double) -> Double? {
        guard let unknown = holding(at: t), !unknown.hasLines else { return t }
        let settled = unknown.settledT ?? unknown.validFrom
        return t < settled ? nil : settled
    }

    /// What to add when the player sees at `t` that the lines from before an alarm still fit: a copy of them for every stretch called unknown since.
    /// A phone that was really moved never comes back to the very same place, so all of those were false alarms. Empty: there are no such lines.
    public func restored(at t: Double) -> [CalibrationRecord] {
        guard let now = records.lastIndex(where: { $0.validFrom <= t }), !records[now].hasLines,
              let known = records[..<now].lastIndex(where: \.hasLines) else { return [] }
        return records[(known + 1)...now].map { unknown in
            var lines = records[known]
            lines.validFrom = unknown.validFrom
            return lines
        }
    }

    private func holding(at t: Double) -> CalibrationRecord? { records.last { $0.validFrom <= t } }
}
