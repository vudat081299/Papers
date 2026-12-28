import SwiftUI

/// The sessions with missed strokes that can be watched, newest first.
@MainActor
struct MissedSessionsView: View {
    let group: MissedForehands.Group

    var body: some View {
        ScrollView {
            LazyVStack(spacing: 0) {
                ForEach(group.sessions) { session in
                    if session != group.sessions.first { Hairline() }
                    NavigationLink(value: AnswersRoute.strokes(session, group.movement)) { row(session) }.buttonStyle(.plain)
                }
            }
            .padding(Space.page)
        }
        .screenBackground()
        .bandNavigation(group.title)
    }

    private func row(_ session: SessionStrokes) -> some View {
        HStack(spacing: Space.m) {
            SideBySide {
                Text(session.date.map(Format.day) ?? "Buổi cũ").font(.headline)
            } trailing: {
                Text("\(session.count) cú hỏng").font(.subheadline.monospacedDigit()).foregroundStyle(Palette.faint)
            }
            Image(systemName: "chevron.right").font(.footnote.weight(.bold)).foregroundStyle(Palette.faint).accessibilityHidden(true)
        }
        .foregroundStyle(Palette.ink)
        .padding(.vertical, Space.s)
        .frame(minHeight: Touch.button)
        .contentShape(Rectangle())
        .accessibilityElement(children: .combine)
    }
}
