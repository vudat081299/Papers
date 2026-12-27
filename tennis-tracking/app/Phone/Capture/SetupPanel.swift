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
            if case .pause(let reason) = model.monitor.verdict { Notice(level: .error, text: "Chưa quay được lúc này: \(reason.reason).") }
            if case .stop(let text) = model.monitor.verdict { Notice(level: .error, text: "Chưa quay được lúc này. " + text.replacingOccurrences(of: " nên đã dừng quay. Video đã được lưu.", with: ".")) }

            Card("1 · Đặt máy") {
                Text("Đặt sau góc sân phía thuận tay của bạn, cách vạch cuối khoảng 6 m, cao từ đầu người trở lên, chếch vào giữa sân. Dùng chân máy hoặc kẹp gắn hàng rào. Canh vạch sân gần trùng khung vàng.")
                    .font(.subheadline)
                Text("Nhiều sân chỉ có khoảng 5,5 m sau vạch cuối. Khi đó kẹp máy lên hàng rào và dùng ống 0,5×: ở 1× máy chỉ thấy khoảng 7 trong 11 m bề ngang sân ở vạch cuối.")
                    .font(.footnote).foregroundStyle(.secondary)
                Toggle("Hiện khung sân mẫu", isOn: $showsGuide)
                Picker("Góc đặt máy", selection: $settings.guideCorner) {
                    Text("Góc trái").tag(CourtGuide.Corner.left.rawValue)
                    Text("Góc phải").tag(CourtGuide.Corner.right.rawValue)
                }
                .pickerStyle(.segmented)
                if settings.guideCorner != forehandCorner.rawValue {
                    Text("Bạn cầm vợt tay \(settings.racketHand == .right ? "phải" : "trái"): góc \(forehandCorner == .right ? "phải" : "trái") là phía thuận tay.")
                        .font(.footnote).foregroundStyle(.secondary)
                }
                if CaptureEngine.Lens.hasUltraWide {
                    Picker("Ống kính", selection: Binding(get: { model.usesWideLens }, set: { wide in Task { await model.changeLens(wide: wide) } })) {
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

            Card("2 · Đánh dấu vạch sân") {
                if let calibration = model.calibration {
                    Notice(level: .info, text: "Đã chạm \(calibration.points.count) điểm, lệch trung bình \(Format.number(calibration.rmsM * 100)) cm. Vạch xanh phải trùng vạch thật.")
                } else {
                    Text("Chạm vào các giao điểm vạch trên hình để app đổi được điểm ảnh ra mét.").font(.subheadline)
                }
                Button(model.calibration == nil ? "Đánh dấu vạch sân" : "Đánh dấu lại vạch sân", systemImage: "viewfinder", action: onCalibrate)
                    .frame(minHeight: Theme.minTouch)
                    .disabled(!model.isLandscape || model.phase != .ready)
                Toggle("Khoá nét", isOn: Binding(get: { model.isLocked }, set: { value in Task { await model.setLocked(value) } }))
                    .disabled(model.phase != .ready)
                if model.isLocked {
                    Text("Mở khoá thì phải đánh dấu lại. Khi bấm Start, app luôn khoá nét. Sáng và màu vẫn tự chỉnh.").font(.footnote).foregroundStyle(.secondary)
                }
            }

            Card("3 · Apple Watch") {
                WatchStatusLabel(link: model.app.link)
                Text("Bấm Start ở đây thì iPhone mở app trên Watch và bảo Watch ghi. Chờ tới khi hết cảnh báo đỏ rồi hãy chơi. Lần đầu, mở app trên Watch một lần để cho phép.")
                    .font(.footnote).foregroundStyle(.secondary)
                if model.healthIsRefused { Notice(level: .warning, text: WatchLauncher.refusedText) }
                if model.isOnWrongWrist {
                    Notice(level: .warning, text: "Watch không ở tay cầm vợt. Đeo tay này app vẫn tìm ra phần lớn cú, nhưng không có tốc độ vung và không phân biệt được vô-lê. Muốn đủ thì đổi tay đeo trước khi chơi, rồi đổi cổ tay trong Cài đặt của Watch, mục Cài đặt chung, Hướng.")
                }
            }

            Card("4 · Buổi này") {
                TextField("Bài tập, ví dụ: thuận tay chéo sân", text: $settings.lastDrill)
                    .textFieldStyle(.roundedBorder)
                    .frame(minHeight: Theme.minTouch)
                    .submitLabel(.done)
                Text("Đặt cùng một tên cho các buổi tập cùng bài để so được đầu và cuối buổi.").font(.footnote).foregroundStyle(.secondary)
                trialPicker
                Toggle("Mọi người trên sân đã biết và đồng ý bị quay, có cả tiếng", isOn: $model.consentGiven)
            }

            Card("5 · Vỗ tay sau khi bấm Start") { ClapRhythm() }
        }
        .padding(12)
    }

    private var forehandCorner: CourtGuide.Corner { model.app.settings.racketHand == .right ? .right : .left }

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
