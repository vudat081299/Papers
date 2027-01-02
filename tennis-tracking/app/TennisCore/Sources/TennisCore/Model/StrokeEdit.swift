import Foundation

/// One correction made on the web page: a row of the table `stroke_edits` (SPEC section 8).
public struct StrokeEdit: Codable, Equatable, Sendable {
    public enum Field { public static let kind = "kind", outcome = "outcome" }

    public var sessionID: String
    public var strokeID: String
    /// A newer page may send other fields and values than `Change` knows.
    public var field: String
    /// `nil` takes the correction back.
    public var value: String?
    /// What the row of the session said when the player changed it.
    public var was: String?
    /// Time of the stroke in the session, to find it again when its id has changed.
    public var tS: Double
    /// New with every change.
    public var editID: String
    /// As the server writes it, with up to six digits after the second.
    public var updatedAt: String
    /// `nil` until a phone with the recording has taken it and sent the session again.
    public var takenAt: String?

    public init(sessionID: String, strokeID: String, field: String, value: String?, was: String?, tS: Double, editID: String, updatedAt: String, takenAt: String? = nil) {
        self.sessionID = sessionID; self.strokeID = strokeID; self.field = field; self.value = value; self.was = was
        self.tS = tS; self.editID = editID; self.updatedAt = updatedAt; self.takenAt = takenAt
    }

    enum CodingKeys: String, CodingKey {
        case sessionID = "session_id", strokeID = "stroke_id", field, value, was, tS = "t_s", editID = "edit_id", updatedAt = "updated_at", takenAt = "taken_at"
    }
}

extension StrokeEdit {
    enum Change: Equatable { case kind(StrokeKind?), outcome(ShotOutcome?) }

    /// `nil`: for an app that knows more than this one.
    var change: Change? {
        switch field {
        case Field.kind:
            guard let value else { return .kind(nil) }
            return StrokeKind(rawValue: value).flatMap { $0 == .none || $0 == .unknown ? nil : .kind($0) }
        case Field.outcome:
            guard let value else { return .outcome(nil) }
            return ShotOutcome(rawValue: value).map { .outcome($0) }
        default: return nil
        }
    }

    /// Seconds since 1970. 0 for a time nobody can read: it then loses against anything the player did on the phone.
    public var time: Double {
        // The system reads only some numbers of digits after the second.
        let digits = updatedAt.firstIndex(of: ".").map { updatedAt[$0...].prefix { $0 == "." || $0.isNumber } } ?? ""
        let whole = digits.isEmpty ? updatedAt : updatedAt.replacingOccurrences(of: digits, with: "")
        return Timestamp.date(whole).map { $0.timeIntervalSince1970 + (Double("0\(digits)") ?? 0) } ?? 0
    }

    static func oldestFirst(_ edits: [StrokeEdit]) -> [StrokeEdit] { edits.map { ($0.time, $0) }.sorted { $0.0 < $1.0 }.map(\.1) }

    /// Which of `strokes` each edited stroke is: the one with its id, else the nearest that no other edit names.
    static func strokes(of edits: [StrokeEdit], known: Set<String>, among strokes: [NearestStrokes.Place], startT: Double = 0) -> [String: String] {
        let times = Dictionary(edits.map { ($0.strokeID, startT + $0.tS) }, uniquingKeysWith: { $1 })
        let lost = times.filter { !known.contains($0.key) }.map { (id: $0.key, t: $0.value) }
        let found = NearestStrokes.find(lost, among: strokes.filter { times[$0.id] == nil })
        return found.merging(known.filter { times[$0] != nil }.map { ($0, $0) }, uniquingKeysWith: { $1 })
    }
}
