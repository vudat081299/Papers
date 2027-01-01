import SwiftUI

/// The body and the highest heart rate, which only the page "Thể lực" needs.
@MainActor
struct HealthSettings: View {
    let app: AppModel

    var body: some View {
        VStack(spacing: Space.l) {
            BodyCard(settings: app.settings, sync: app.body)
            HeartMaxCard(settings: app.settings)
        }
        .task { await app.body.refresh(asks: true) }
    }
}

/// From the settings.
@MainActor
struct HealthSettingsView: View {
    let app: AppModel

    var body: some View {
        ScrollView { HealthSettings(app: app).padding(Space.l) }
            .scrollDismissesKeyboard(.interactively)
            .plainPage("Sức khoẻ")
    }
}

/// From the page that misses a number.
@MainActor
struct HealthSettingsSheet: View {
    let app: AppModel

    var body: some View { SheetPage("Sức khoẻ", exit: .done, detents: [.large]) { HealthSettings(app: app) } }
}
