import SwiftUI
import TennisCore

/// Useful from the first session on: what was recorded, where the player stood, and the missed strokes to watch.
@MainActor
struct EarlyLookCard: View {
    let look: EarlyLook
    @Environment(AppModel.self) private var app

    var body: some View {
        Card("Thuận tay đã ghi") {
            if look.known > 0 { share }
            SplitBar.outcomes(look.tally, missing: 0)
            CountGrid {
                ForEach(ShotOutcome.buttons, id: \.self) { outcome in
                    CountCell(title: outcome.title, count: look.tally[outcome] ?? 0) { mark(outcome) }
                }
            }
            if let places = look.places { StandingPlaces(places: places) }
            Text("Chỉ là mô tả những cú đã ghi, chưa phải kết luận.").font(.footnote).foregroundStyle(Palette.faint)
            if let misses = look.misses { link(misses) }
        }
    }

    private var share: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(look.shareIn.map(Format.percent) ?? "\(look.landed)/\(look.known)").font(.title.bold().monospacedDigit())
            Text(look.shareIn == nil ? "cú vào sân" : "vào, trong \(look.known) cú rõ kết quả").font(.subheadline).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(look.landed) trên \(look.known) cú vào sân")
    }

    private func mark(_ outcome: ShotOutcome) -> some View {
        Image(systemName: outcome.symbol).font(.subheadline.weight(.bold)).foregroundStyle(outcome.ink).accessibilityHidden(true)
    }

    private func link(_ misses: SessionStrokes) -> some View {
        NavigationLink {
            MissedStrokesView(app: app, sessionID: misses.id)
        } label: {
            Label("Xem lại \(misses.count) cú hỏng, \(misses.day)", systemImage: "play.fill")
        }
        .buttonStyle(.secondary)
    }
}
