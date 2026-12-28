import SwiftUI

/// A message the player closes with a tap.
struct Banner: View {
    let text: String
    let symbol: String
    let tint: Color
    let dismiss: () -> Void

    var body: some View {
        Button(action: dismiss) {
            Label {
                Text(text).font(.footnote).multilineTextAlignment(.leading)
            } icon: {
                Image(systemName: symbol).foregroundStyle(tint)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .buttonStyle(.bordered)
        .buttonBorderShape(.roundedRectangle)
        .accessibilityHint("Chạm để ẩn")
    }
}
