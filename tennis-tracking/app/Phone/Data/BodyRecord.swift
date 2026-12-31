import TennisCore

enum BodySex: Int, CaseIterable, Sendable { case female = 1, male, other }

/// What the app keeps about the player's body. Every one is a whole number; the sex by `BodySex`.
enum BodyField: String, Codable, CaseIterable, Sendable {
    case birthYear, sex, height, weight

    /// Only a number that can be true is kept. `year`: this one.
    func accepts(_ value: Int, year: Int) -> Bool {
        switch self {
        case .birthYear: return SessionHealth.hrMax(own: nil, birthYear: value, year: year) != nil
        case .sex: return BodySex(rawValue: value) != nil
        case .height: return (80...250).contains(value)
        case .weight: return (20...300).contains(value)
        }
    }
}

typealias BodyNumbers = [BodyField: Int]

/// The numbers in use. Those the player typed stay as they are; the others follow the Health app.
struct BodyRecord: Codable, Equatable, Sendable {
    struct Difference: Equatable, Sendable {
        let field: BodyField
        let mine, health: Int
    }

    private(set) var numbers: BodyNumbers = [:]
    private var typed: Set<BodyField> = []

    /// A field left empty follows Health again.
    mutating func type(_ new: BodyNumbers) {
        for field in BodyField.allCases where numbers[field] != new[field] {
            numbers[field] = new[field]
            if new[field] == nil { typed.remove(field) } else { typed.insert(field) }
        }
    }

    mutating func follow(_ health: BodyNumbers) {
        for (field, value) in health where !typed.contains(field) { numbers[field] = value }
    }

    func differences(from health: BodyNumbers) -> [Difference] {
        BodyField.allCases.compactMap { field in
            guard typed.contains(field), let mine = numbers[field], let theirs = health[field], mine != theirs else { return nil }
            return Difference(field: field, mine: mine, health: theirs)
        }
    }

    /// The player lets Health win where the two differ.
    mutating func adopt(_ health: BodyNumbers) {
        for difference in differences(from: health) { typed.remove(difference.field) }
        follow(health)
    }
}

/// Where the numbers of Health come from; a test has its own.
struct BodySource: Sendable {
    /// The system shows its question once and is silent afterwards.
    var ask: @MainActor @Sendable () async -> Void = {}
    var read: @MainActor @Sendable () async -> BodyNumbers = { [:] }
}
