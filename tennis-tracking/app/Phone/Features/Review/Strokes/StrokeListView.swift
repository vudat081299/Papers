import SwiftUI
import TennisCore

/// The strokes behind one number.
@MainActor
struct StrokeListView: View {
    let title: String
    let model: ReviewModel
    @State private var filter: StrokeFilter
    @State private var picked: Set<String>?

    init(title: String, model: ReviewModel, filter: StrokeFilter) {
        self.title = title
        self.model = model
        _filter = State(initialValue: filter)
    }

    var body: some View {
        let shown = filter.apply(model.items)
        List { StrokeListSection(model: model, filter: $filter, picked: $picked) }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .screenBackground()
            .safeAreaInset(edge: .bottom, spacing: 0) { StrokePickBar(model: model, shown: shown, picked: $picked) }
            .bandNavigation(title)
            .toolbar {
                ToolbarItemGroup(placement: .topBarTrailing) {
                    Group {
                        ReelLink(model: model, items: shown)
                        if !model.isReadOnly { chooser }
                    }
                    .tint(Palette.onNight)
                }
            }
            .errorAlert("Có lỗi", message: Bindable(model).error)
    }

    private var chooser: some View {
        Menu("Thêm", systemImage: "ellipsis") {
            Button(picked == nil ? "Chọn nhiều cú" : "Thôi chọn nhiều", systemImage: "checkmark.circle") { picked = picked == nil ? [] : nil }
        }
    }
}
