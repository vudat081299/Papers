import Foundation

/// Why the parts of a film stay apart. Until they are joined only the longest one is analysed.
struct JoinRefusal: Codable, Equatable, Sendable {
    enum Reason: String, Codable, Sendable { case noRoom, differs, overlaps, unreadable }
    var reason: Reason
    /// The free room the join needs, when that is what is missing.
    var bytes: Int64?
}

/// What becomes of a film in several parts, from what is known of each of them. Nothing is ever deleted to make room.
enum JoinPlan: Equatable, Sendable {
    struct Part: Equatable, Sendable {
        let number: Int
        /// Host times of its first and last picture; `nil` without one.
        var firstT: Double?
        var lastT: Double?
        var count: Int
        var bytes: Int64
        /// Codec, size and the like: two parts with the same words fit in one file. `nil` when the film cannot be opened.
        var format: String?
    }

    /// One readable part, and it is the main one.
    case nothing
    /// One readable part; the others hold nothing.
    case single(Int, deletes: [Int])
    /// `order`: by the time of filming. `deletes`: the numbers the new film makes superfluous, never the main one.
    case join(order: [Int], deletes: [Int])
    case keep(JoinRefusal)

    /// The phone must not be full to the brim meanwhile.
    static let reserveBytes: Int64 = 500_000_000
    /// A film is only readable up to the last whole stretch of this length, so one that was cut off before the first has never held anything to see.
    static let stretchS = 10.0

    /// `parts`: those with a film. `freeBytes`: `nil` when the system does not say.
    init(_ parts: [Part], freeBytes: Int64?) {
        let full = parts.filter { !$0.isEmpty }
        let empty = parts.filter(\.isEmpty).map(\.number)
        guard !full.isEmpty, full.allSatisfy({ $0.format != nil && $0.count > 0 }) else {
            self = .keep(JoinRefusal(reason: .unreadable))
            return
        }
        guard full.count > 1 else {
            self = full[0].number == 1 && empty.isEmpty ? .nothing : .single(full[0].number, deletes: empty)
            return
        }
        // Not by number: the longest one may have been made the main one before.
        let order = full.sorted { ($0.firstT ?? 0) < ($1.firstT ?? 0) }
        let bytes = full.reduce(Self.reserveBytes) { $0 + $1.bytes }
        if zip(order, order.dropFirst()).contains(where: { ($0.lastT ?? 0) >= ($1.firstT ?? 0) }) {
            self = .keep(JoinRefusal(reason: .overlaps))
        } else if Set(full.map(\.format)).count > 1 {
            self = .keep(JoinRefusal(reason: .differs))
        } else if let freeBytes, freeBytes < bytes {
            self = .keep(JoinRefusal(reason: .noRoom, bytes: bytes))
        } else {
            self = .join(order: order.map(\.number), deletes: (order.map(\.number) + empty).filter { $0 != 1 }.sorted())
        }
    }
}

extension JoinPlan.Part {
    /// The app was closed, or the player paused, before the part could hold a picture that can be shown.
    var isEmpty: Bool { format == nil && (lastT ?? 0) - (firstT ?? 0) <= JoinPlan.stretchS }
}

/// Looks at the parts in the folder of a session and, when they fit together, leaves the joined film ready in `short/`. Returns what was decided.
/// Built from `FilmJoiner`; the analysis only knows this much of it.
typealias FilmJoining = @Sendable (_ folder: URL, _ progress: @escaping @Sendable (Double) -> Void) async throws -> JoinPlan
