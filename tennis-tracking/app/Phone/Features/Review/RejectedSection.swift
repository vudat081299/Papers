import SwiftUI

/// Turns of the wrist that the app or the player took for no stroke, so that a wrong one can be brought back.
@MainActor
struct RejectedSection: View {
    let model: ReviewModel

    var body: some View {
        Section {
            NavigationLink {
                List(model.rejected) { item in
                    NavigationLink {
                        StrokeDetailView(model: model, ids: model.rejected.map(\.id), start: item.id)
                    } label: {
                        StrokeRow(item: item)
                    }
                    .listRowBackground(Palette.surface)
                }
                .scrollContentBackground(.hidden)
                .screenBackground()
                .navigationTitle("Nhịp bị loại")
            } label: {
                LabeledContent("Nhịp bị loại", value: "\(model.rejected.count)").frame(minHeight: Touch.small)
            }
            .listRowBackground(Palette.surface)
        } footer: {
            Text("Những lần xoay cổ tay không được tính là cú đánh. Mở ra và chọn loại để lấy lại.")
        }
    }
}
