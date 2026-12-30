import SwiftUI

@MainActor
struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var model: CoreMLClassifier?

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: Space.l) {
                    Card("Người chơi") { HandPickers(racket: Bindable(app.settings).racketHand, watch: Bindable(app.settings).watchWrist) }
                    filming
                    HeartMaxCard(settings: app.settings)
                    CardFrame("Tài khoản") { CardPart { AccountRow(cloud: app.cloud) } }
                    devices
                    about
                }
                .padding(Space.l)
            }
            .scrollDismissesKeyboard(.interactively)
            .screenBackground()
            .navigationTitle("Cài đặt")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
            .task { model = (try? await CoreMLClassifier.bundled(Wrist.racket)) as? CoreMLClassifier }
        }
    }

    private var filming: some View {
        CardFrame("Quay video") {
            CardPart {
                NavigationLink { CaptureOptionsView(settings: app.settings) } label: { RowLabel("Số hình mỗi giây, màn hình, tiết kiệm pin", symbol: "video") }.buttonStyle(.plain)
            }
        }
    }

    private var devices: some View {
        CardFrame("Máy") {
            CardPart { WatchStatusLabel(link: app.link) }
            CardPart(spacing: Space.xs) {
                ValueRow("Dung lượng các buổi", Format.bytes((app.sessions ?? []).reduce(0) { $0 + $1.bytes }))
                Text("Gần hết chỗ? Mở một buổi cũ, bấm nút ba chấm, chọn Chỉ xoá video. Số liệu vẫn còn.").font(.footnote).foregroundStyle(Palette.faint)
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
