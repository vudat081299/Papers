import SwiftUI
import TennisCore

/// The trial block to play next or being played, and its button: the iPhone stands too far away to press its buttons between blocks.
struct BlockFace: View {
    let block: BlockCue
    /// Since the block began, `nil` when there is no true number.
    let swings: Int?
    let press: PhoneSide.Press
    let alarm: Caution?
    let summary: PlaySummary
    let act: () -> Void

    var body: some View {
        Dial(mood: mood, ring: ring) {
            news
                .font(.footnote.weight(.medium))
                .accessibilityLabel(isUnconfirmed ? Text("Chưa báo được iPhone") : news)
            if let counted {
                Text(block.title).font(.title3.bold()).foregroundStyle(Palette.ink)
                count(counted)
            } else {
                Text(block.title).dialTitle(size: 27).foregroundStyle(Palette.ink)
                Text(block.way).font(.footnote.weight(.medium)).foregroundStyle(Palette.ink).lineLimit(2)
            }
            button
        }
    }

    private var mood: DialMood { alarm.map { DialMood($0.severity) } ?? .play }

    private var counted: Int? { block.isRunning ? swings : nil }

    /// A running block without a count shows the session: empty parts would say that nothing was hit.
    private var ring: DialRing {
        if block.isRunning, counted == nil { return .session(summary.series, isLive: true) }
        return .block(done: counted ?? 0, of: block.strokes)
    }

    private var isUnconfirmed: Bool { alarm == nil && press == .startUnconfirmed }

    private var news: Text {
        if let alarm { return Text(alarm.title).foregroundStyle(mood.tint ?? Palette.warning) }
        if isUnconfirmed {
            // A picture instead of the word: there is little room so high in the circle.
            return Text("Chưa báo \(Image(systemName: "iphone"))").foregroundStyle(Palette.warning)
        }
        return Text("Lượt \(block.number) trên \(block.total)").foregroundStyle(Palette.faint)
    }

    private func count(_ swings: Int) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.xs) {
            Text(verbatim: "\(swings)").foregroundStyle(mood.tint ?? Palette.accent).dialTitle(size: 39)
            Text(verbatim: "/\(block.strokes)").font(.title3.bold()).foregroundStyle(Palette.faint)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("\(swings) nhịp vung trên \(block.strokes)")
    }

    private var button: some View {
        Button(action, action: act)
            .buttonStyle(PillButtonStyle(role: alarm != nil ? .onAlarm : block.isRunning ? .quiet : .main))
            .doubleTapped()
            .disabled(isEnding)
            // An impatient second press must not fall through to the face and become a Mark.
            .overlay { if isEnding { Color.clear.contentShape(Rectangle()).onTapGesture {} } }
    }

    private var isEnding: Bool { press == .endUnconfirmed }

    private var action: String {
        if isEnding { return "Đang báo iPhone…" }
        return block.isRunning ? "Xong lượt" : "Bắt đầu lượt"
    }
}
