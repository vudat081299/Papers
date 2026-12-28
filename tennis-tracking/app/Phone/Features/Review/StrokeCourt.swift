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
        let crowding: CGFloat = map.spots.count > 15 ? 0.42 : 0.5
        let side: CGFloat = min(13, max(5, frame.metre(in: size) * crowding))
        // The shapes with the least body last, so that no neighbour hides them.
        for kind in [StrokeKind.backhand, .forehand, .forehandVolley, .unknown, .overhead, .backhandVolley] {
            for spot in map.spots where spot.strokes.first?.kind == kind {
                context.draw(kind, at: frame.place(spot.centre, in: size), side: kind == .overhead ? side * 1.3 : side)
            }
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

    /// Says which way the net is; the small court of the list has no room for it.
    private func paintNetName(_ context: inout GraphicsContext, _ frame: CourtFrame, _ size: CGSize) {
        let metre = frame.metre(in: size)
        guard metre > 15 else { return }
        let name = Text(map.window.showsNet ? "Lưới" : "↑ Lưới").font(.system(size: 11, weight: .semibold)).foregroundStyle(.white.opacity(0.85))
        guard !map.window.showsNet else { return context.draw(name, at: CGPoint(x: size.width / 2, y: metre * 0.45)) }
        let box = CGRect(x: size.width / 2 - 28, y: 6, width: 56, height: 20)
        context.fill(Path(roundedRect: box, cornerRadius: 10), with: .color(Palette.courtOutside))
        context.draw(name, at: CGPoint(x: box.midX, y: box.midY))
    }
}

extension CourtMap {
    static let faintest = 0.18
    static let brightest = 0.95

    var frame: CourtFrame { CourtFrame(depth: -window.behind...window.ahead, across: -window.beside...(Court.width + window.beside)) }
}
