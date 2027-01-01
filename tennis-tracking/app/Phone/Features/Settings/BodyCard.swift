import SwiftUI

/// The player's body: typed here or taken from Health. Kept while typing.
@MainActor
struct BodyCard: View {
    private let settings: AppSettings
    private let sync: BodySync
    @State private var form: BodyForm
    @State private var asksToSync = false

    init(settings: AppSettings, sync: BodySync) {
        (self.settings, self.sync) = (settings, sync)
        _form = State(initialValue: BodyForm(settings.body.numbers, year: AppSettings.thisYear))
    }

    var body: some View {
        Card("Thông tin sức khoẻ") {
            number(.birthYear, $form.birthYear, "Ví dụ: 1990")
            VStack(alignment: .leading, spacing: Space.xs) {
                Text(BodyField.sex.title).smallPrint().accessibilityHidden(true)
                Choice(BodyField.sex.title, BodySex.allCases.map { (BodySex?.some($0), $0.title) }, selection: $form.sex)
            }
            LargeTextStack(alignment: .top, spacing: Space.m) {
                number(.height, $form.height, "Ví dụ: 170")
                number(.weight, $form.weight, "Ví dụ: 65")
            }
            if let problem = form.problem { Notice(.warning, text: problem) }
            if !sync.differences.isEmpty { offer }
            Text("Mục nào bạn chưa nhập thì app tự lấy từ app Sức khoẻ. Các mục này chỉ nằm trên iPhone của bạn, không gửi lên web.").smallPrint()
        }
        .onChange(of: form) { _, form in settings.body.type(form.numbers) }
        .onChange(of: settings.body.numbers) { _, numbers in
            // Health filled something in; what is being typed stays.
            if form.numbers != numbers { form = BodyForm(numbers, year: AppSettings.thisYear) }
        }
    }

    private func number(_ field: BodyField, _ text: Binding<String>, _ prompt: String) -> some View {
        let unit = field == .height ? ", cm" : field == .weight ? ", kg" : ""
        return FieldFrame(field.title + unit) { TextField(field.title + unit, text: text, prompt: Text(prompt)).keyboardType(.numberPad) }
    }

    private var offer: some View {
        VStack(alignment: .leading, spacing: Space.s) {
            Text("App Sức khoẻ đang ghi khác: \(sync.differences.map { $0.field.title.lowercased() }.joined(separator: ", ")).").font(.subheadline)
            Button("Đồng bộ từ Sức khoẻ") { asksToSync = true }.buttonStyle(.secondary)
        }
        .alert("Lấy số từ Sức khoẻ?", isPresented: $asksToSync) {
            Button("Đồng bộ") { sync.adopt() }
            Button("Giữ số của tôi", role: .cancel) {}
        } message: {
            Text(sync.differences.map(\.text).joined(separator: "\n"))
        }
    }
}
