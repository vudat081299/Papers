import SwiftUI

/// Two things on one line while both fit unbroken, one under the other when they do not.
@MainActor
struct SideBySide<Leading: View, Trailing: View>: View {
    var alignment: VerticalAlignment = .firstTextBaseline
    @ViewBuilder let leading: Leading
    @ViewBuilder let trailing: Trailing

    var body: some View {
        ViewThatFits(in: .horizontal) {
            HStack(alignment: alignment) {
                leading
                Spacer(minLength: Space.s)
                trailing
            }
            VStack(alignment: .leading, spacing: Space.xs) {
                leading
                trailing
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
    }
}
