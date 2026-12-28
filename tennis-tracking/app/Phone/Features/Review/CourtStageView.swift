import SwiftUI
import TennisCore

/// Every stroke where it was hit, on the dark top of the page. A tap picks the nearest one and shows it.
@MainActor
struct CourtStageView: View {
    let map: CourtMap
    @Binding var selected: String?
    /// The film and the moment of a stroke in it; `nil` when it was not filmed.
    let film: (StrokeItem) -> StrokePreview.Film?
    let onOpen: (StrokeItem) -> Void

    private static let height: CGFloat = 334
    private static let previewSize = CGSize(width: 200, height: 112)

    /// A choice can hide the stroke that was picked.
    private var spot: CourtMap.Spot? { map.spots.first { $0.id == selected } }

    var body: some View {
        GeometryReader { proxy in
            let stage = CourtStage(map.window, in: proxy.size)
            ZStack(alignment: .topLeading) {
                CourtDrawing(stage: stage, spots: map.spots, selected: spot)
                    .contentShape(Rectangle())
                    .onTapGesture { location in selected = map.nearest(to: stage.point(at: location))?.id }
                if let spot { preview(spot, stage) }
            }
        }
        .frame(height: Self.height)
        .accessibilityElement(children: .contain)
        .sensoryFeedback(.selection, trigger: selected) { $1 != nil }
        .overlay { spoken.allowsHitTesting(false) }
    }

    private func preview(_ spot: CourtMap.Spot, _ stage: CourtStage) -> some View {
        let box = stage.preview(Self.previewSize, for: stage.place(spot.centre))
        return StrokePreview(item: spot.stroke, film: film(spot.stroke)) { onOpen(spot.stroke) }
            .frame(width: box.width, height: box.height)
            .offset(x: box.minX, y: box.minY)
    }

    /// Hundreds of marks would be hundreds of stops for VoiceOver: a swipe up or down goes from stroke to stroke instead.
    private var spoken: some View {
        Color.clear
            .accessibilityElement()
            .accessibilityLabel("Mặt sân, \(map.spots.count) cú")
            .accessibilityValue(spot?.stroke.courtLabel ?? "Chưa chọn cú nào")
            .accessibilityAdjustableAction { selected = map.neighbour(of: selected, by: $0 == .increment ? 1 : -1)?.id }
            .accessibilityAction { if let spot { onOpen(spot.stroke) } }
    }
}

/// The lines of the court and the marks: a cross for a miss, a dot for a ball in, a small pale one without a result.
@MainActor
private struct CourtDrawing: View {
    let stage: CourtStage
    let spots: [CourtMap.Spot]
    let selected: CourtMap.Spot?

    /// The court goes on behind the navigation bar.
    private static let above: CGFloat = 140

    var body: some View {
        Canvas { context, _ in
            context.translateBy(x: 0, y: Self.above)
            drawCourt(&context)
            shadeTop(&context)
            // Misses last, so that no neighbour hides them.
            for spot in spots where spot.stroke.outcome?.isMiss != true { draw(spot, &context) }
            for spot in spots where spot.stroke.outcome?.isMiss == true { draw(spot, &context) }
            if let selected { drawPicked(selected, &context) }
        }
        .padding(.top, -Self.above)
        .accessibilityHidden(true)
    }

    private func drawCourt(_ context: inout GraphicsContext) {
        let far = stage.place(Point2(x: Court.length / 2, y: 0))
        let near = stage.place(Point2(x: 0, y: Court.width))
        let floor = CGRect(x: far.x, y: far.y, width: near.x - far.x, height: near.y - far.y)
        context.fill(Path(floor), with: .linearGradient(Gradient(colors: [Palette.night, Palette.nightGlow]), startPoint: CGPoint(x: 0, y: far.y), endPoint: CGPoint(x: 0, y: near.y)))
        var half = context
        half.clip(to: Path(floor.insetBy(dx: -2, dy: -2)))
        let ink = GraphicsContext.Shading.color(.white.opacity(0.5))
        for (start, end) in Court.lines {
            half.stroke(line(stage.place(start), stage.place(end)), with: ink, lineWidth: 1.8)
        }
        let centre = stage.place(Point2(x: 0, y: Court.width / 2))
        half.stroke(line(centre, CGPoint(x: centre.x, y: centre.y - 9)), with: ink, lineWidth: 1.8)
    }

    /// So that the words of the navigation bar can be read over the lines.
    private func shadeTop(_ context: inout GraphicsContext) {
        let band = CGRect(x: 0, y: -Self.above, width: stage.size.width, height: Self.above + 24)
        let colors = [Palette.nightEdge.opacity(0.85), Palette.nightEdge.opacity(0)]
        context.fill(Path(band), with: .linearGradient(Gradient(colors: colors), startPoint: CGPoint(x: 0, y: band.minY), endPoint: CGPoint(x: 0, y: band.maxY)))
    }

    private func draw(_ spot: CourtMap.Spot, _ context: inout GraphicsContext) {
        let place = stage.place(spot.centre)
        switch spot.stroke.outcome {
        case .in: context.fill(circle(place, radius), with: .color(Palette.nightJade))
        case .net, .out: context.stroke(cross(place, radius * 1.1), with: .color(Palette.nightCoral), style: StrokeStyle(lineWidth: radius * 0.8, lineCap: .round))
        case .unsure, nil: context.fill(circle(place, radius * 0.75), with: .color(.white.opacity(0.65)))
        }
    }

    /// Smaller when there are many, and when the whole half is shown.
    private var radius: CGFloat {
        let crowding: CGFloat = spots.count > 120 ? 0.1 : 0.12
        return min(3.8, max(2.4, stage.metre * crowding))
    }

    private func drawPicked(_ spot: CourtMap.Spot, _ context: inout GraphicsContext) {
        let place = stage.place(spot.centre)
        context.fill(circle(place, 12.5), with: .color(Palette.nightEdge))
        context.stroke(circle(place, 12.5), with: .color(.white), lineWidth: 2.3)
        switch spot.stroke.outcome {
        case .in: context.fill(circle(place, 5), with: .color(Palette.nightJade))
        case .net, .out: context.stroke(cross(place, 4.5), with: .color(Palette.nightCoral), style: StrokeStyle(lineWidth: 3.2, lineCap: .round))
        case .unsure, nil: context.fill(circle(place, 4), with: .color(.white))
        }
    }

    private func line(_ start: CGPoint, _ end: CGPoint) -> Path {
        Path { path in
            path.move(to: start)
            path.addLine(to: end)
        }
    }

    private func circle(_ centre: CGPoint, _ radius: CGFloat) -> Path {
        Path(ellipseIn: CGRect(x: centre.x - radius, y: centre.y - radius, width: radius * 2, height: radius * 2))
    }

    private func cross(_ centre: CGPoint, _ arm: CGFloat) -> Path {
        Path { path in
            path.move(to: CGPoint(x: centre.x - arm, y: centre.y - arm))
            path.addLine(to: CGPoint(x: centre.x + arm, y: centre.y + arm))
            path.move(to: CGPoint(x: centre.x + arm, y: centre.y - arm))
            path.addLine(to: CGPoint(x: centre.x - arm, y: centre.y + arm))
        }
    }
}
