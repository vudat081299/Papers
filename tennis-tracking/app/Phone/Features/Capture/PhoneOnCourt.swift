import SwiftUI
import TennisCore

/// The court from above with the player's half in yellow, and the phone with what it sees. The player drags the phone to where it stands.
@MainActor
struct PhoneOnCourt: View {
    let stand: CourtGuide.Stand
    let onPlace: (Point2) -> Void
    /// While the finger is down.
    @State private var dragged: Point2?
    @GestureState private var isDragging = false

    private static let frame = CourtFrame(depth: -(CourtGuide.Stand.reach.behind + 1)...(Court.length + CourtGuide.Stand.reach.behind + 1),
                                          across: -(CourtGuide.Stand.reach.beside + 1)...(Court.width + CourtGuide.Stand.reach.beside + 1), isOnItsSide: true)
    /// Less than this hides the phone under the finger that looks for it.
    private static let touch: CGFloat = 56

    private var now: CourtGuide.Stand { CourtGuide.Stand(spot: dragged ?? stand.spot, lens: stand.lens) }

    var body: some View {
        CourtSurface(frame: Self.frame) { context, size in
            paintOwnHalf(&context, size)
            paintView(&context, size)
        } over: { context, size in
            paintName(&context, size)
        }
        .overlay { GeometryReader { proxy in phone(proxy.size) } }
        .accessibilityElement()
        .accessibilityLabel("Chỗ đặt iPhone, sân nhìn từ trên")
        .accessibilityValue(stand.words)
        .accessibilityActions {
            ForEach(Self.usual.indices, id: \.self) { index in
                let spot = Self.usual[index]
                Button(CourtGuide.Stand(spot: spot).words) { onPlace(spot) }
            }
        }
    }

    /// For those who cannot drag.
    private static let usual: [Point2] = CameraPlace.allCases.flatMap { place in
        CourtGuide.Side.allCases.map { CourtGuide.spot(place, $0, .ultraWide) }
    } + [Point2(x: -CourtGuide.Stand.reach.behind, y: Court.width / 2)]

    // MARK: The phone

    private func phone(_ size: CGSize) -> some View {
        ZStack {
            Circle().fill(Palette.ink.opacity(dragged == nil ? 0.16 : 0.3)).frame(width: 36, height: 36)
            RoundedRectangle(cornerRadius: 3, style: .continuous).fill(Palette.ink).frame(width: 9, height: 22).rotationEffect(direction(size))
        }
        .frame(width: Self.touch, height: Self.touch)
        .contentShape(Circle())
        // Only the phone takes the finger, so the page around it still scrolls.
        .highPriorityGesture(DragGesture(minimumDistance: 1, coordinateSpace: .named(Self.space))
            .updating($isDragging) { _, isDragging, _ in isDragging = true }
            .onChanged { move($0, size) }
            .onEnded { _ in drop() })
        // The system can take the drag away, and then it does not end.
        .onChange(of: isDragging) { _, isDragging in if !isDragging { drop() } }
        .position(Self.frame.place(now.spot, in: size))
        .coordinateSpace(.named(Self.space))
    }

    private static let space = "court"

    /// By as much as the finger moves, which then need not sit on its middle.
    private func move(_ value: DragGesture.Value, _ size: CGSize) {
        let from = Self.frame.place(stand.spot, in: size)
        let place = CGPoint(x: from.x + value.translation.width, y: from.y + value.translation.height)
        dragged = CourtGuide.Stand.nearest(to: Self.frame.point(at: place, in: size))
    }

    private func drop() {
        guard let dragged else { return }
        onPlace(dragged)
        self.dragged = nil
    }

    private func direction(_ size: CGSize) -> Angle {
        let (from, to) = (Self.frame.place(now.spot, in: size), Self.frame.place(CourtGuide.aim, in: size))
        return .radians(Double(atan2(to.y - from.y, to.x - from.x)))
    }

    // MARK: The court

    private func paintOwnHalf(_ context: inout GraphicsContext, _ size: CGSize) {
        let half = Self.frame.rect(Point2(x: 0, y: 0), Point2(x: Court.length / 2, y: Court.width), in: size)
        context.fill(Path(half), with: .color(Palette.ball.opacity(0.34)))
    }

    /// Inside the lens, as far as the picture tells anything.
    private func paintView(_ context: inout GraphicsContext, _ size: CGSize) {
        let centre = Self.frame.place(now.spot, in: size), middle = direction(size).radians
        let half = atan(stand.lens.halfWidth), radius = Self.frame.metre(in: size) * 24
        var cone = Path()
        cone.move(to: centre)
        cone.addArc(center: centre, radius: radius, startAngle: .radians(middle - half), endAngle: .radians(middle + half), clockwise: false)
        cone.closeSubpath()
        context.fill(cone, with: .color(Palette.ink.opacity(0.13)))
    }

    private func paintName(_ context: inout GraphicsContext, _ size: CGSize) {
        let name = Text("Bạn").font(.system(size: 13, weight: .bold)).foregroundStyle(Palette.ink)
        context.draw(name, at: Self.frame.place(Point2(x: Court.serviceLine / 2, y: Court.width / 2), in: size))
    }
}
