import SwiftUI
import TennisCore

struct ReadyView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        VStack(spacing: Space.xs) {
            Button {
                Task { await model.start() }
            } label: {
                if model.phase == .starting { ProgressView() } else { Text("Start") }
            }
            .buttonStyle(BigButtonStyle())
            .disabled(model.phase != .ready)
            .accessibilityLabel(model.phase == .starting ? "Đang bắt đầu" : "Start")
            NavigationLink {
                DetailsView()
            } label: {
                ReadyLine(caution: model.readyCautions.first, device: model.device, isPhoneReachable: model.isPhoneReachable)
                    .frame(maxWidth: .infinity, minHeight: Touch.small)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityHint("Xem chi tiết")
        }
        .fillsScreen()
    }
}

/// One line under Start: the first thing to put right, or that all is well.
private struct ReadyLine: View {
    let caution: Caution?
    let device: DeviceStatus
    let isPhoneReachable: Bool

    var body: some View {
        if let caution {
            StatusPill(severity: caution.severity, text: caution.title)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
        } else {
            calm
        }
    }

    private var calm: some View {
        ViewThatFits(in: .horizontal) {
            line(wrist + " · " + battery)
            line(battery)
        }
        .font(.footnote)
        .foregroundStyle(Palette.faint)
        .accessibilityElement()
        .accessibilityLabel("Đeo \(wrist), \(battery), iPhone \(isPhoneReachable ? "đã nối" : "chưa nối")")
    }

    private func line(_ text: String) -> some View {
        HStack(spacing: Space.xs) {
            Text(text)
            Image(systemName: isPhoneReachable ? "iphone" : "iphone.slash")
        }
        .lineLimit(1)
    }

    private var wrist: String { "Tay \(DeviceStatus.wrist.title)" }
    private var battery: String { device.battery.map { "Pin \(Format.percent($0))" } ?? "Pin chưa rõ" }
}
