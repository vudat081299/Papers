import SwiftUI
import TennisCore

struct ReadyView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 8) {
                Button {
                    Task { await model.start() }
                } label: {
                    if model.phase == .starting {
                        ProgressView().frame(maxWidth: .infinity)
                    } else {
                        Label("Start", systemImage: "record.circle").frame(maxWidth: .infinity)
                    }
                }
                .buttonStyle(.borderedProminent)
                .tint(.green)
                .controlSize(.large)
                .disabled(model.phase != .ready)

                if let problem = model.problem {
                    Banner(text: problem.message, symbol: "exclamationmark.triangle.fill", tint: .orange) { model.dismissProblem() }
                }
                if let notice = model.notice {
                    Banner(text: notice, symbol: "info.circle.fill", tint: .blue) { model.dismissNotice() }
                }

                if model.isOnWrongWrist { WristWarning() }

                NavigationLink {
                    ProfileView()
                } label: {
                    VStack(alignment: .leading) {
                        Text(model.profile.playerID).lineLimit(1)
                        Text("Cầm vợt tay \(handName(model.profile.racketHand))").font(.footnote).foregroundStyle(.secondary)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .buttonBorderShape(.roundedRectangle)

                StatusLine(title: "Pin", value: battery, symbol: "battery.75percent",
                           isWarning: (model.device.battery ?? 1) <= RecorderLimits.lowBattery && !model.device.isCharging)
                StatusLine(title: "Bộ nhớ trống", value: storage, symbol: "internaldrive",
                           isWarning: (model.device.freeBytes ?? .max) < RecorderLimits.minFreeBytesToStart)
                StatusLine(title: "iPhone", value: model.isPhoneReachable ? "Đã kết nối" : "Chưa kết nối, vẫn ghi được",
                           symbol: "iphone", isWarning: false)
            }
        }
        .navigationTitle("Tennis")
        .task { await model.askPermission() }
    }

    private var battery: String {
        guard let battery = model.device.battery else { return "Chưa rõ" }
        return battery.formatted(.percent.precision(.fractionLength(0))) + (model.device.isCharging ? ", đang sạc" : "")
    }

    private var storage: String {
        model.device.freeBytes.map { $0.formatted(.byteCount(style: .file)) } ?? "Chưa rõ"
    }
}

/// Said before play, on this screen and while recording.
struct WristWarning: View {
    var body: some View {
        Label {
            Text("Watch đang ở tay \(handName(DeviceStatus.wrist)), không phải tay cầm vợt. Vẫn ghi được, nhưng app sẽ không có tốc độ vung và dễ sót cú hơn. Muốn đủ thì đổi tay, rồi đổi cổ tay trong Cài đặt của Watch, mục Cài đặt chung, Hướng.")
                .font(.footnote)
        } icon: {
            Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.orange)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }
}

func handName(_ hand: Hand) -> String { hand == .right ? "phải" : "trái" }

private struct StatusLine: View {
    let title: String
    let value: String
    let symbol: String
    let isWarning: Bool

    var body: some View {
        HStack(alignment: .firstTextBaseline) {
            Image(systemName: isWarning ? "exclamationmark.triangle.fill" : symbol)
                .foregroundStyle(isWarning ? Color.orange : Color.secondary)
                .accessibilityHidden(!isWarning)
                .accessibilityLabel("Cảnh báo")
            VStack(alignment: .leading) {
                Text(title).font(.caption2).foregroundStyle(.secondary)
                Text(value).font(.footnote)
            }
        }
        .accessibilityElement(children: .combine)
    }
}

private struct ProfileView: View {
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
                Text("Dùng khi bắt đầu từ Watch. Bắt đầu từ iPhone thì lấy theo iPhone. Đang đeo ở tay \(handName(DeviceStatus.wrist)), theo cài đặt của đồng hồ.")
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
