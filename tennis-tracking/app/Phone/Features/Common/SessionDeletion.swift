import SwiftUI

extension View {
    /// Asks before a whole session is deleted: `card`, until it is answered.
    func asksToDelete(_ card: Binding<SessionCard?>, onDelete: @escaping (SessionCard) -> Void) -> some View {
        confirmationDialog("Xoá cả buổi này?", isPresented: Binding(get: { card.wrappedValue != nil }, set: { if !$0 { card.wrappedValue = nil } }),
                           titleVisibility: .visible, presenting: card.wrappedValue) { card in
            Button("Xoá video, dữ liệu và nhãn", role: .destructive) { onDelete(card) }
        } message: { card in
            Text(card.isFilmOnly ? "Không lấy lại được." : card.hasMotion ? "Không lấy lại được. Bản trong Watch, nếu còn, phải xoá trên Watch."
                 : "Không lấy lại được. Watch chưa gửi xong dữ liệu của buổi này; phần còn trong Watch phải xoá trên Watch.")
        }
    }
}
