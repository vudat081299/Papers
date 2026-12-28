import SwiftUI
import TennisCore

/// Tap the crossings of the court lines on a still picture (feature P5).
@MainActor
struct CalibrationView: View {
    let image: CGImage
    let validFrom: Double
    let onDone: (CalibrationRecord) -> Void
    @State private var model: CalibrationModel
    @State private var finger: CGPoint?
    @Environment(\.dismiss) private var dismiss

    init(image: CGImage, validFrom: Double, onDone: @escaping (CalibrationRecord) -> Void) {
        self.image = image
        self.validFrom = validFrom
        self.onDone = onDone
        _model = State(initialValue: CalibrationModel(width: Double(image.width), height: Double(image.height)))
    }

    var body: some View {
        GeometryReader { proxy in
            let isWide = proxy.size.width > proxy.size.height
            let layout = isWide ? AnyLayout(HStackLayout(spacing: 0)) : AnyLayout(VStackLayout(spacing: 0))
            layout {
                picture.frame(maxWidth: .infinity, maxHeight: isWide ? .infinity : nil).background(.black)
                panel
                    .frame(width: isWide ? min(300, proxy.size.width * 0.34) : nil)
                    .frame(maxHeight: .infinity)
                    .background(Color(.systemGroupedBackground))
            }
        }
        .background(.black)
    }

    private var picture: some View {
        GeometryReader { proxy in
            let scale = proxy.size.width / CGFloat(image.width)
            ZStack(alignment: .topLeading) {
                Image(decorative: image, scale: 1).resizable()
                if let solution = model.solution {
                    CourtLines(lines: CourtLines.projected(solution.homography, width: model.width, height: model.height), color: .green)
                }
                ForEach(model.points, id: \.name) { point in
                    marker(point).position(x: point.px * scale, y: point.py * scale)
                }
                if let finger {
                    Loupe(image: image, center: CGPoint(x: finger.x / scale, y: finger.y / scale))
                        // On the other side of the picture, so the finger never covers it.
                        .position(x: finger.x < proxy.size.width / 2 ? proxy.size.width - 80 : 80, y: 80)
                }
            }
            .contentShape(Rectangle())
            .gesture(DragGesture(minimumDistance: 0)
                .onChanged { finger = clamp($0.location, proxy.size) }
                .onEnded { value in
                    let location = clamp(value.location, proxy.size)
                    finger = nil
                    model.place(x: location.x / scale, y: location.y / scale)
                    UISelectionFeedbackGenerator().selectionChanged()
                })
        }
        .aspectRatio(CGFloat(image.width) / CGFloat(image.height), contentMode: .fit)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Ảnh sân để chạm giao điểm. Đang chờ: \(CourtNames.title(model.target))")
        .accessibilityHint("Giữ và kéo để ngắm bằng kính phóng, thả tay để đặt điểm")
    }

    private func marker(_ point: CalibrationPoint) -> some View {
        let isTarget = point.name == model.target
        return Circle()
            .strokeBorder(isTarget ? Color.yellow : .green, lineWidth: 2)
            .background(Circle().fill(.black.opacity(0.2)))
            .frame(width: 18, height: 18)
            .overlay(Circle().fill(isTarget ? Color.yellow : .green).frame(width: 3, height: 3))
    }

    private var panel: some View {
        VStack(spacing: 0) {
            HStack {
                Button("Huỷ") { dismiss() }.frame(minHeight: Theme.minTouch)
                Spacer()
                Text("Đánh dấu vạch sân").font(.headline)
                Spacer()
                Menu("Thêm", systemImage: "ellipsis.circle") {
                    Button("Xoá mọi điểm", systemImage: "trash", role: .destructive) { model.removeAll() }
                }
                .labelStyle(.iconOnly)
                .frame(minWidth: Theme.minTouch, minHeight: Theme.minTouch)
            }
            .padding(.horizontal, 12)
            ScrollView {
                VStack(alignment: .leading, spacing: 12) {
                    Picker("Điểm đang chạm", selection: $model.target) {
                        ForEach(CalibrationModel.order, id: \.self) { name in
                            Label(CourtNames.title(name), systemImage: model.point(name) == nil ? "circle" : "checkmark.circle.fill").tag(name)
                        }
                    }
                    .pickerStyle(.menu)
                    .frame(minHeight: Theme.minTouch)
                    Text("Chạm vào: \(CourtNames.title(model.target))").font(.subheadline.weight(.semibold))
                    MiniCourt(done: Set(model.points.map(\.name)), target: model.target, visible: visible) { model.target = $0 }
                        .frame(maxHeight: 240)
                        .frame(maxWidth: .infinity)
                    if model.point(model.target) == nil {
                        Button("Không thấy điểm này, bỏ qua", systemImage: "forward") { model.skip() }.frame(minHeight: Theme.minTouch)
                    } else {
                        nudges
                    }
                    if !visible.isEmpty {
                        Text("Vùng xanh trên sân nhỏ là chỗ máy nhìn thấy.").font(.footnote).foregroundStyle(.secondary)
                    }
                }
                .padding(12)
            }
            VStack(alignment: .leading, spacing: 8) {
                HStack {
                    Text("\(model.points.count) điểm").font(.headline.monospacedDigit())
                    Spacer()
                    if model.points.count > TennisConfig.homographyMinPoints, let solution = model.solution {
                        Text("Lệch \(Format.number(solution.rmsM * 100)) cm").monospacedDigit().foregroundStyle(tint(solution.rmsM))
                    }
                }
                Text(model.advice).font(.footnote).foregroundStyle(.secondary).fixedSize(horizontal: false, vertical: true)
                Button("Tiếp tục") {
                    guard let record = model.record(validFrom: validFrom) else { return }
                    onDone(record)
                    dismiss()
                }
                .buttonStyle(.primary)
                .disabled(!model.isReady)
            }
            .padding(12)
        }
    }

    private var nudges: some View {
        VStack(alignment: .leading, spacing: 4) {
            Text("Nhích từng điểm ảnh").font(.footnote).foregroundStyle(.secondary)
            HStack(spacing: 4) {
                nudge("arrow.left", "Sang trái", -1, 0)
                nudge("arrow.up", "Lên", 0, -1)
                nudge("arrow.down", "Xuống", 0, 1)
                nudge("arrow.right", "Sang phải", 1, 0)
                Spacer()
                Button("Xoá điểm này", systemImage: "trash", role: .destructive) { model.removeTarget() }
                    .labelStyle(.iconOnly)
                    .frame(width: Theme.minTouch, height: Theme.minTouch)
            }
        }
    }

    private func nudge(_ symbol: String, _ title: String, _ dx: Double, _ dy: Double) -> some View {
        Button(title, systemImage: symbol) { model.nudge(dx: dx, dy: dy) }
            .labelStyle(.iconOnly)
            .frame(width: Theme.minTouch, height: Theme.minTouch)
            .background(.quaternary, in: RoundedRectangle(cornerRadius: 10))
            .buttonRepeatBehavior(.enabled)
    }

    private var visible: [Point2] {
        guard model.isReady, let solution = model.solution else { return [] }
        return CalibrationSolver.visibleCells(solution.homography, width: model.width, height: model.height)
    }

    private func tint(_ rms: Double) -> Color {
        switch CalibrationSolver.quality(rms) {
        case .good: return .green
        case .fair: return .orange
        case .poor, .bad: return .red
        }
    }

    private func clamp(_ p: CGPoint, _ size: CGSize) -> CGPoint {
        CGPoint(x: min(max(0, p.x), size.width), y: min(max(0, p.y), size.height))
    }
}
