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
        List { StrokeListSection(model: model, filter: $filter, picked: $picked) }
            .safeAreaInset(edge: .bottom) { StrokePickBar(model: model, shown: filter.apply(model.items), picked: $picked) }
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar { ReelLink(model: model, items: filter.apply(model.items)) }
            .errorAlert("Có lỗi", message: Bindable(model).error)
    }
}
