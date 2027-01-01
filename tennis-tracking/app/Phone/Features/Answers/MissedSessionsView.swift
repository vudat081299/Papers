import SwiftUI

/// The sessions with missed strokes that can be watched, newest first.
@MainActor
struct MissedSessionsView: View {
    let group: MissedForehands.Group

    var body: some View {
        ScrollView {
            CardFrame {
                LazyVStack(spacing: 0) {
                    ForEach(group.sessions) { session in
                        NavigationLink(value: AnswersRoute.strokes(session, group.movement)) { row(session) }.buttonStyle(.row)
                    }
                }
            }
            .padding(Space.page)
        }
        .screenBackground()
        .bandNavigation(group.title)
    }

    private func row(_ session: SessionStrokes) -> some View {
        OpenRow {
            ValueRow(session.date.map(Format.day) ?? "Buổi cũ", "\(session.count) cú hỏng")
        }
        .foregroundStyle(Palette.ink)
    }
}
