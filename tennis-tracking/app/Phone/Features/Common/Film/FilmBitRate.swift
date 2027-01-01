/// Bits a second of a film, for storing it and for telling how long there is room.
enum FilmBitRate {
    static func video(_ framesPerSecond: Int) -> Double { framesPerSecond > 30 ? 12_000_000 : 8_000_000 }
    static let audio = 96_000.0
}
