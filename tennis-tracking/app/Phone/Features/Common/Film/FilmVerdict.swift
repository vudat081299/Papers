/// What becomes of pictures that wait.
enum FilmVerdict: Equatable, Sendable {
    case keep, drop, wait
    /// A rest: only so many pictures a second, with all the sound.
    case thin(perSecond: Int)
}
