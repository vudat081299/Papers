import SwiftUI

/// No picture at all: a permission is missing, or the camera does not open.
@MainActor
struct CameraProblemView: View {
    enum Problem: Equatable {
        case noCameraAccess, noMicrophoneAccess
        case failed(String)
    }

    let problem: Problem
    let onRetry: () -> Void
    let onClose: () -> Void
    @Environment(\.openURL) private var openURL
    @Environment(\.verticalSizeClass) private var height

    var body: some View {
        Group {
            if height == .compact {
                // Too low for the buttons to stand under the picture.
                HStack(spacing: Space.l) {
                    fitting { EmptyState(title, text: text) }
                    actions.frame(maxWidth: 260)
                }
                .padding(Space.m)
            } else {
                fitting { EmptyState(title, text: text) { actions } }
            }
        }
        .fieldScreen()
    }

    private func fitting(@ViewBuilder _ content: () -> some View) -> some View {
        let content = content()
        return ViewThatFits(in: .vertical) {
            content
            ScrollView { content }
        }
    }

    private var actions: some View {
        VStack(spacing: Space.s) {
            if case .failed = problem {
                Button("Thử lại", action: onRetry).buttonStyle(.field)
            } else {
                Button("Mở Cài đặt") { if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) } }.buttonStyle(.field)
            }
            Button("Đóng", action: onClose).buttonStyle(.text(Palette.ink))
        }
    }

    private var title: String {
        switch problem {
        case .noCameraAccess: return "Chưa được dùng camera"
        case .noMicrophoneAccess: return "Chưa được dùng micro"
        case .failed: return "Camera chưa dùng được"
        }
    }

    private var text: String {
        switch problem {
        case .noCameraAccess: return "App cần camera để quay buổi chơi. Video chỉ nằm trên iPhone này."
        case .noMicrophoneAccess: return "App cần tiếng vỗ tay để khớp giờ với Watch. Video có tiếng của cả buổi, kể cả giọng người khác, và chỉ nằm trên iPhone này."
        case .failed(let text): return text
        }
    }
}
