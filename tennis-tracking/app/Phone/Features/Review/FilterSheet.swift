import SwiftUI
import TennisCore

@MainActor
struct FilterSheet: View {
    @Binding var filter: StrokeFilter
    let lastMinute: Double
    @State private var from: Double
    @State private var to: Double
    @Environment(\.dismiss) private var dismiss

    init(filter: Binding<StrokeFilter>, lastMinute: Double) {
        _filter = filter
        self.lastMinute = max(1, lastMinute.rounded(.up))
        _from = State(initialValue: filter.wrappedValue.minutes?.lowerBound ?? 0)
        _to = State(initialValue: filter.wrappedValue.minutes?.upperBound ?? max(1, lastMinute.rounded(.up)))
    }

    var body: some View {
        NavigationStack {
            Form {
                Section("Loại cú") {
                    ForEach(StrokeKind.playable + [.unknown], id: \.self) { kind in
                        choice(kind.title, isOn: filter.kinds.contains(kind)) { filter.kinds.formSymmetricDifference([kind]) }
                    }
                }
                Section("Vùng sân") {
                    ForEach(CourtZone.allCases, id: \.self) { zone in
                        choice(zone.title, isOn: filter.zones.contains(zone)) { filter.zones.formSymmetricDifference([zone]) }
                    }
                }
                Section("Kết quả") {
                    ForEach(ShotOutcome.buttons, id: \.self) { outcome in
                        choice(outcome.title, isOn: filter.results.contains(.recorded(outcome))) { filter.results.formSymmetricDifference([.recorded(outcome)]) }
                    }
                    choice("Chưa ghi", isOn: filter.results.contains(.missing)) { filter.results.formSymmetricDifference([.missing]) }
                }
                Section("Đánh dấu trên Watch") {
                    choice("Cú đã đánh dấu", isOn: filter.onlyMarked) { filter.onlyMarked.toggle() }
                }
                Section("Thời điểm trong buổi") {
                    slider("Từ phút", value: $from) { if to < $0 { to = $0 } }
                    slider("Đến phút", value: $to) { if from > $0 { from = $0 } }
                }
            }
            .navigationTitle("Lọc")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button("Bỏ lọc") {
                        filter = StrokeFilter()
                        dismiss()
                    }
                }
                ToolbarItem(placement: .confirmationAction) { Button("Xong") { dismiss() } }
            }
        }
        .presentationDetents([.medium, .large])
    }

    private func choice(_ title: String, isOn: Bool, _ toggle: @escaping () -> Void) -> some View {
        Button(action: toggle) {
            HStack {
                Text(title).foregroundStyle(Color.primary)
                Spacer()
                if isOn { Image(systemName: "checkmark").foregroundStyle(Color.accentColor) }
            }
            .frame(minHeight: Theme.minTouch)
            .contentShape(Rectangle())
        }
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }

    private func slider(_ title: String, value: Binding<Double>, keepOrder: @escaping (Double) -> Void) -> some View {
        VStack(alignment: .leading) {
            LabeledContent(title, value: "\(Int(value.wrappedValue))")
            Slider(value: value, in: 0...lastMinute, step: 1) { Text(title) }
                .onChange(of: value.wrappedValue) { _, new in
                    keepOrder(new)
                    filter.minutes = from <= 0 && to >= lastMinute ? nil : from...max(from, to)
                }
        }
    }
}
