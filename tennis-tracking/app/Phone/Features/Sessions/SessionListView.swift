import SwiftUI
import TennisCore

/// The home page and the sessions behind it.
@MainActor
struct SessionListView: View {
    @Environment(AppModel.self) private var app
    @Environment(\.mainNavigation) private var navigation
    @Binding var path: [String]
    @State private var model = SessionListModel()
    @State private var sheet: Sheet?
    @State private var deleting: SessionCard?
    @State private var showsLive = false
    @State private var showsHealth = false
    @State private var refreshes = 0
    @State private var request: AnalysisRequest?
    @State private var watched: Watched?

    /// A stroke opened from the home page.
    private struct Watched: Hashable {
        let stroke: String
        let among: [String]
    }

    private enum Sheet: Identifiable {
        case settings, account, export
        case record(ReviewModel, OutcomeWalkView.Purpose)

        var id: String {
            switch self {
            case .settings: return "settings"
            case .account: return "account"
            case .export: return "export"
            case .record(let review, _): return review.sessionID
            }
        }
    }

    private struct Basis: Equatable {
        let sessions: [SessionCard]?
        let refreshes: Int
    }

    var body: some View {
        NavigationStack(path: $path) {
            content
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .screenBackground()
                .navigationTitle(MainPage.sessions.title)
                .toolbar(.hidden, for: .navigationBar)
                .navigationDestination(for: String.self) { id in
                    SessionDetailView(app: app, sessionID: id, onGone: { path = [] }) { path = [$0] }
                        // A joined session has a new id and needs a fresh screen.
                        .id(id)
                }
                .navigationDestination(item: $watched) { watched in
                    if let review = model.latest { StrokeDetailView(model: review, ids: watched.among, start: watched.stroke) }
                }
                .navigationDestination(isPresented: $showsHealth) { HealthView(app: app) }
        }
        .sheet(item: $sheet, onDismiss: { Task { await refresh() } }, content: content)
        .fullScreenCover(isPresented: $showsLive, onDismiss: { Task { await refresh() } }) { LiveView(app: app) { path = [$0] } }
        .carriesOut($request, for: model.latest) { path = [$0] }
        .task(id: Basis(sessions: app.sessions, refreshes: refreshes)) { await model.load(app) }
        .onChange(of: app.analysis.revision) { Task { await refresh() } }
        // Kinds and results may have been changed inside the session.
        .onChange(of: watched) { if watched == nil { Task { await refresh() } } }
        .onChange(of: path) { if path.isEmpty { Task { await refresh() } } }
    }

    private func refresh() async {
        await app.reload()
        refreshes += 1
    }

    @ViewBuilder private var content: some View {
        if let sessions = app.sessions {
            if sessions.isEmpty {
                FirstDayPage(menu: menu, live: live, isFetching: app.cloud.isFetching) { navigation.film(nil) }.mainBar(filmsItself: true)
            } else {
                home(sessions).mainBar()
            }
        } else {
            LoadingTop("Đang mở…")
        }
    }

    private func home(_ sessions: [SessionCard]) -> some View {
        HomePage(model: model, sessions: sessions, states: app.analysis.states, videoURL: app.repository.videoURL, cloud: { app.cloud.mark($0) }, menu: menu, live: live, onOpen: { path.append($0.id) },
                 onDelete: { deleting = $0 }, onRequest: { request = $0 }, onRecord: record, onWatch: { watched = Watched(stroke: $0, among: $1) }, onHealth: { showsHealth = true })
            .refreshable { await refresh() }
            .asksToDelete($deleting, cloud: app.cloud) { card in Task { await app.remove(card) } }
    }

    private var live: LiveDoor? {
        guard LiveRehearsal.isOn || LiveDoor.leads(to: app.link.availability) else { return nil }
        return LiveDoor(isRecording: app.link.recordingID != nil) { showsLive = true }
    }

    private var menu: HomeMenu {
        HomeMenu(canExport: app.sessions?.contains { !$0.isCopy } == true, account: app.cloud.entry, onSettings: { sheet = .settings }, onAccount: { sheet = .account }, onExport: { sheet = .export })
    }

    private func record(_ card: SessionCard, _ purpose: OutcomeWalkView.Purpose) {
        let review = model.latest.flatMap { $0.sessionID == card.id ? $0 : nil } ?? ReviewModel(app: app, sessionID: card.id)
        sheet = .record(review, purpose)
    }

    @ViewBuilder private func content(_ sheet: Sheet) -> some View {
        switch sheet {
        case .settings: SettingsView()
        case .account: AccountSheet(cloud: app.cloud)
        case .export: WebExportView(app: app)
        case .record(let review, let purpose): OutcomeWalkView(model: review, purpose: purpose)
        }
    }
}
