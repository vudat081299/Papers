import SwiftUI
import TennisCore

/// An empty dial with Start on it. Below Start: what should be put right before play, or whether there will be a film.
struct ReadyView: View {
    @Environment(WatchModel.self) private var model
    @State private var showsDetails = false

    var body: some View {
        Dial(mood: .ready, ring: .empty) {
            start.layoutPriority(-1)
            if let caution = model.readyCautions.first {
                Button { showsDetails = true } label: {
                    DialNote(symbol: caution.severity.symbol, text: caution.short, color: caution.severity.ink)
                        .contentShape(Rectangle().inset(by: -Space.m))
                }
                .buttonStyle(.plain)
                .padding(.top, Space.s)
                .accessibilityLabel(caution.title)
                .accessibilityHint("Xem chi tiết")
            } else {
                DialNote(symbol: model.willHaveFilm ? "video.fill" : "video.slash.fill", text: model.willHaveFilm ? "Có video" : "Không video")
                    // Clear of the line around the button.
                    .padding(.top, Space.s)
                    .opacity(isStarting ? 0 : 1)
            }
        }
        // Not a toolbar: in a page of a vertical TabView it brings the app down.
        .besideClock {
            Button { showsDetails = true } label: {
                PhoneSign(isThere: model.isPhoneReachable)
                    .padding(Space.m)
                    .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .padding(-Space.m)
            .accessibilityLabel("Chi tiết. iPhone \(model.isPhoneReachable ? "đã nối" : "chưa nối")")
        }
        .sheet(isPresented: $showsDetails) { NavigationStack { DetailsView() } }
    }

    private var isStarting: Bool { model.phase == .starting }

    private var start: some View {
        Button {
            Task { await model.start() }
        } label: {
            BusyLabel("Start", isBusy: isStarting)
        }
        .buttonStyle(RoundButtonStyle(diameter: 104))
        .background { Circle().stroke(Palette.accent.opacity(0.35), lineWidth: 2).padding(-6) }
        .disabled(model.phase != .ready)
        .accessibilityLabel(isStarting ? "Đang bắt đầu" : "Start")
    }
}
