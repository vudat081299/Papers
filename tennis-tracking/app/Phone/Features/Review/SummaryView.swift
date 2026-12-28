import SwiftUI

/// Everything about one session on one page, the most useful first.
@MainActor
struct SummaryView: View {
    let model: ReviewModel
    let onNameDrill: () -> Void

    var body: some View {
        VStack(spacing: Space.l) {
            StrokeCountCard(model: model)
            if !model.items.isEmpty {
                CourtMapView(model: model)
                OutcomeCard(model: model)
                if model.bundle?.info.measuresSwing == true { SwingCard(model: model) }
                ComparisonCard(model: model, onNameDrill: onNameDrill)
            }
            if let bundle = model.bundle { DataQualityRow(quality: DataQuality(bundle)) }
        }
    }
}
