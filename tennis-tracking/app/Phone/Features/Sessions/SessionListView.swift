import SwiftUI
import TennisCore

@MainActor
struct SessionListView: View {
    @Environment(AppModel.self) private var app
    @Binding var path: [String]
    let onCapture: () -> Void
    @State private var model = SessionListModel()
    @State private var showsSettings = false
    @State private var showsExport = false
    @State private var deleting: SessionCard?
    @State private var recording: Recording?

    private struct Recording: Identifiable {
        let review: ReviewModel
        let purpose: OutcomeWalkView.Purpose
        var id: String { "\(review.sessionID)/\(purpose)" }
    }

    var body: some View {
        NavigationStack(path: $path) {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .screenBackground()
                .navigationTitle("Buổi chơi")
                .toolbar {
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Xuất cho máy tính", systemImage: "square.and.arrow.up") { showsExport = true }
                            .disabled(app.sessions?.isEmpty ?? true)
                    }
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Cài đặt", systemImage: "gearshape") { showsSettings = true }
                    }
                }
                .navigationDestination(for: String.self) { id in
                    SessionDetailView(app: app, sessionID: id) { path = [$0] }
                        // A joined session has a new id and needs a fresh screen.
                        .id(id)
                }
        }
        .sheet(isPresented: $showsSettings) { SettingsView() }
        .sheet(isPresented: $showsExport) { WebExportView(app: app) }
        .sheet(item: $recording) { OutcomeWalkView(model: $0.review, purpose: $0.purpose) }
        .task(id: app.sessions) { await model.load(app) }
        .onChange(of: app.analysis.revision) { Task { await app.reload() } }
        // Kinds and results may have been changed inside the session.
        .onChange(of: path) { if path.isEmpty { Task { await refresh() } } }
    }

    private func refresh() async {
        await app.reload()
        await model.load(app)
    }

    @ViewBuilder private var content: some View {
        if let sessions = app.sessions {
            if sessions.isEmpty { NoSessions(onCapture: onCapture) } else { list(sessions).safeAreaInset(edge: .bottom) { captureBar } }
        } else {
            ProgressView("Đang mở…")
        }
    }

    private var captureBar: some View {
        Button(action: onCapture) { Label("Quay buổi mới", systemImage: "video.fill") }
            .buttonStyle(.primary)
            .bottomBar()
    }

    private func list(_ sessions: [SessionCard]) -> some View {
        let sameDay = SessionListModel.sameDay(sessions.map { ($0.id, $0.date) })
        return List {
            if let newest = sessions.first {
                row(newest) { latest(newest, showsTime: sameDay.contains(newest.id)) }
            }
            if sessions.count > 1 {
                Text("Trước đó").font(.headline).foregroundStyle(Palette.ink).accessibilityAddTraits(.isHeader)
                    .padding(.top, Space.m)
                    .bareRow()
            }
            ForEach(sessions.dropFirst()) { card in
                earlier(card, isFirst: card.id == sessions[1].id, isLast: card.id == sessions.last?.id) {
                    Button { path.append(card.id) } label: {
                        SessionRow(card: card, state: app.analysis.states[card.id], tally: model.tallies[card.id], showsTime: sameDay.contains(card.id))
                    }
                    .buttonStyle(.plain)
                }
            }
        }
        .listStyle(.plain)
        .scrollContentBackground(.hidden)
        .refreshable { await refresh() }
        .confirmationDialog("Xoá cả buổi này?", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
                            titleVisibility: .visible, presenting: deleting) { card in
            Button("Xoá video, dữ liệu và nhãn", role: .destructive) { Task { await app.delete(card.id) } }
        } message: { card in
            Text(card.hasMotion ? "Không lấy lại được." : "Không lấy lại được. Watch chưa gửi xong dữ liệu của buổi này.")
        }
    }

    private func row<Content: View>(_ card: SessionCard, @ViewBuilder content: () -> Content) -> some View {
        content().bareRow().swipeActions { delete(card) }
    }

    /// A slice of the one card that holds all earlier sessions.
    private func earlier<Content: View>(_ card: SessionCard, isFirst: Bool, isLast: Bool, @ViewBuilder content: () -> Content) -> some View {
        content()
            .listRowSeparator(.hidden)
            .listRowInsets(EdgeInsets(top: 0, leading: Space.l * 2, bottom: 0, trailing: Space.l * 2))
            .listRowBackground(CardRowBackground(isFirst: isFirst, isLast: isLast))
            .swipeActions { delete(card) }
    }

    private func delete(_ card: SessionCard) -> some View {
        Button("Xoá", systemImage: "trash") { deleting = card }.tint(Palette.stop)
    }

    private func latest(_ card: SessionCard, showsTime: Bool) -> some View {
        let review = model.latest?.sessionID == card.id ? model.latest : nil
        return LatestSessionCard(card: card, state: app.analysis.states[card.id], tally: model.tallies[card.id], showsTime: showsTime, review: review) {
            path.append(card.id)
        } onRecord: { purpose in
            if let review { recording = Recording(review: review, purpose: purpose) }
        }
    }
}

@MainActor
struct NoSessions: View {
    let onCapture: () -> Void

    var body: some View {
        ScrollView {
            EmptyState("Chưa có buổi nào", text: "Đặt iPhone sau góc sân, đeo Watch, rồi quay. App tìm từng cú cho bạn xem lại.") {
                Button(action: onCapture) { Label("Quay buổi mới", systemImage: "video.fill") }.buttonStyle(.primary)
            }
            .padding(.top, Space.xl)
        }
    }
}

private extension View {
    /// A row that draws its own card.
    func bareRow() -> some View {
        listRowSeparator(.hidden)
            .listRowBackground(Color.clear)
            .listRowInsets(EdgeInsets(top: Space.xs, leading: Space.l, bottom: Space.xs, trailing: Space.l))
    }
}
