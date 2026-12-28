import SwiftUI
import TennisCore

struct ProfileView: View {
    @Environment(WatchModel.self) private var model
    @State private var playerID = ""

    var body: some View {
        Form {
            Section {
                TextField("Mã người chơi", text: $playerID)
                    .onSubmit(save)
                Picker("Tay cầm vợt", selection: hand) {
                    Text("Tay phải").tag(Hand.right)
                    Text("Tay trái").tag(Hand.left)
                }
            } footer: {
                Text("Dùng khi bắt đầu từ Watch. Bắt đầu từ iPhone thì lấy theo iPhone. Đang đeo ở tay \(DeviceStatus.wrist.title), theo cài đặt của đồng hồ. Đổi tay thì đổi cả trong Cài đặt của Watch, mục Cài đặt chung, Hướng.")
            }
        }
        .navigationTitle("Người đeo")
        .onAppear { playerID = model.profile.playerID }
        .onDisappear(perform: save)
    }

    private var hand: Binding<Hand> {
        Binding {
            model.profile.racketHand
        } set: { new in
            var profile = model.profile
            profile.racketHand = new
            model.updateProfile(profile)
        }
    }

    private func save() {
        let id = playerID.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !id.isEmpty else { return }
        var profile = model.profile
        profile.playerID = id
        model.updateProfile(profile)
    }
}
