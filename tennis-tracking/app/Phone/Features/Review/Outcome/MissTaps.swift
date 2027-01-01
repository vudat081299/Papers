import TennisCore

/// Going through strokes with a tap for the misses alone: which stroke a tap is for, and which ones went by without one.
struct MissTaps {
    /// Otherwise every stroke waits for its tap.
    var isOn = false
    /// The player came back to this stroke, so it stays until it is answered.
    private(set) var isHeld = false
    /// The ball of the clip on screen has been hit. Until then nobody can know what becomes of it: a tap is about the stroke before.
    private(set) var isHit = false
    /// Seen to the end without a tap. They get no result until the player says that they went in.
    private(set) var passed: Set<String> = []

    var goesOnByItself: Bool { isOn && !isHeld }
    var isForTheOneBefore: Bool { goesOnByItself && !isHit }

    mutating func wentOn() { (isHeld, isHit) = (false, false) }
    mutating func cameBack() { isHeld = true }
    mutating func ballWasHit() { isHit = true }
    mutating func pass(_ ids: [String]) { passed.formUnion(ids) }
    /// It has been answered for, whether or not the disk has it yet.
    mutating func answered(_ id: String) { passed.remove(id) }
}

/// The last thing written in a walk, to be taken back.
enum WalkStep: Equatable {
    case one(StrokeItem, ShotOutcome)
    /// Said by the player to have gone in, all at once.
    case landed([StrokeItem])

    var text: String {
        switch self {
        case .one(let item, let outcome): return "Cú \(Format.clock(item.minute * 60)): đã ghi \(outcome.title)"
        case .landed(let items): return "Đã ghi \(items.count) cú là Vào"
        }
    }
}
