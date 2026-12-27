import SwiftUI

@MainActor
struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var model: CoreMLClassifier?

    var body: some View {
        NavigationStack {
            Form {
                Section("Người chơi") { HandPickers(racket: Bindable(app.settings).racketHand, watch: Bindable(app.settings).watchWrist) }
                Section {
                    LabeledContent("Dữ liệu các buổi", value: Format.bytes((app.sessions ?? []).reduce(0) { $0 + $1.bytes }))
                    WatchStatusLabel(link: app.link)
                } header: {
                    Text("Máy")
                } footer: {
                    Text("Mọi thứ nằm trên iPhone và Watch. App không dùng mạng. Bản sao lưu iPhone của bạn, nếu có bật, chứa nhãn, kết quả và dữ liệu cổ tay, không chứa video. Xoá từng buổi trong danh sách buổi chơi.")
                }
                if let model {
                    Section {
                        LabeledContent("Phiên bản", value: model.version)
                    } header: {
                        Text("Phần đoán loại cú")
                    } footer: {
                        if let credit = model.credit { Text("Dạy từ dữ liệu: \(credit). Tín hiệu đã được cắt, đổi đơn vị và lấy mẫu lại.") }
                    }
                }
                Section {
                    Button("Xem lại phần giới thiệu") {
                        dismiss()
                        app.settings.introSeen = false
                    }
                    .frame(minHeight: Theme.minTouch)
                }
            }
            .navigationTitle("Cài đặt")
            .task { model = (try? await CoreMLClassifier.bundled(Wrist.racket)) as? CoreMLClassifier }
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
    }
}
