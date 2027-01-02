import SwiftUI

/// Behind the gear: what belongs to the app rather than to a session.
@MainActor
struct HomeMenu: View {
    let canExport: Bool
    /// The e-mail of whoever is signed in.
    var account = "Đăng nhập"
    let onSettings: () -> Void
    let onAccount: () -> Void
    let onExport: () -> Void

    var body: some View {
        Menu {
            Button("Cài đặt", systemImage: "gearshape", action: onSettings)
            Button(account, systemImage: "person.crop.circle", action: onAccount)
            Button("Xuất cho máy tính", systemImage: "square.and.arrow.up", action: onExport).disabled(!canExport)
        } label: {
            RoundIcon("gearshape")
        }
        .accessibilityLabel("Cài đặt, tài khoản, xuất")
    }
}

/// Which session the top of the page is about. The words open it.
@MainActor
struct HomeHeading: View {
    struct Removal {
        let title: String
        let symbol: String
        let action: () -> Void
    }

    let eyebrow: String
    let title: String
    var sources = DataSources(hasWatch: true, hasVideo: true)
    /// `nil` when nobody is signed in.
    var cloud: CloudMark?
    /// Offered after a long press.
    var removal: Removal?
    let menu: HomeMenu
    let onOpen: () -> Void

    /// One text, so that it breaks like one for very large letters. The cloud goes first, where it is never left alone on a line.
    private var line: Text {
        guard let cloud else { return Text(eyebrow) }
        return Text(Image(systemName: cloud.symbol)) + Text(" " + [cloud.remark, eyebrow].compactMap { $0 }.joined(separator: " · "))
    }

    var body: some View {
        HStack(alignment: .top, spacing: Space.m) {
            Button(action: onOpen) {
                VStack(alignment: .leading, spacing: 2) {
                    line.font(.subheadline.weight(.medium)).foregroundStyle(Palette.onNightFaint)
                    // One text, so that the arrow stays with the last word.
                    (Text(title) + Text("\u{00A0}") + Text(Image(systemName: "chevron.right")).font(.title3.bold())).font(.title.bold()).tracking(-0.6)
                        .multilineTextAlignment(.leading)
                    if !sources.isComplete { DataTags(sources: sources, onlyMissing: true, isOnNight: true).padding(.top, Space.s) }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel(([eyebrow, title, cloud?.text].compactMap { $0 } + sources.missing).joined(separator: ", "))
            .accessibilityHint("Mở buổi này")
            .contextMenu { if let removal { Button(removal.title, systemImage: removal.symbol, role: .destructive, action: removal.action) } }
            menu
        }
        .padding(.horizontal, Space.page)
    }
}

/// The heading once the top has scrolled away.
@MainActor
struct HomeStrip: View {
    /// `nil` until strokes are found.
    let minutes: SessionMinutes?
    let title: String
    let detail: String
    let menu: HomeMenu
    let onOpen: () -> Void

    var body: some View {
        HStack(spacing: Space.m) {
            Button(action: onOpen) {
                HStack(spacing: Space.m) {
                    if let minutes { SessionRing(series: minutes.series).frame(width: SessionRing.small, height: SessionRing.small) }
                    TwoLines(title, detail, ink: Palette.onNightFaint).lineLimit(1)
                }
                .frame(maxWidth: .infinity, minHeight: Touch.small, alignment: .leading)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            menu
        }
        // It covers the page, so it may not grow with it.
        .dynamicTypeSize(...DynamicTypeSize.accessibility1)
        .padding(.horizontal, Space.page)
        .padding(.bottom, Space.s)
    }
}
