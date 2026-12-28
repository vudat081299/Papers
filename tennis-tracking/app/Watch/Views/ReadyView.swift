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
                        Text("Cầm vợt tay \(model.profile.racketHand.title)").font(.footnote).foregroundStyle(.secondary)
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
        return Format.percent(battery) + (model.device.isCharging ? ", đang sạc" : "")
    }

    private var storage: String {
        model.device.freeBytes.map(Format.bytes) ?? "Chưa rõ"
    }
}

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
