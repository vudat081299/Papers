import SwiftUI
import TennisCore

/// The still picture with the court drawn over it, on black. A drag anywhere moves the nearest handle by as much, so the finger never covers it.
@MainActor
struct CourtBoard: View {
    let image: CGImage
    let model: CalibrationModel
    @State private var drag: Drag?
    @GestureState private var isDragging = false

    /// The board keeps its scale until the finger is lifted.
    private struct Drag {
        let name: String
        let start: CGPoint
        let board: PictureBoard
    }

    var body: some View {
        GeometryReader { proxy in
            let board = drag?.board ?? PictureBoard(size: proxy.size, width: model.width, height: model.height, handles: model.movable)
            let corner = board.place(x: 0, y: 0)
            ZStack(alignment: .topLeading) {
                Color.black
                Image(decorative: image, scale: 1).resizable()
                    .frame(width: model.width * board.scale, height: model.height * board.scale)
                    .offset(x: corner.x, y: corner.y)
                CourtLines(lines: lines(board))
                ForEach(model.movable, id: \.name) { point in
                    HandleMark(isTarget: point.name == model.current).position(board.place(x: point.px, y: point.py))
                }
                if let point = magnified { loupe(point, board) }
            }
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 2)
                .updating($isDragging) { _, isDragging, _ in isDragging = true }
                .onChanged { move($0, board) })
            // Also when the system takes the drag away.
            .onChange(of: isDragging) { _, isDragging in if !isDragging { drag = nil } }
            .onTapGesture { location in
                if model.stage == .corners, let nearest = board.nearest(to: location, of: model.movable) { model.target = nearest.name }
            }
        }
        .aspectRatio(CGFloat(image.width) / CGFloat(image.height), contentMode: .fit)
        .clipShape(RoundedRectangle(cornerRadius: Radius.court, style: .continuous))
        .accessibilityRepresentation { spoken }
    }

    private func move(_ value: DragGesture.Value, _ board: PictureBoard) {
        if drag == nil, let point = board.nearest(to: value.startLocation, of: model.movable) {
            drag = Drag(name: point.name, start: board.place(x: point.px, y: point.py), board: board)
        }
        guard let drag else { return }
        let place = CGPoint(x: drag.start.x + value.translation.width, y: drag.start.y + value.translation.height)
        let pixel = drag.board.pixel(at: place)
        model.move(drag.name, x: pixel.x, y: pixel.y)
    }

    private func lines(_ board: PictureBoard) -> [(Point2, Point2)] {
        guard let drawing = model.drawing else { return [] }
        func share(_ point: Point2) -> Point2 {
            let place = board.place(x: point.x, y: point.y)
            return Point2(x: place.x / board.size.width, y: place.y / board.size.height)
        }
        return CourtLines.projected(drawing, width: 1, height: 1).map { (share($0.0), share($0.1)) }
    }

    /// The handle under the finger, or the crossing to look at. On the black there is nothing to magnify.
    private var magnified: CalibrationPoint? {
        guard let point = drag.flatMap({ model.point($0.name) }) ?? (model.stage == .crossings ? model.movable.first : nil),
              (0...model.width).contains(point.px), (0...model.height).contains(point.py) else { return nil }
        return point
    }

    /// On the other side of the board from the handle.
    private func loupe(_ point: CalibrationPoint, _ board: PictureBoard) -> some View {
        let place = board.place(x: point.px, y: point.py)
        return Loupe(image: image, center: CGPoint(x: point.px, y: point.py))
            .position(x: place.x < board.size.width / 2 ? board.size.width - 80 : 80, y: 80)
    }

    @ViewBuilder private var spoken: some View {
        if model.stage == .corners {
            Picker("Góc đang kéo, các nút mũi tên sẽ nhích góc này", selection: Binding(get: { model.target }, set: { model.target = $0 })) {
                ForEach(model.handles, id: \.name) { Text(model.title($0.name)).tag($0.name) }
            }
        } else {
            Text("Ảnh sân có vạch vàng. " + (model.current.map { "Đang xem: \(model.title($0))" } ?? ""))
        }
    }
}

private struct HandleMark: View {
    let isTarget: Bool

    var body: some View {
        let color = isTarget ? Palette.ball : .white
        Circle()
            .strokeBorder(color, lineWidth: 3)
            .background(Circle().fill(.black.opacity(0.3)))
            .frame(width: isTarget ? 30 : 24, height: isTarget ? 30 : 24)
            .overlay(Circle().fill(color).frame(width: 3, height: 3))
    }
}
