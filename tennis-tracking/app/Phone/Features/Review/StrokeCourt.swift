import SwiftUI
import TennisCore

/// The strokes of a session on the court, only to look at.
@MainActor
struct StrokeCourt: View {
    let map: CourtMap
    var selected: CourtMap.Spot?

    var body: some View {
        let frame = map.frame
        CourtSurface(frame: frame) { context, size in
            if map.isDensity { paintSquares(&context, frame, size) }
        } over: { context, size in
            if !map.isDensity { paintMarks(&context, frame, size) }
            if let selected { paintRing(around: selected, &context, frame, size) }
            paintNetName(&context, frame, size)
        }
    }

    private func paintMarks(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let side: CGFloat = max(5, frame.metre(in: size) * 0.55)
        for spot in map.spots {
            guard let kind = spot.strokes.first?.kind else { continue }
            // A star has less body than the other shapes.
            context.draw(kind, at: frame.place(spot.centre, in: size), side: kind == .overhead ? side * 1.3 : side)
        }
    }

    private func paintSquares(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let largest = Double(max(1, map.largest))
        for spot in map.spots {
            let share: Double = Double(spot.strokes.count) / largest
            context.fill(square(spot, frame, size), with: .color(Palette.ball.opacity(CourtMap.faintest + (CourtMap.brightest - CourtMap.faintest) * share)))
        }
    }

    private func paintRing(around spot: CourtMap.Spot, _ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        context.stroke(square(spot, frame, size), with: .color(.white), lineWidth: 2)
    }

    private func square(_ spot: CourtMap.Spot, _ frame: CourtFrame, _ size: CGSize) -> Path {
        let metre = frame.metre(in: size)
        let centre = frame.place(spot.centre, in: size)
        let side: CGFloat = metre * 0.9
        let box = CGRect(x: centre.x - side / 2, y: centre.y - side / 2, width: side, height: side)
        return Path(roundedRect: box, cornerRadius: metre * 0.2)
    }

    private func paintNetName(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let metre = frame.metre(in: size)
        guard metre > 15 else { return }
        let name = Text("Lưới").font(.system(size: 11)).foregroundStyle(.white.opacity(0.7))
        context.draw(name, at: CGPoint(x: size.width / 2, y: metre * 0.45))
    }
}

extension CourtMap {
    static let faintest = 0.18
    static let brightest = 0.95

    var frame: CourtFrame { CourtFrame(depth: -behind...(Court.length / 2 + 1), across: Self.across) }
}
