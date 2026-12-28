import Foundation

extension Array where Element == String {
    /// Without the ones that have nothing to say.
    var paragraphs: [String] { map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty } }
}
