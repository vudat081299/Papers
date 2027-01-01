import SwiftUI

/// Turns of the wrist that the app or the player took for no stroke, so that a wrong one can be brought back.
@MainActor
struct RejectedView: View {
    let model: ReviewModel

    var body: some View {
        List {
            Text("Những lần xoay cổ tay không được tính là cú đánh. Mở ra và chọn loại để lấy lại.")
                .font(.subheadline).foregroundStyle(Palette.faint)
                .bareRow(top: Space.l, bottom: Space.s)
            ForEach(model.rejected) { item in
                NavigationLink {
                    StrokeDetailView(model: model, ids: model.rejected.map(\.id), start: item.id)
                } label: {
                    StrokeRow(item: item).padding(.vertical, Space.s)
                }
                .cardRow(isFirst: item.id == model.rejected.first?.id, isLast: item.id == model.rejected.last?.id)
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .screenBackground()
        .bandNavigation("Nhịp bị loại")
    }
}
