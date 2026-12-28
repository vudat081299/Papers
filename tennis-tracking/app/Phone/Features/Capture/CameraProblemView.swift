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

    var body: some View {
        ViewThatFits(in: .vertical) {
            content
            ScrollView { content }
        }
        .fieldScreen()
    }

    private var content: some View {
        EmptyState(title, text: text) {
            VStack(spacing: Space.s) {
                if case .failed = problem {
                    Button("Thử lại", action: onRetry).buttonStyle(.field)
                } else {
                    Button("Mở Cài đặt") { if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) } }.buttonStyle(.field)
                }
                Button("Đóng", action: onClose).buttonStyle(.text(Palette.ink))
            }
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
