import SwiftUI

extension View {
    /// Asks before a whole session is deleted, or a copy of the web is put away: `card`, until it is answered.
    func asksToDelete(_ card: Binding<SessionCard?>, cloud: CloudCenter, onDelete: @escaping (SessionCard) -> Void) -> some View {
        asks("Xoá cả buổi này?", button: "Xoá video, dữ liệu và nhãn", about: card, where: { !$0.isCopy }, onDelete) {
            DeletionWarning.session(isFilmOnly: $0.isFilmOnly, hasMotion: $0.hasMotion, isOnWeb: DeletionWarning.isOnWeb($0.id, cloud.ledger))
        }
        .asks("Bỏ buổi này khỏi iPhone?", button: "Bỏ khỏi iPhone này", about: card, where: \.isCopy, onDelete) { _ in CopyWords.removal }
    }

    /// A question of its own for each kind: one title for both would change while it closes, when there is no card any more.
    private func asks(_ title: String, button: String, about card: Binding<SessionCard?>, where belongs: @escaping (SessionCard) -> Bool,
                      _ onDelete: @escaping (SessionCard) -> Void, warning: @escaping (SessionCard) -> String) -> some View {
        confirmationDialog(title, isPresented: Binding(get: { card.wrappedValue.map(belongs) == true }, set: { if !$0 { card.wrappedValue = nil } }),
                           titleVisibility: .visible, presenting: card.wrappedValue) { card in
            Button(button, role: .destructive) { onDelete(card) }
        } message: { Text(warning($0)) }
    }
}

extension SessionCard {
    /// The button that takes it off this phone.
    var removal: String { isCopy ? "Bỏ khỏi iPhone này" : "Xoá cả buổi" }
    /// Where there is only room for a word.
    var shortRemoval: String { isCopy ? "Bỏ" : "Xoá" }
    var removalSymbol: String { isCopy ? "iphone.slash" : "trash" }
}
