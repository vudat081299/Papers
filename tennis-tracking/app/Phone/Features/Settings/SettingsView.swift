import SwiftUI
import TennisCore

@MainActor
struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var model: CoreMLClassifier?

    var body: some View {
        SheetPage("Cài đặt", exit: .done, detents: [.large]) {
            Card("Người chơi") { HandPickers(racket: Bindable(app.settings).racketHand, watch: Bindable(app.settings).watchWrist) }
            filming
            live
            BodyCard(settings: app.settings, sync: app.body)
            HeartMaxCard(settings: app.settings)
            CardFrame("Tài khoản") { CardPart { AccountRow(cloud: app.cloud) } }
            devices
            about
        }
        .task { await app.body.refresh(asks: true) }
        .task { model = (try? await CoreMLClassifier.bundled(Wrist.racket)) as? CoreMLClassifier }
    }

    private var filming: some View {
        CardFrame("Quay video") {
            CardPart {
                NavigationLink { CaptureOptionsView(settings: app.settings) } label: { RowLabel("Cách quay", symbol: "video") }.buttonStyle(.plain)
            }
        }
    }

    private var live: some View {
        CardFrame("Xem trực tiếp") {
            OptionRow("Nhịp gửi trực tiếp", LiveInterval.allCases.map { ($0, $0.name) }, Bindable(app.settings).liveInterval,
                      note: "Hình trễ \(app.settings.liveInterval.expectedDelay) so với lúc vung. Gửi thưa thì Watch đỡ việc, hình trễ hơn.")
        }
    }

    private var devices: some View {
        CardFrame("Máy") {
            CardPart { WatchStatusLabel(link: app.link) }
            CardPart(spacing: Space.xs) {
                ValueRow("Dung lượng các buổi", Format.bytes((app.sessions ?? []).reduce(0) { $0 + $1.bytes }))
                Text("Gần hết chỗ? Mở một buổi cũ, bấm nút ba chấm, chọn Chỉ xoá video. Số liệu vẫn còn.").smallPrint()
            }
            CardPart { MoreText(PrivacyText.paragraphs, title: PrivacyText.title) }
        }
    }

    private var about: some View {
        CardFrame("App") {
            CardPart { Button("Xem lại phần giới thiệu", action: showIntro).buttonStyle(.text).tightTouch() }
            if let credit = model?.credit {
                CardPart {
                    MoreText(["Phần đoán loại cú được dạy từ dữ liệu: \(credit).", "Tín hiệu đã được cắt, đổi đơn vị và lấy mẫu lại."], title: "Nguồn dữ liệu dạy")
                }
            }
        }
    }

    private func showIntro() {
        dismiss()
        app.settings.introSeen = false
    }
}
