import SwiftUI
import TennisCore

@MainActor
struct SessionListView: View {
    @Environment(AppModel.self) private var app
    @Binding var path: [String]
    let onCapture: () -> Void
    @State private var showsSettings = false
    @State private var showsExport = false
    @State private var deleting: SessionCard?

    var body: some View {
        NavigationStack(path: $path) {
            content
                .navigationTitle("Buổi chơi")
                .toolbar {
                    ToolbarItem(placement: .topBarLeading) {
                        Button("Cài đặt", systemImage: "gearshape") { showsSettings = true }
                    }
                    ToolbarItem(placement: .topBarTrailing) {
                        Button("Xuất cho máy tính", systemImage: "square.and.arrow.up") { showsExport = true }
                            .disabled(app.sessions?.isEmpty ?? true)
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
        .sheet(isPresented: $showsExport) { WebExportView(app: app) }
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

@MainActor
struct SessionRow: View {
    let card: SessionCard
    let state: AnalysisState?

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline) {
                Text(Format.day(card.date)).font(.headline)
                Spacer()
                Text(Format.time(card.date)).font(.subheadline).foregroundStyle(.secondary)
            }
            if let drill = card.info.drill { Text(drill).font(.subheadline) }
            HStack(spacing: 12) {
                if card.videoSeconds > 0 { Label(Format.spokenDuration(card.videoSeconds), systemImage: "video") }
                if let count = card.strokeCount { Label("\(count) cú", systemImage: "figure.tennis") }
                Label(Format.bytes(card.bytes), systemImage: "internaldrive")
            }
            .font(.footnote)
            .labelStyle(.tight)
            .foregroundStyle(.secondary)
            if let line = status { Label(line.text, systemImage: line.symbol).labelStyle(.tight).font(.footnote.weight(.medium)).foregroundStyle(line.tint) }
        }
        .padding(.vertical, 4)
        .accessibilityElement(children: .combine)
    }

    private var status: (text: String, symbol: String, tint: Color)? {
        switch state {
        case .waitingForWatch(let received, let total):
            return ("Đang chờ file từ Watch" + (total.map { " (\(received)/\($0))" } ?? ""), "applewatch", .orange)
        case .queued: return ("Chờ phân tích", "clock", .secondary)
        case .running(let step, let fraction): return ("\(step.title) · \(Format.percent(fraction))", "wand.and.stars", .accentColor)
        case .needsCalibration: return ("Chưa đánh dấu vạch sân", "viewfinder", .orange)
        case .needsWearer: return ("Cần bạn chỉ ra mình trong hình", "person.crop.circle.badge.questionmark", .orange)
        case .blocked: return ("Chưa khớp được giờ hai máy", "exclamationmark.triangle", .red)
        case .paused: return ("Đã tạm dừng phân tích", "pause.circle", .secondary)
        case .failed: return ("Phân tích gặp lỗi", "xmark.octagon", .red)
        case .noVideo: return ("Chỉ có dữ liệu Watch", "video.slash", .secondary)
        case .done, .none: return nil
        }
    }
}
