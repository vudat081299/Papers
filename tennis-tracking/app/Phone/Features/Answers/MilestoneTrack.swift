import SwiftUI

/// The counts at which an answer is worked out again, equally far apart, and how far the player is.
@MainActor
struct MilestoneTrack: View {
    let milestones: Milestones
    var isOnNight = false

    private var ink: Color { isOnNight ? Palette.onNight : Palette.ink }
    private var done: Color { isOnNight ? Palette.nightJade : Palette.jade }
    private var rest: Color { isOnNight ? Palette.nightGlass : Palette.sunken }

    var body: some View {
        VStack(spacing: Space.xs) {
            Canvas { context, size in draw(&context, size) }.frame(height: 20)
            HStack(spacing: 0) {
                ForEach(milestones.marks, id: \.self) { mark in
                    Text(Format.count(mark)).foregroundStyle(milestones.isPassed(mark) ? ink : isOnNight ? Palette.onNightFaint : Palette.faint)
                        .frame(maxWidth: .infinity, alignment: .trailing)
                }
            }
            .font(.footnote.weight(.semibold).monospacedDigit())
            .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(milestones.remark)
    }

    private func draw(_ context: inout GraphicsContext, _ size: CGSize) {
        let radius: CGFloat = 8
        let middle = size.height / 2
        let length = size.width - radius
        func line(_ share: Double) -> Path {
            Path(roundedRect: CGRect(x: 0, y: middle - 4, width: max(8, length * CGFloat(share)), height: 8), cornerRadius: 4)
        }
        context.fill(line(1), with: .color(rest))
        context.fill(line(milestones.position(milestones.available)), with: .color(done))
        for mark in milestones.marks {
            let centre = CGPoint(x: length * CGFloat(milestones.position(mark)), y: middle)
            let dot = Path(ellipseIn: CGRect(x: centre.x - radius, y: centre.y - radius, width: radius * 2, height: radius * 2))
            let isPassed = milestones.isPassed(mark)
            context.fill(dot, with: .color(isPassed ? done : isOnNight ? Palette.nightGlow : Palette.background))
            context.stroke(dot, with: .color(isPassed ? done : ink.opacity(0.5)), lineWidth: 2)
            if isPassed { context.stroke(tick(centre), with: .color(isOnNight ? Palette.nightInk : Palette.background), style: StrokeStyle(lineWidth: 2, lineCap: .round, lineJoin: .round)) }
        }
    }

    private func tick(_ centre: CGPoint) -> Path {
        Path { path in
            path.move(to: CGPoint(x: centre.x - 3.5, y: centre.y))
            path.addLine(to: CGPoint(x: centre.x - 1, y: centre.y + 3))
            path.addLine(to: CGPoint(x: centre.x + 4, y: centre.y - 3))
        }
    }
}
