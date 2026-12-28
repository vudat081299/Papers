import SwiftUI

/// One of a few short answers. The system's segments keep their small letters at every text size, so very large text gets chips.
@MainActor
struct Choice<Value: Hashable>: View {
    struct Option: Identifiable {
        let id: Value
        let name: String
    }

    let title: String
    let options: [Option]
    @Binding var selection: Value
    @Environment(\.dynamicTypeSize) private var typeSize

    init(_ title: String, _ options: [(Value, String)], selection: Binding<Value>) {
        self.title = title
        self.options = options.map { Option(id: $0.0, name: $0.1) }
        _selection = selection
    }

    var body: some View {
        if typeSize.isAccessibilitySize { chips } else { segments }
    }

    private var segments: some View {
        Picker(title, selection: $selection) {
            ForEach(options) { Text($0.name).tag($0.id) }
        }
        .pickerStyle(.segmented)
        .labelsHidden()
    }

    private var chips: some View {
        HStack(spacing: Space.s) {
            ForEach(options) { option in
                Chip(isOn: option.id == selection, rest: Palette.sunken) { selection = option.id } label: { Text(option.name) }
            }
        }
        .accessibilityElement(children: .contain)
        .accessibilityLabel(title)
    }
}
