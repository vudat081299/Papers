import SwiftUI
import TennisCore

@MainActor
struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var model: CoreMLClassifier?

    var body: some View {
        SheetPage("Cài đặt", exit: .done, detents: [.large]) {
            CardFrame { AccountRow(cloud: app.cloud) }
            HandPickers(racket: Bindable(app.settings).racketHand, watch: Bindable(app.settings).watchWrist, title: "Người chơi")
            CardFrame { health }
            filming
            devices
            about
        }
        .task { await app.body.refresh(asks: true) }
        .task { model = (try? await CoreMLClassifier.bundled(Wrist.racket)) as? CoreMLClassifier }
    }

    private var health: some View {
        NavigationLink { HealthSettingsView(app: app) } label: {
            RowLabel("Sức khoẻ", "Năm sinh, chiều cao, nhịp tim tối đa", symbol: "heart.fill", tint: Palette.signRed)
        }
        .buttonStyle(.row)
    }

    private var filming: some View {
        CardFrame("Ghi buổi chơi", footer: "Xem trực tiếp trễ \(app.settings.liveInterval.expectedDelay) so với lúc vung. Gửi thưa thì Watch đỡ việc, hình trễ hơn.") {
            NavigationLink { CaptureOptionsView(settings: app.settings) } label: {
                RowLabel("Cách quay", symbol: "video.fill", tint: Palette.signCoral, value: "\(app.settings.capture.framesPerSecond) hình/giây")
            }
            .buttonStyle(.row)
            ChoiceRow("Gửi trực tiếp mỗi", symbol: "dot.radiowaves.left.and.right", tint: Palette.signBlue, LiveInterval.allCases.map { ($0, $0.name) },
                      Bindable(app.settings).liveInterval)
        }
    }

    private var devices: some View {
        CardFrame("Máy", footer: "Gần hết chỗ? Mở một buổi cũ, bấm nút ba chấm, chọn Chỉ xoá video. Số liệu vẫn còn.") {
            WatchStatusRow(link: app.link)
            RowLabel("Dung lượng các buổi", symbol: "internaldrive.fill", tint: Palette.signGrey, value: Format.bytes((app.sessions ?? []).reduce(0) { $0 + $1.bytes }), end: .none)
        }
    }

    private var about: some View {
        CardFrame("App") {
            TextRow(PrivacyText.title, symbol: "hand.raised.fill", tint: Palette.signBlue, PrivacyText.paragraphs)
            if let credit = model?.credit {
                TextRow("Nguồn dữ liệu dạy", symbol: "books.vertical.fill", tint: Palette.signViolet,
                        ["Phần đoán loại cú được dạy từ dữ liệu: \(credit).", "Tín hiệu đã được cắt, đổi đơn vị và lấy mẫu lại."])
            }
            Button(action: showIntro) { RowLabel("Xem lại phần giới thiệu", symbol: "lightbulb.fill", tint: Palette.signAmber) }.buttonStyle(.row)
        }
    }

    private func showIntro() {
        dismiss()
        app.settings.introSeen = false
    }
}
