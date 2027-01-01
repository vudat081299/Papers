import SwiftUI

/// One setting on a card: its name, the few answers, and what the choice changes.
@MainActor
struct OptionRow<Value: Hashable>: View {
    let title: String
    let options: [(Value, String)]
    @Binding var selection: Value
    let note: String?

    init(_ title: String, _ options: [(Value, String)], _ selection: Binding<Value>, note: String? = nil) {
        self.title = title
        self.options = options
        self.note = note
        _selection = selection
    }

    var body: some View {
        CardPart(spacing: Space.s) {
            Text(title).rowName()
            Choice(title, options, selection: $selection)
            if let note { Text(note).smallPrint() }
        }
    }
}
