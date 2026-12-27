import SwiftUI
import TennisCore

@MainActor
struct SetupPanel: View {
    @Bindable var model: CaptureModel
    @Binding var showsGuide: Bool
    let onCalibrate: () -> Void

    var body: some View {
        @Bindable var settings = model.app.settings
        VStack(spacing: 12) {
            if case .warn(let text) = model.monitor.verdict { Notice(level: .warning, text: text) }
            if case .stop(let text) = model.monitor.verdict { Notice(level: .error, text: "Chưa quay được lúc này. " + text.replacingOccurrences(of: " nên đã dừng quay. Video đã được lưu.", with: ".")) }

            Card("1 · Đặt máy") {
                Text("Đặt sau góc sân, cách vạch cuối khoảng 6 m, cao từ đầu người trở lên, chếch vào giữa sân. Canh vạch sân gần trùng khung vàng.")
                    .font(.subheadline)
                Toggle("Hiện khung sân mẫu", isOn: $showsGuide)
                Picker("Góc đặt máy", selection: $settings.guideCorner) {
                    Text("Góc trái").tag(CourtGuide.Corner.left.rawValue)
                    Text("Góc phải").tag(CourtGuide.Corner.right.rawValue)
                }
                .pickerStyle(.segmented)
                if CaptureEngine.Lens.hasUltraWide {
                    Picker("Ống kính", selection: Binding(get: { settings.wideLens }, set: { wide in Task { await model.changeLens(wide: wide) } })) {
                        Text("1×").tag(false)
                        Text("0,5× (góc rộng)").tag(true)
                    }
                    .pickerStyle(.segmented)
                    .disabled(model.phase != .ready)
                }
                Button {
                    Task { await model.checkFraming() }
                } label: {
                    HStack {
                        Label("Kiểm tra người trong hình", systemImage: "figure.tennis")
                        if model.isCheckingFraming { Spacer(); ProgressView() }
                    }
                    .frame(maxWidth: .infinity, minHeight: Theme.minTouch, alignment: .leading)
                }
                .disabled(model.isCheckingFraming || model.phase != .ready)
                if let framing = model.framing { Notice(level: framing.isGood ? .info : .warning, text: framing.message) }
            }

            Card("2 · Hiệu chuẩn sân") {
                if let calibration = model.calibration {
                    Notice(level: .info, text: "Đã chạm \(calibration.points.count) điểm, lệch trung bình \(Format.number(calibration.rmsM * 100)) cm. Vạch xanh phải trùng vạch thật.")
                } else {
                    Text("Chạm vào các giao điểm vạch trên hình để app đổi được điểm ảnh ra mét.").font(.subheadline)
                }
                Button(model.calibration == nil ? "Hiệu chuẩn" : "Hiệu chuẩn lại", systemImage: "viewfinder", action: onCalibrate)
                    .frame(minHeight: Theme.minTouch)
                    .disabled(!model.isLandscape || model.phase != .ready)
                Toggle("Khoá nét, sáng, màu", isOn: Binding(get: { model.isLocked }, set: { value in Task { await model.setLocked(value) } }))
                    .disabled(model.phase != .ready)
                if model.isLocked {
                    Text("Mở khoá thì phải hiệu chuẩn lại. Khi bấm Start, app luôn khoá.").font(.footnote).foregroundStyle(.secondary)
                }
            }

            Card("3 · Apple Watch") {
                WatchStatusLabel(link: model.app.link)
                Text("Mở app trên Watch trước. Bấm Start ở đây thì Watch cũng bắt đầu. Không kết nối được thì bấm Start riêng trên Watch, app sẽ ghép hai bản ghi sau.")
                    .font(.footnote).foregroundStyle(.secondary)
            }

            Card("4 · Buổi này") {
                TextField("Bài tập, ví dụ: thuận tay chéo sân", text: $settings.lastDrill)
                    .textFieldStyle(.roundedBorder)
                    .frame(minHeight: Theme.minTouch)
                    .submitLabel(.done)
                Text("Đặt cùng một tên cho các buổi tập cùng bài để so được đầu và cuối buổi.").font(.footnote).foregroundStyle(.secondary)
                trialPicker
                Toggle("Mọi người có mặt trong hình đã đồng ý cho quay", isOn: $model.consentGiven)
            }

            Card("5 · Vỗ tay sau khi bấm Start") { ClapRhythm() }
        }
        .padding(12)
    }

    @ViewBuilder private var trialPicker: some View {
        let open = model.app.trials.filter { $0.nextIndex != nil }
        if !open.isEmpty {
            Picker("Phiên thử nghiệm", selection: Binding(get: { model.trialling?.trial.id }, set: { id in model.choose(open.first { $0.id == id }) })) {
                Text("Không").tag(String?.none)
                ForEach(open) { Text($0.name).tag(String?.some($0.id)) }
            }
            .frame(minHeight: Theme.minTouch)
        }
    }
}
