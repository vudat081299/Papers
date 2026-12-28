import SwiftUI

/// Turns of the wrist that the app or the player took for no stroke, so that a wrong one can be brought back.
@MainActor
struct RejectedSection: View {
    let model: ReviewModel

    var body: some View {
        Text("Không tính là cú").font(.headline).foregroundStyle(Palette.ink).accessibilityAddTraits(.isHeader)
            .bareRow(top: Space.l)
        NavigationLink { list } label: { ValueRow("Nhịp bị loại", "\(model.rejected.count)").frame(minHeight: Touch.button) }
            .cardRow(isFirst: true, isLast: true)
        Text("Những lần xoay cổ tay không được tính là cú đánh. Mở ra và chọn loại để lấy lại.")
            .font(.footnote).foregroundStyle(Palette.faint)
            .bareRow(top: Space.s, bottom: Space.l)
    }

    private var list: some View {
        List(model.rejected) { item in
            NavigationLink {
                StrokeDetailView(model: model, ids: model.rejected.map(\.id), start: item.id)
            } label: {
                StrokeRow(item: item).padding(.vertical, Space.s)
            }
            .cardRow(isFirst: item.id == model.rejected.first?.id, isLast: item.id == model.rejected.last?.id)
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .screenBackground()
        .navigationTitle("Nhịp bị loại")
    }
}
