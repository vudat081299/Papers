import SwiftUI

extension View {
    /// A row of a plain list: a slice of the one card that all its neighbours share.
    func cardRow(isFirst: Bool, isLast: Bool) -> some View {
        listRowSeparator(.hidden)
            .listRowInsets(EdgeInsets(top: 0, leading: Space.l * 2, bottom: 0, trailing: Space.l * 2))
            .listRowBackground(CardRowBackground(isFirst: isFirst, isLast: isLast))
    }
}

/// Behind a row of a list, so that several rows together look like one card.
@MainActor
struct CardRowBackground: View {
    let isFirst: Bool
    let isLast: Bool

    var body: some View {
        let shape = RoundedRectangle(cornerRadius: Radius.card, style: .continuous)
        // The edge of a taller card, of which this row shows a slice.
        Color.clear
            .overlay {
                shape.fill(Palette.surface)
                    .padding(.top, isFirst ? 0 : -Radius.card * 2)
                    .padding(.bottom, isLast ? 0 : -Radius.card * 2)
            }
            .clipped()
            .overlay(alignment: .top) { if !isFirst { Hairline().padding(.leading, StrokeRow.lead) } }
            .padding(.horizontal, Space.l)
    }
}
