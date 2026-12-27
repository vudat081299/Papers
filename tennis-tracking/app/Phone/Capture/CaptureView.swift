import SwiftUI
import TennisCore

@MainActor
struct CaptureView: View {
    @State private var model: CaptureModel
    @State private var snapshot: Snapshot?
    @State private var showsGuide = true
    @State private var isDimmed = false
    @State private var asksToStop = false
    @State private var asksWithoutCalibration = false
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL
    private let onFinished: (String) -> Void

    init(app: AppModel, onFinished: @escaping (String) -> Void) {
        _model = State(initialValue: CaptureModel(app: app))
        self.onFinished = onFinished
    }

    var body: some View {
        ZStack {
            switch model.phase {
            case .denied(let camera): denied(camera: camera)
            case .failed(let text): failed(text)
            case .finished(let id): finished(id)
            default: camera
            }
        }
        .task { if model.phase == .preparing { await model.open() } }
        .onDisappear {
            // The calibration cover may count as leaving; the camera must stay as it is behind it.
            if snapshot == nil { model.close() }
        }
        .fullScreenCover(item: $snapshot) { snapshot in
            CalibrationView(image: snapshot.image, validFrom: snapshot.time) { record in
                Task { await model.useCalibration(record) }
            }
        }
        .errorAlert("Có lỗi", message: $model.error)
        .interactiveDismissDisabled(model.isBusy)
        .persistentSystemOverlays(model.isRecording ? .hidden : .automatic)
    }

    // MARK: Camera

    private var camera: some View {
        GeometryReader { proxy in
            let isWide = proxy.size.width > proxy.size.height
            let layout = isWide ? AnyLayout(HStackLayout(spacing: 0)) : AnyLayout(VStackLayout(spacing: 0))
            layout {
                picture
                    .frame(maxWidth: .infinity)
                    .frame(maxHeight: isWide ? .infinity : proxy.size.width * 9 / 16)
                panel
                    .frame(width: isWide ? min(360, proxy.size.width * 0.38) : nil)
                    .frame(maxHeight: .infinity)
                    .background(Color(.systemGroupedBackground))
            }
        }
        .background(.black)
        .overlay {
            if isDimmed { dimmed }
        }
        .confirmationDialog("Dừng quay?", isPresented: $asksToStop, titleVisibility: .visible) {
            Button("Stop", role: .destructive) { Task { await model.stop() } }
            Button("Quay tiếp", role: .cancel) {}
        } message: {
            Text("Nhớ vỗ tay ba cái trước máy một lần nữa rồi hãy dừng. Hai cụm vỗ tay giúp khớp giờ chắc hơn.")
        }
        .confirmationDialog("Chưa hiệu chuẩn sân", isPresented: $asksWithoutCalibration, titleVisibility: .visible) {
            Button("Cứ bắt đầu") { Task { await model.start() } }
            Button("Để tôi hiệu chuẩn", role: .cancel) {}
        } message: {
            Text("Bạn vẫn quay được và hiệu chuẩn sau trên video. Chưa hiệu chuẩn thì app chưa tính được chỗ đứng.")
        }
    }

    private var picture: some View {
        ZStack {
            CameraPreview(model: model)
            if model.isLandscape {
                if let calibration = model.calibration {
                    CourtLines(lines: CourtLines.projected(calibration), color: .green)
                } else if showsGuide, !model.isBusy {
                    CourtLines(lines: CourtGuide.lines(corner: corner, zoom: model.app.settings.wideLens ? 0.53 : 1), dashed: true)
                }
            }
            if model.phase == .preparing { ProgressView().tint(.white).controlSize(.large) }
            if !model.isLandscape, model.phase == .ready { turnPhone }
        }
        .aspectRatio(16 / 9, contentMode: .fit)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(model.calibration == nil ? "Hình từ camera, có khung sân mẫu để canh" : "Hình từ camera, có vạch sân đã hiệu chuẩn")
    }

    private var corner: CourtGuide.Corner { CourtGuide.Corner(rawValue: model.app.settings.guideCorner) ?? .left }

