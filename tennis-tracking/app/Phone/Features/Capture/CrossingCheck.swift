import TennisCore

/// Four points always fit perfectly, so nothing has tested them. Further crossings in the picture do, one at a time, each shown where the
/// drawing puts it. A corner outside the picture is a guess: it holds the drawing up, but never counts.
struct CrossingCheck: Sendable {
    let place: CameraPlace
    let width: Double
    let height: Double
    /// Seen in the picture and put right by the player.
    private(set) var confirmed: [CalibrationPoint]
    private(set) var solution: CalibrationSolver.Solution?
    private(set) var drawing: Homography
    /// The crossing to look at now; `nil` when the lines are good enough, or when nothing in the picture can help.
    private(set) var asked: CalibrationPoint?
    private let guesses: [CalibrationPoint]
    /// Share of the picture's width by which a careful hand is off, 8 pixels of 1920. The rule in metres does not see a far corner on the
    /// wrong line, nor one on a baseline of three points, which always fit.
    private static let slip = 1.0 / 240
    private var skipped: Set<String> = []
    private var askedAgain: Set<String> = []

    init(handles: [CalibrationPoint], drawing: Homography, place: CameraPlace, width: Double, height: Double) {
        (self.place, self.width, self.height, self.drawing) = (place, width, height, drawing)
        func isSeen(_ point: CalibrationPoint) -> Bool { (0...width).contains(point.px) && (0...height).contains(point.py) }
        confirmed = handles.filter(isSeen)
        guesses = handles.filter { !isSeen($0) }
        settle()
    }

    var isReady: Bool { CalibrationSolver.isReady(confirmed, solution: solution, place: place) }
    var hasEnough: Bool { place.hasEnough(confirmed.map(\.name)) }
    /// The crossing was marked before and does not agree with the others.
    var isAskedAgain: Bool { asked.map { askedAgain.contains($0.name) } ?? false }

    mutating func move(x: Double, y: Double) {
        guard let name = asked?.name else { return }
        asked = CalibrationPoint(name: name, px: min(max(0, x), width), py: min(max(0, y), height))
    }

    mutating func confirm() {
        guard let asked else { return }
        confirmed.append(asked)
        settle()
    }

    /// Hidden behind somebody, or not in the picture after all.
    mutating func skip() {
        guard let asked else { return }
        skipped.insert(asked.name)
        settle()
    }

    private mutating func settle() {
        solution = CalibrationSolver.solve(confirmed)
        draw()
        asked = doubted() ?? (isReady ? nil : next())
    }

    private mutating func draw() {
        let known = Set(confirmed.map(\.name)).union(skipped)
        if let fit = CalibrationSolver.fit(confirmed + guesses.filter { !known.contains($0.name) }) { drawing = fit }
    }

    /// Enough crossings that do not agree: one of them may lie on the wrong line. First the one that fits worst, then the corners, each once.
    private mutating func doubted() -> CalibrationPoint? {
        guard hasEnough, let solution, CalibrationSolver.misfit(confirmed, solution.homography) > Self.slip * width else { return nil }
        let names = [solution.worst].compactMap { $0 } + place.handles
        guard let name = names.first(where: { name in !askedAgain.contains(name) && confirmed.contains { $0.name == name } }),
              let index = confirmed.firstIndex(where: { $0.name == name }) else { return nil }
        let old = confirmed.remove(at: index)
        askedAgain.insert(name)
        draw()
        return shown(name) ?? old
    }

    /// Lines on the ground beside the corners come first: they give away a corner set on the wrong line.
    private func next() -> CalibrationPoint? {
        let known = Set(confirmed.map(\.name)).union(skipped)
        let rest = place.crossings.filter { !known.contains($0) }.compactMap(shown)
        return hasEnough || place.hasEnough((confirmed + rest).map(\.name)) ? rest.first : nil
    }

    /// Where the drawing has the crossing, if that is in the picture.
    private func shown(_ name: String) -> CalibrationPoint? {
        guard let court = Court.position(named: name), drawing.isInFront(court: court) else { return nil }
        let image = drawing.toImage(court)
        return (0...width).contains(image.x) && (0...height).contains(image.y) ? CalibrationPoint(name: name, px: image.x, py: image.y) : nil
    }
}
