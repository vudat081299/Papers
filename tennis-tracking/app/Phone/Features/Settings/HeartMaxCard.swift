import SwiftUI

/// The year of birth or the player's own highest heart rate. Kept while typing.
@MainActor
struct HeartMaxCard: View {
    private let settings: AppSettings
    @State private var form: HeartMaxForm

    init(settings: AppSettings) {
        self.settings = settings
        _form = State(initialValue: HeartMaxForm(birthYear: settings.birthYear, own: settings.ownHeartMax, year: AppSettings.thisYear))
    }

    var body: some View {
        Card("Nhịp tim tối đa") {
            FieldFrame("Năm sinh") { TextField("Năm sinh", text: $form.birthYear, prompt: Text("Ví dụ: 1990")).keyboardType(.numberPad) }
            FieldFrame("Nhịp tim tối đa của bạn, nếu biết") {
                TextField("Nhịp tim tối đa của bạn, nếu biết", text: $form.own, prompt: Text("Ví dụ: 185")).keyboardType(.numberPad)
            }
            if let problem = form.problem { Notice(.warning, text: problem) }
            Text(form.status).font(.subheadline)
            Text(HeartMaxForm.note).font(.footnote).foregroundStyle(Palette.faint)
        }
        .onChange(of: form) { _, form in (settings.birthYear, settings.ownHeartMax) = (form.knownBirthYear, form.knownOwn) }
    }
}
