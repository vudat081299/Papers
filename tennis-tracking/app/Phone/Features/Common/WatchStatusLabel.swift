import SwiftUI
import TennisCore

@MainActor
struct WatchStatusLabel: View {
    let link: WatchLink

    var body: some View {
        // Ticks so an old status turns stale on screen by itself.
        TimelineView(.periodic(from: .now, by: 3)) { context in WatchLineLabel(line: link.line(now: context.date)) }
    }
}

@MainActor
struct WatchLineLabel: View {
    let line: WatchLine

    var body: some View {
        Label {
            VStack(alignment: .leading, spacing: 2) {
                Text(line.text).font(.subheadline.weight(.semibold)).foregroundStyle(Palette.ink)
                if !line.detail.isEmpty { Text(line.detail).font(.footnote.monospacedDigit()).foregroundStyle(Palette.faint) }
            }
        } icon: {
            Image(systemName: line.symbol).foregroundStyle(Severity(line.readiness).ink)
        }
        .accessibilityElement(children: .combine)
    }
}

extension WatchLink {
    func line(now: Date) -> WatchLine { WatchLine(availability: availability, status: isFresh(now: now) ? status : nil) }
}

extension Severity {
    init(_ readiness: Readiness) {
        switch readiness {
        case .good: self = .good
        case .info: self = .info
        case .warning: self = .warning
        case .error: self = .error
        }
    }
}
