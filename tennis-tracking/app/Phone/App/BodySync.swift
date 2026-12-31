import Observation

/// Keeps the player's numbers in step with Health, without a word where the player typed nothing.
@MainActor
@Observable
final class BodySync {
    @ObservationIgnored private let settings: AppSettings
    @ObservationIgnored private let source: BodySource
    private var found: BodyNumbers = [:]

    init(settings: AppSettings, source: BodySource) { (self.settings, self.source) = (settings, source) }

    /// `asks`: the player is looking at these numbers, so the question of the system makes sense now.
    func refresh(asks: Bool) async {
        if asks { await source.ask() }
        found = await source.read().filter { $0.key.accepts($0.value, year: AppSettings.thisYear) }
        settings.body.follow(found)
    }

    var differences: [BodyRecord.Difference] { settings.body.differences(from: found) }

    func adopt() { settings.body.adopt(found) }
}
