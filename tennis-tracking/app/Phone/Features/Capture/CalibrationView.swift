import SwiftUI
import TennisCore

/// Tap the crossings of the court lines on a still picture (feature P5).
@MainActor
struct CalibrationView: View {
    let image: CGImage
    let validFrom: Double
    /// `nil` when the lens is not known, or not one the finder was tried with.
    let finder: CourtLineFinder?
    let onDone: (CalibrationRecord) -> Void
    @State private var model: CalibrationModel
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize

    /// `place`: where the phone stands, as far as is known. `model`: points tapped before; `nil` starts from nothing.
    init(image: CGImage, validFrom: Double, place: CameraPlace = .corner, model: CalibrationModel? = nil, finder: CourtLineFinder? = nil,
         onDone: @escaping (CalibrationRecord) -> Void) {
        self.image = image
        self.validFrom = validFrom
        self.finder = finder
        self.onDone = onDone
        _model = State(initialValue: model ?? CalibrationModel(width: Double(image.width), height: Double(image.height), place: place))
    }

    var body: some View {
        FieldLayout {
            header
            TapPicture(image: image, model: model)
            pointTools
        } panel: {
            if typeSize.isAccessibilitySize {
                // The court would shrink to a stamp between lines this tall.
                PanelScroll {
                    court.frame(height: 240)
                    result
                }
            } else {
                court.frame(maxHeight: .infinity)
                result
            }
            Button { Task { await finish() } } label: {
                if model.isSnapping { ProgressView() } else { Text(model.isSnapped ? "Dùng vạch này" : "Tiếp tục") }
            }
            .buttonStyle(.field).disabled(!model.isReady)
            if model.isSnapped { Button("Về điểm tôi chạm") { model.returnToTaps() }.buttonStyle(.text(Palette.ink)) }
        }
        .disabled(model.isSnapping)
        .fieldScreen()
        .preferredColorScheme(.dark)
    }

    private var court: some View {
        MiniCourt(place: model.place, done: Set(model.points.map(\.name)), target: model.target, worst: model.worst, visible: model.visible) { model.target = $0 }
            .frame(maxWidth: .infinity)
    }

    /// Lines the app has pulled are looked at first, and used at the next press.
    private func finish() async {
        if let finder, await model.snap(with: finder) { return }
        guard let record = model.record(validFrom: validFrom) else { return }
        onDone(record)
        dismiss()
    }

    /// What to tap now is the title of the screen.
    private var header: some View {
        HStack(spacing: Space.m) {
            Button("Huỷ") { dismiss() }.buttonStyle(.text(Palette.ink))
            VStack(spacing: 0) {
                if !typeSize.isAccessibilitySize { Text("Chạm vào").font(.footnote).foregroundStyle(Palette.faint) }
                Text(model.title(model.target))
                    .font(.headline)
                    .foregroundStyle(Palette.ball)
                    .minimumScaleFactor(0.7)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .combine)
            Menu {
                Picker("Máy đặt ở đâu", selection: Binding(get: { model.place }, set: { model.move(to: $0) })) {
                    ForEach(CameraPlace.allCases, id: \.self) { Text($0.title).tag($0) }
                }
                Button("Xoá mọi điểm", systemImage: "trash", role: .destructive) { model.removeAll() }
            } label: {
                Image(systemName: "ellipsis.circle").font(.title3).frame(width: Touch.small, height: Touch.small).contentShape(Rectangle())
            }
            .tint(Palette.ink)
            .accessibilityLabel("Thêm")
        }
    }

    // MARK: Under the picture

    @ViewBuilder private var pointTools: some View {
        if model.point(model.target) == nil {
            Button("Không thấy? Bỏ qua điểm này") { model.skip() }.buttonStyle(.text(Palette.ink))
        } else {
            SideBySide(alignment: .center) {
                HStack(spacing: Space.s) {
                    nudge("arrow.left", "Sang trái", -1, 0)
                    nudge("arrow.up", "Lên", 0, -1)
                    nudge("arrow.down", "Xuống", 0, 1)
                    nudge("arrow.right", "Sang phải", 1, 0)
                }
            } trailing: {
                HStack(spacing: Space.l) {
                    if model.old.contains(model.target) { Button("Đúng rồi") { model.accept() }.buttonStyle(.text(Palette.ink)) }
                    Button("Xoá điểm") { model.removeTarget() }.buttonStyle(.text(Palette.danger))
                }
            }
        }
    }

    private func nudge(_ symbol: String, _ title: String, _ dx: Double, _ dy: Double) -> some View {
        Button { model.nudge(dx: dx, dy: dy) } label: {
            Image(systemName: symbol)
                .font(.headline)
                .frame(width: Touch.button, height: Touch.button)
                .background(Palette.sunken, in: RoundedRectangle(cornerRadius: Radius.button, style: .continuous))
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .buttonRepeatBehavior(.enabled)
        .accessibilityLabel(title)
        .accessibilityHint("Nhích một điểm ảnh")
    }

    // MARK: How well the points fit

    private var result: some View {
        VStack(spacing: Space.xs) {
            if let fit = model.fit, !model.isUntouched {
                StatusPill(severity: fit.readiness, text: fit.text)
            } else {
                Text("\(model.points.count)/\(model.place.minPoints) điểm").font(.headline.monospacedDigit()).contentTransition(.numericText())
            }
            Text(model.advice + (model.visible.isEmpty ? "" : " Vùng sáng trên sân là chỗ máy thấy.")).font(.footnote).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }
}
