import SwiftUI
import TennisCore

/// An empty dial with Start on it. What should be put right before play is said below Start.
struct ReadyView: View {
    @Environment(WatchModel.self) private var model

    var body: some View {
        Dial(mood: .ready, ring: .empty) {
            start.layoutPriority(-1)
            if let caution = model.readyCautions.first {
                NavigationLink {
                    DetailsView()
                } label: {
                    Text("\(Image(systemName: caution.severity.symbol)) \(caution.title)")
                        .font(.footnote.weight(.semibold))
                        .foregroundStyle(caution.severity.ink)
                        .lineLimit(2)
                        .contentShape(Rectangle().inset(by: -Space.m))
                }
                .buttonStyle(.plain)
                .accessibilityHint("Xem chi tiết")
            }
        }
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                NavigationLink {
                    DetailsView()
                } label: {
                    PhoneSign(isThere: model.isPhoneReachable)
                }
                .accessibilityLabel("Chi tiết. iPhone \(model.isPhoneReachable ? "đã nối" : "chưa nối")")
            }
        }
    }

    private var isStarting: Bool { model.phase == .starting }

    private var start: some View {
        Button {
            Task { await model.start() }
        } label: {
            if isStarting { ProgressView() } else { Text("Start") }
        }
        .buttonStyle(RoundButtonStyle(diameter: model.readyCautions.isEmpty ? 118 : 80))
        .background { Circle().stroke(Palette.accent.opacity(0.35), lineWidth: 2).padding(-6) }
        .disabled(model.phase != .ready)
        .accessibilityLabel(isStarting ? "Đang bắt đầu" : "Start")
    }
}
