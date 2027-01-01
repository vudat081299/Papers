import SwiftUI

/// What the app sees and hears in one line, as everything else over the picture. A tap opens the whole panel, for whoever tunes the settings.
@MainActor
struct SenseNote: View {
    let state: SenseState
    @State private var isOpen = false

    var body: some View {
        Button { isOpen.toggle() } label: {
            if isOpen { SensePanel(state: state) } else {
                FieldPill(text: state.shortLine ?? "Bảng nhận diện") { MenuArrow() }.frame(minHeight: Touch.small)
            }
        }
        .buttonStyle(.plain)
        .accessibilityHint(isOpen ? "Thu gọn" : "Mở bảng nhận diện")
    }
}

@MainActor
private struct SensePanel: View {
    let state: SenseState

    var body: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            if state.isOff {
                Text(SenseState.offText).fixedSize(horizontal: false, vertical: true)
            } else if state.report == nil {
                Text("Đang chờ hình đầu tiên…")
            }
            ForEach(state.rows) { row in
                HStack(alignment: .firstTextBaseline, spacing: Space.s) {
                    Text(row.title).foregroundStyle(Palette.onNightFaint).frame(width: 72, alignment: .leading)
                    Text(row.text).foregroundStyle(row.isOn ? Palette.ball : .white).fixedSize(horizontal: false, vertical: true)
                }
                .accessibilityElement(children: .combine)
            }
            if state.options.listens, let level = state.report?.level { SoundMeter(level: level, least: state.options.minLoudness) }
        }
        .font(.caption.weight(.medium).monospacedDigit())
        .foregroundStyle(.white)
        .padding(Space.m)
        .frame(maxWidth: 340, alignment: .leading)
        .fieldPanel()
    }
}

/// The people and the way of the ball, over the picture.
@MainActor
struct SenseMarks: View {
    let state: SenseState

    var body: some View {
        Canvas { context, size in
            for box in state.boxes {
                let place = CGRect(x: box.minX * size.width, y: box.minY * size.height, width: box.width * size.width, height: box.height * size.height)
                context.stroke(Path(roundedRect: place, cornerRadius: 4), with: .color(.white), lineWidth: 2)
            }
            var way = Path()
            way.addLines(state.ballPath.map { CGPoint(x: $0.x * size.width, y: $0.y * size.height) })
            context.stroke(way, with: .color(Palette.ball), style: StrokeStyle(lineWidth: 3, lineCap: .round, lineJoin: .round))
        }
        .clipped()
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}
