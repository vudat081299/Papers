/// Pictures a second that reach the film now, next to what the player asked for. In a rest it is the guess of this moment: the film is decided
/// later, and keeps more when the Watch tells of a swing.
struct FilmRate: Equatable, Sendable {
    enum Reason: Equatable, Sendable { case emptyCourt, rest, slowPhone }

    let saved: Int
    let wanted: Int
    /// Why fewer than wanted.
    var reason: Reason?

    var title: String { "Đang lưu \(saved) hình/giây" }
    var detail: String {
        let why: String
        switch reason {
        case nil: why = ""
        case .emptyCourt: why = " · đang giảm vì sân trống"
        case .rest: why = " · đang giảm vì nghỉ"
        case .slowPhone: why = " · máy không kịp"
        }
        return "Bạn cài: \(wanted)\(why)"
    }
}
