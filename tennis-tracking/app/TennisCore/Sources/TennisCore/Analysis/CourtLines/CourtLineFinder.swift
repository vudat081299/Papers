/// Pulls rough court lines onto the painted ones of a picture, and tells whether old lines still fit (SPEC section 4, "Dò vạch sân").
/// Slow: one call for one tap, never for every frame.
public struct CourtLineFinder: Sendable {
    /// What the picture says about old lines. A suggestion: the player decides.
    public enum Check: Equatable, Sendable { case fits, moved, unsure }

    private let picture: GrayPicture
    private let focal: Double

    /// Metres on the ground around the player's baseline.
    private static let maxShift = 0.3

    /// `focal`: of the lens, in pixels of this picture, right within about 10%.
    public init(picture: GrayPicture, focal: Double) { self.picture = picture; self.focal = focal }

    /// `nil` when the picture does not show clearly where the lines are.
    public func snap(_ lines: Homography) -> Homography? {
        guard let found = pull(CourtDrawing(lines)), found.judgement.isSure else { return nil }
        return found.drawing.lines
    }

    /// The best of the sure answers, when nobody knows which lens took the picture.
    public static func snap(_ lines: Homography, with finders: [CourtLineFinder]) -> Homography? {
        let drawing = CourtDrawing(lines)
        return finders.compactMap { $0.pull(drawing) }.filter(\.judgement.isSure).max { $0.judgement.rank < $1.judgement.rank }?.drawing.lines
    }

    public func check(_ lines: Homography) -> Check { check(CourtDrawing(lines), against: pull(CourtDrawing(lines))) }

    // MARK: The parts of an answer

    typealias Found = (drawing: CourtDrawing, judgement: LineJudgement)

    func check(_ old: CourtDrawing, against found: Found?) -> Check {
        guard let found, found.judgement.isSure else { return .unsure }
        guard let shift = old.shift(to: found.drawing, size: picture.size) else { return .moved }
        return shift <= Self.maxShift ? .fits : .moved
    }

    /// The drawing that the picture carries best, sure or not. `nil` when no line is in the picture.
    func pull(_ drawing: CourtDrawing) -> Found? {
        let lock = LineLock(picture: picture)
        let camera = CameraFit.nearest(to: drawing, focal: focal, size: picture.size)
        let search = CourtSearch(picture, around: camera)
        let guesses = [drawing, camera] + (search?.cameras(focal: focal) ?? []) + (search?.slides() ?? [])
        var found = guesses.compactMap { judged(lock.pull($0)) }.enumerated()
            .sorted { ($1.element.judgement.rank, $0.offset) < ($0.element.judgement.rank, $1.offset) }.map(\.element)
        for var best in found.prefix(2) {
            // A line that did not lock bends the drawing: back to a real camera, and once more.
            for _ in 0..<2 where best.judgement.rank <= 0.9 {
                let real = CameraFit.nearest(to: best.drawing, focal: focal, size: picture.size)
                guard let next = judged(lock.pull(real, windows: Array(LineLock.windows.dropFirst()))) else { break }
                found.append(next)
                best = next
            }
        }
        return found.dropFirst().reduce(found.first) { best, next in
            best.map { next.judgement.rank > $0.judgement.rank ? next : $0 }
        }
    }

    private func judged(_ drawing: CourtDrawing) -> Found? {
        LineJudgement(picture, drawing, focal: focal).map { (drawing, $0) }
    }
}
