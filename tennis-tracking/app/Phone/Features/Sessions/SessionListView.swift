import SwiftUI
import TennisCore

@MainActor
struct SessionListView: View {
    @Environment(AppModel.self) private var app
    @Binding var path: [String]
    let onCapture: () -> Void
    @State private var showsSettings = false
    @State private var deleting: SessionCard?

    var body: some View {
        NavigationStack(path: $path) {
            content
                .navigationTitle("Buổi chơi")
                .toolbar {
                    ToolbarItem(placement: .topBarLeading) {
                        Button("Cài đặt", systemImage: "gearshape") { showsSettings = true }
                    }
                }
                .safeAreaInset(edge: .bottom) {
                    Button(action: onCapture) { Label("Quay buổi mới", systemImage: "video.fill") }
                        .buttonStyle(.primary)
                        .padding(.horizontal, 20)
                        .padding(.vertical, 10)
                        .background(.bar)
                }
                .navigationDestination(for: String.self) { id in
                    SessionDetailView(app: app, sessionID: id) { path = [$0] }
                        // A joined session has a new id and needs a fresh screen.
                        .id(id)
                }
        }
        .sheet(isPresented: $showsSettings) { SettingsView() }
    }

    @ViewBuilder private var content: some View {
        if let sessions = app.sessions {
            if sessions.isEmpty {
                ContentUnavailableView {
                    Label("Chưa có buổi nào", systemImage: "figure.tennis")
                } description: {
                    Text("Đặt iPhone sau góc sân, mở app trên Watch, rồi bấm Quay buổi mới.")
                }
            } else {
                List(sessions) { card in
                    NavigationLink(value: card.id) { SessionRow(card: card, state: app.analysis.states[card.id]) }
                        .swipeActions {
                            Button("Xoá", systemImage: "trash") { deleting = card }.tint(.red)
                        }
                }
                .refreshable { await app.reload() }
                .onChange(of: app.analysis.revision) { Task { await app.reload() } }
                .confirmationDialog("Xoá cả buổi này?", isPresented: Binding(get: { deleting != nil }, set: { if !$0 { deleting = nil } }),
                                    titleVisibility: .visible, presenting: deleting) { card in
                    Button("Xoá video, dữ liệu và nhãn", role: .destructive) { Task { await app.delete(card.id) } }
                } message: { card in
                    Text(card.hasMotion ? "Không lấy lại được." : "Không lấy lại được. Watch chưa gửi xong dữ liệu của buổi này.")
                }
            }
        } else {
            ProgressView("Đang mở…").frame(maxWidth: .infinity, maxHeight: .infinity)
        }
    }
}
