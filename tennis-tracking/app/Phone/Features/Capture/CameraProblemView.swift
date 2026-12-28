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
        // On its side the phone is too low for the buttons to stand below the words.
        let layout = height == .compact ? AnyLayout(HStackLayout(spacing: Space.xl)) : AnyLayout(VStackLayout(spacing: Space.l))
        layout {
            PanelScroll {
                Image(systemName: symbol).font(.system(size: 56, weight: .light)).padding(.bottom, Space.s).accessibilityHidden(true)
                Text(title).font(.largeTitle.bold()).tracking(-0.8).accessibilityAddTraits(.isHeader)
                Text(text).font(.body)
            }
            actions.frame(maxWidth: height == .compact ? 260 : .infinity)
        }
        .padding(height == .compact ? Space.l : Space.page)
        .nightScreen()
    }

    private var actions: some View {
        VStack(spacing: Space.s) {
            if case .failed = problem {
                Button("Thử lại", action: onRetry).buttonStyle(.field)
            } else {
                Button("Mở Cài đặt") { if let url = URL(string: UIApplication.openSettingsURLString) { openURL(url) } }.buttonStyle(.field)
            }
            Button("Đóng", action: onClose).buttonStyle(.fieldGlass)
        }
    }

    private var symbol: String {
        switch problem {
        case .noCameraAccess, .failed: return "video.slash"
        case .noMicrophoneAccess: return "mic.slash"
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
