import Foundation
import TennisCore

/// One row of `sessions`, as this version of the app understands it.
struct CloudSession: Decodable, Equatable, Sendable {
    let hash: String
    /// `nil`: damaged, or written by an app that knows more than this one.
    let session: WebSession?
    /// Made by the page that plays a phone; nobody played it.
    let isSynthetic: Bool

    init(hash: String, session: WebSession?, isSynthetic: Bool = false) { (self.hash, self.session, self.isSynthetic) = (hash, session, isSynthetic) }

    private struct Head: Decodable { let synthetic: Bool? }
    private enum Key: String, CodingKey { case hash, data }

    init(from decoder: Decoder) throws {
        let box = try decoder.container(keyedBy: Key.self)
        let isSynthetic = (try? box.decode(Head.self, forKey: .data))?.synthetic == true
        let session = isSynthetic ? nil : (try? box.decode(WebSession.self, forKey: .data)).flatMap { $0.isSound ? $0 : nil }
        self.init(hash: try box.decode(String.self, forKey: .hash), session: session, isSynthetic: isSynthetic)
    }
}

extension WebSession {
    /// More than an app ever sends, or lists that do not fit together, would only fail later on a screen.
    fileprivate var isSound: Bool {
        strokes.count <= 20_000 && track.map { $0.x.count == $0.y.count && $0.stepS > 0 } != false && heart.map { $0.t.count == $0.bpm.count } != false
            && plays?.allSatisfy { $0.startS <= $0.endS } != false
    }
}
