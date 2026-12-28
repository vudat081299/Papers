import SwiftUI

/// The short answer under the question of a card.
@MainActor
struct Verdict: View {
    let text: String
    var symbol: String?
    var tint: Color = Palette.faint

    init(_ text: String, symbol: String? = nil, tint: Color = Palette.faint) {
        self.text = text
        self.symbol = symbol
        self.tint = tint
    }

    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: Space.s) {
            if let symbol { Image(systemName: symbol).foregroundStyle(tint).accessibilityHidden(true) }
            Text(text)
        }
        .font(.title3.bold())
        .accessibilityElement(children: .combine)
    }
}
