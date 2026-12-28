import Foundation

/// One number with its name above it and, when it needs one, a remark below.
struct Stat: Identifiable, Equatable, Sendable {
    let name: String
    let value: String
    var unit = ""
    var note = ""
    var id: String { name }
}
