import SwiftUI

@MainActor
struct SettingsView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            Form {
                Section("Người chơi") { HandPickers(settings: app.settings) }
                Section {
                    LabeledContent("Dữ liệu các buổi", value: Format.bytes((app.sessions ?? []).reduce(0) { $0 + $1.bytes }))
                    WatchStatusLabel(link: app.link)
                } header: {
                    Text("Máy")
                } footer: {
                    Text("Mọi thứ nằm trên iPhone và Watch. App không dùng mạng. Xoá từng buổi trong danh sách buổi chơi.")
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
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } } }
        }
    }
}
