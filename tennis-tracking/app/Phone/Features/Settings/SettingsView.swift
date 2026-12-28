import SwiftUI

@MainActor
struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var model: CoreMLClassifier?

    var body: some View {
        NavigationStack {
            Form {
                Group {
                    Section("Người chơi") { HandPickers(racket: Bindable(app.settings).racketHand, watch: Bindable(app.settings).watchWrist) }
                    devices
                    about
                }
                .listRowBackground(Palette.surface)
            }
            .scrollContentBackground(.hidden)
            .screenBackground()
            .navigationTitle("Cài đặt")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
            .task { model = (try? await CoreMLClassifier.bundled(Wrist.racket)) as? CoreMLClassifier }
        }
    }

    private var devices: some View {
        Section("Máy") {
            WatchStatusLabel(link: app.link)
            LabeledContent("Dung lượng các buổi", value: Format.bytes((app.sessions ?? []).reduce(0) { $0 + $1.bytes }))
            MoreText(PrivacyText.paragraphs, title: PrivacyText.title)
        }
    }

    private var about: some View {
        Section("App") {
            if let model {
                LabeledContent("Bản đoán loại cú", value: model.version)
                if let credit = model.credit {
                    MoreText(["Phần đoán loại cú được dạy từ dữ liệu: \(credit).", "Tín hiệu đã được cắt, đổi đơn vị và lấy mẫu lại."], title: "Nguồn dữ liệu dạy")
                }
            }
            Button("Xem lại phần giới thiệu") {
                dismiss()
                app.settings.introSeen = false
            }
            .buttonStyle(.text)
        }
    }
}