    private var turnPhone: some View {
        VStack(spacing: 8) {
            Image(systemName: "rectangle.landscape.rotate").font(.largeTitle)
            Text("Xoay ngang iPhone để quay").font(.headline)
        }
        .foregroundStyle(.white)
        .padding(20)
        .background(.black.opacity(0.7), in: RoundedRectangle(cornerRadius: 16))
    }

    private var dimmed: some View {
        Color.black
            .ignoresSafeArea()
            .overlay {
                VStack(spacing: 6) {
                    Label("Vẫn đang quay", systemImage: "record.circle").foregroundStyle(.red)
                    Text("Chạm để sáng lại").foregroundStyle(.white.opacity(0.7))
                }
                .font(.subheadline)
            }
            .onTapGesture { isDimmed = false }
            .accessibilityElement(children: .combine)
            .accessibilityAddTraits(.isButton)
            .accessibilityAction { isDimmed = false }
    }

    private var panel: some View {
        VStack(spacing: 0) {
            HStack {
                if !model.isBusy {
                    Button("Đóng", systemImage: "xmark") { dismiss() }
                        .labelStyle(.iconOnly)
                        .font(.headline)
                        .frame(width: Theme.minTouch, height: Theme.minTouch)
                }
                Text(model.isBusy ? "Đang quay" : "Chuẩn bị quay").font(.headline)
                Spacer()
            }
            .padding(.horizontal, 8)
            .frame(minHeight: Theme.minTouch)
            ScrollView {
                if model.isBusy {
                    RecordingPanel(model: model, onCalibrate: calibrate, onDim: { isDimmed = true })
                } else {
                    SetupPanel(model: model, showsGuide: $showsGuide, onCalibrate: calibrate)
                }
            }
            action.padding(12)
        }
    }

    @ViewBuilder private var action: some View {
        switch model.phase {
        case .recording:
            Button("Stop") { asksToStop = true }.buttonStyle(.primary(.red))
        case .starting, .finishing:
            HStack(spacing: 10) {
                ProgressView()
                Text(model.phase == .starting ? "Đang bắt đầu…" : "Đang đóng file video…")
            }
            .frame(minHeight: 52)
        default:
            VStack(spacing: 6) {
                Button("Start") {
                    if model.calibration == nil { asksWithoutCalibration = true } else { Task { await model.start() } }
                }
                .buttonStyle(.primary)
                .disabled(!model.canStart)
                if let hint { Text(hint).font(.footnote).foregroundStyle(.secondary).multilineTextAlignment(.center) }
            }
        }
    }

    private var hint: String? {
        guard model.phase == .ready else { return nil }
        if !model.isLandscape { return "Xoay ngang iPhone để bắt đầu." }
        if !model.consentGiven { return "Xác nhận mọi người đã đồng ý để bắt đầu." }
        return nil
    }

    private func calibrate() { Task { snapshot = await model.freezeForCalibration() } }

    // MARK: Other states

    private func denied(camera: Bool) -> some View {
        ContentUnavailableView {
            Label(camera ? "Chưa được dùng camera" : "Chưa được dùng micro", systemImage: camera ? "video.slash" : "mic.slash")
        } description: {
            Text(camera ? "App cần camera để quay buổi chơi. Video chỉ nằm trên iPhone này."
                 : "App cần tiếng vỗ tay trong video để khớp giờ với Watch. Tiếng chỉ nằm trên iPhone này.")
        } actions: {
            Button("Mở Cài đặt") { if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) } }
                .buttonStyle(.borderedProminent)
            Button("Đóng") { dismiss() }
        }
        .background(Color(.systemBackground))
    }

    private func failed(_ text: String) -> some View {
        ContentUnavailableView {
            Label("Camera chưa dùng được", systemImage: "exclamationmark.triangle")
        } description: {
            Text(text)
        } actions: {
            Button("Thử lại") { Task { await model.open() } }.buttonStyle(.borderedProminent)
            Button("Đóng") { dismiss() }
        }
        .background(Color(.systemBackground))
    }

    private func finished(_ id: String) -> some View {
        FinishedView(app: model.app, sessionID: id) {
            onFinished($0)
            dismiss()
        } onNext: {
            Task { await model.prepareNext() }
        }
    }
}

extension Snapshot: Identifiable {
    var id: Double { time }
}
