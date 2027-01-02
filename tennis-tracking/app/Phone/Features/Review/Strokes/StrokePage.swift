import SwiftUI
import TennisCore

/// Everything about one stroke under its picture: what it was, what became of it, and where it differs from the player's usual ones.
@MainActor
struct StrokePage: View {
    let item: StrokeItem
    let facts: StrokeFacts
    /// The result just tapped.
    let chosen: ShotOutcome?
    let curve: ClipCurve?
    /// `nil` when nothing was filmed: the curve then stands on top of the page.
    let clip: ClipPlayer?
    let aboutTheCurve: String
    var isReadOnly = false
    var clashes: [StrokeClash] = []
    let onResult: (ShotOutcome) -> Void
    let onKind: (StrokeKind) -> Void
    let onEdit: () -> Void
    /// `true`: what the app uses now stays.
    let onSettle: (StrokeClash, Bool) -> Void

    private var isNamed: Bool { item.kind != .none && item.kind != .unknown }

    var body: some View {
        VStack(alignment: .leading, spacing: Space.m) {
            StrokeHeading(item: item, detail: "phút \(Format.clock(item.minute * 60)), \(item.namedBy)") { correction }
            ForEach(clashes, id: \.text) { clash in ClashNotice(clash: clash) { onSettle(clash, $0) } }
            if !isNamed, !isReadOnly { naming }
            if !isReadOnly, item.outcome == nil, item.kind != .none { OutcomeButtons(arrangement: .row, selected: chosen, onTap: onResult) }
            StrokeFactRows(facts: facts)
            if let clip {
                PagePart("Cổ tay xoay nhanh cỡ nào", remark: aboutTheCurve) {
                    SpeedCurve(curve: curve, clip: clip).frame(height: 96)
                    if let company = curve?.company {
                        SwingCompanyLegend(company: company)
                        note(company)
                    }
                }
            } else {
                if let company = curve?.company { note(company) }
                Text(aboutTheCurve).smallPrint()
            }
        }
        .padding(.horizontal, Space.page)
        .padding(.top, 18)
        .padding(.bottom, Space.l)
    }

    private func note(_ company: SwingCompany) -> some View {
        Text(company.note(item.kind)).smallPrint()
    }

    @ViewBuilder private var correction: some View {
        if isReadOnly {
            if let outcome = item.outcome { OutcomeTag(outcome: outcome) }
        } else if let outcome = item.outcome {
            Button("\(outcome.title) · Sửa", action: onEdit).buttonStyle(ResultButtonStyle(outcome: outcome))
        } else if isNamed {
            KindMenu(title: "Sai loại cú", current: item.kind, onPick: onKind)
        }
    }

    private var naming: some View {
        VStack(alignment: .leading, spacing: Space.xs) {
            Text(item.kind == .none ? "Thật ra là cú đánh? Chọn loại để lấy lại." : "Cú này là loại gì?").font(.subheadline.weight(.semibold))
            KindChips(onPick: onKind)
        }
    }
}

/// The result of a stroke, filled: a miss in coral, a ball in the main colour.
private struct ResultButtonStyle: ButtonStyle {
    let outcome: ShotOutcome

    func makeBody(configuration: Configuration) -> some View {
        let (fill, ink) = colors
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(ink)
            .padding(.horizontal, Space.l)
            .frame(minHeight: Touch.small)
            .background(fill, in: Capsule())
            .contentShape(Capsule())
            .opacity(configuration.isPressed ? 0.75 : 1)
    }

    private var colors: (fill: Color, ink: Color) {
        switch outcome {
        case .in: return (Palette.accent, Palette.onAccent)
        case .out, .net: return (Palette.stop, .white)
        case .unsure: return (Palette.tile, Palette.ink)
        }
    }
}
