import SwiftUI

/// The player's own highest heart rate, or the one from the year of birth. Kept while typing.
@MainActor
struct HeartMaxCard: View {
    private let settings: AppSettings
    @State private var own: String

    init(settings: AppSettings) {
        self.settings = settings
        _own = State(initialValue: settings.ownHeartMax.map { "\($0)" } ?? "")
    }

    private var form: HeartMaxForm { HeartMaxForm(own: own, birthYear: settings.birthYear, year: AppSettings.thisYear) }

    var body: some View {
        Card("Nhịp tim tối đa") {
            FieldFrame("Nhịp tim tối đa của bạn, nếu biết") {
                TextField("Nhịp tim tối đa của bạn, nếu biết", text: $own, prompt: Text("Ví dụ: 185")).keyboardType(.numberPad)
            }
            if let problem = form.problem { Notice(.warning, text: problem) }
            Text(form.status).font(.subheadline)
            Text(HeartMaxForm.note).smallPrint()
        }
        .onChange(of: own) { settings.ownHeartMax = form.knownOwn }
    }
}
