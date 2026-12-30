import SwiftUI
import TennisCore

/// Drag the court onto the lines of a still picture (feature P5).
@MainActor
struct CalibrationView: View {
    let image: CGImage
    let validFrom: Double
    let onDone: (CalibrationRecord) -> Void
    @State private var model: CalibrationModel
    @Environment(\.dismiss) private var dismiss
    @Environment(\.dynamicTypeSize) private var typeSize

    init(image: CGImage, validFrom: Double, model: CalibrationModel, onDone: @escaping (CalibrationRecord) -> Void) {
        self.image = image
        self.validFrom = validFrom
        self.onDone = onDone
        _model = State(initialValue: model)
    }

    var body: some View {
        FieldLayout {
            header
            CourtBoard(image: image, model: model)
            tools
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
            buttons
        }
        .disabled(model.isSnapping)
        .fieldScreen()
        .preferredColorScheme(.dark)
    }

    private var court: some View {
        MiniCourt(place: model.place, points: model.check?.confirmed.map(\.name) ?? [], target: model.current, visible: model.visible).frame(maxWidth: .infinity)
    }

    /// The point under work is the title of the screen.
    private var header: some View {
        HStack(spacing: Space.m) {
            Button("Huỷ") { dismiss() }.buttonStyle(.text(Palette.ink))
            VStack(spacing: 0) {
                if !typeSize.isAccessibilitySize, model.current != nil {
                    Text(model.stage == .corners ? "Kéo vào vạch thật" : "Điểm này đúng chưa?").font(.footnote).foregroundStyle(Palette.faint)
                }
                Text(model.current.map { model.title($0) } ?? "Vạch sân")
                    .font(.headline)
                    .foregroundStyle(Palette.ball)
                    .minimumScaleFactor(0.7)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .multilineTextAlignment(.center)
            .frame(maxWidth: .infinity)
            .accessibilityElement(children: .combine)
            Menu {
                Picker("Máy đặt ở đâu", selection: Binding(get: { model.place }, set: { model.restart(at: $0) })) {
                    ForEach(CameraPlace.allCases, id: \.self) { Text($0.title).tag($0) }
                }
                Button("Kéo lại từ khung mẫu", systemImage: "arrow.counterclockwise") { model.restart(at: model.place) }
            } label: {
                Image(systemName: "ellipsis.circle").font(.title3).frame(width: Touch.small, height: Touch.small).contentShape(Rectangle())
            }
            .tint(Palette.ink)
            .accessibilityLabel("Thêm")
        }
    }

    // MARK: Under the picture

    @ViewBuilder private var tools: some View {
        if model.current != nil {
            SideBySide(alignment: .center) {
                HStack(spacing: Space.s) {
                    nudge("arrow.left", "Sang trái", -1, 0)
                    nudge("arrow.up", "Lên", 0, -1)
                    nudge("arrow.down", "Xuống", 0, 1)
                    nudge("arrow.right", "Sang phải", 1, 0)
                }
            } trailing: {
                if model.stage == .crossings { Button("Không thấy điểm này") { model.skip() }.buttonStyle(.text(Palette.ink)) }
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
        .accessibilityAction(named: "Nhích 20 điểm ảnh") { model.nudge(dx: dx * 20, dy: dy * 20) }
    }

    // MARK: How well the lines fit

    private var result: some View {
        VStack(spacing: Space.xs) {
            if let fit = model.fit { StatusPill(severity: fit.readiness, text: fit.text) }
            Text(model.advice).font(.footnote).multilineTextAlignment(.center).fixedSize(horizontal: false, vertical: true)
        }
        .frame(maxWidth: .infinity)
        .accessibilityElement(children: .combine)
    }

    @ViewBuilder private var buttons: some View {
        Button(action: goOn) {
            if model.isSnapping { ProgressView() } else { Text(model.isDone ? "Dùng vạch này" : model.stage == .corners ? "Tiếp tục" : "Đúng rồi") }
        }
        .buttonStyle(.field).disabled(!model.canGoOn)
        if model.stage != .corners { Button("Kéo lại bốn góc") { model.goBack() }.buttonStyle(.text(Palette.ink)) }
    }

    private func goOn() {
        guard model.isDone else {
            Task { await model.goOn() }
            return
        }
        guard let record = model.record(validFrom: validFrom) else { return }
        onDone(record)
        dismiss()
    }
}
