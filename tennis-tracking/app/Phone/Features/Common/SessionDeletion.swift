import SwiftUI

extension View {
    /// Asks before a whole session is deleted: `card`, until it is answered.
    func asksToDelete(_ card: Binding<SessionCard?>, cloud: CloudCenter, onDelete: @escaping (SessionCard) -> Void) -> some View {
        confirmationDialog("Xoá cả buổi này?", isPresented: Binding(get: { card.wrappedValue != nil }, set: { if !$0 { card.wrappedValue = nil } }),
                           titleVisibility: .visible, presenting: card.wrappedValue) { card in
            Button("Xoá video, dữ liệu và nhãn", role: .destructive) { onDelete(card) }
        } message: { card in
            Text(DeletionWarning.session(isFilmOnly: card.isFilmOnly, hasMotion: card.hasMotion, isOnWeb: DeletionWarning.isOnWeb(card.id, cloud.ledger)))
        }
    }
}
