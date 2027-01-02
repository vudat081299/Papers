import Foundation

/// Puts corrections made on the web page into the files of a session (SPEC section 8).
/// The page wins where the phone has nothing new to say. When both changed the same thing the later one wins, and the other is kept in `clashes`.
public struct EditMerge: Equatable, Sendable {
    /// The last edit taken for one field of one stroke. It is not taken again, whatever the player does to the stroke afterwards.
    public struct Done: Codable, Equatable, Sendable {
        public var editID: String
        public var value: String?
        /// When it was made, which tells a value from there from the same one chosen on this phone.
        public var at: Double

        public init(editID: String, value: String?, at: Double) { self.editID = editID; self.value = value; self.at = at }

        enum CodingKeys: String, CodingKey { case editID = "edit_id", value, at }
    }

    /// Both sides changed one thing. The player can still choose the other value.
    public struct Clash: Codable, Equatable, Sendable {
        /// The id the stroke has on this phone.
        public var strokeID: String
        public var field: String
        /// `nil`, like `web`: nothing, because the player had taken it back.
        public var here: String?
        public var hereAt: Double
        public var web: String?
        public var webAt: Double
        public var tookWeb: Bool

        public init(strokeID: String, field: String, here: String?, hereAt: Double, web: String?, webAt: Double, tookWeb: Bool) {
            self.strokeID = strokeID; self.field = field; self.here = here; self.hereAt = hereAt
            self.web = web; self.webAt = webAt; self.tookWeb = tookWeb
        }

        enum CodingKeys: String, CodingKey { case strokeID = "stroke_id", field, here, hereAt = "here_at", web, webAt = "web_at", tookWeb = "took_web" }
    }

    public private(set) var labels: [StrokeLabel]
    public private(set) var outcomes: [OutcomeRecord]
    /// By `StrokeEdit.key`.
    public private(set) var done: [String: Done]
    public private(set) var clashes: [Clash]
    /// Edits this phone is the first to take: the server is told once the session has been sent.
    public private(set) var settled: [StrokeEdit] = []
    /// By the id a stroke has here.
    private let told: [[String: StrokeWord]]

    /// `told`: as in `RowMerge`. `strokes`: of `strokes.json`, without those the player added. `startT`: zero of the times on the web.
    public init(_ edits: [StrokeEdit], strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord], startT: Double, told: [[StrokeWord]] = [],
                done: [String: Done], clashes: [Clash]) {
        self.labels = labels; self.outcomes = outcomes; self.done = done; self.clashes = clashes
        let found = Set(strokes.map(\.eventID))
        let guessed = Set(strokes.filter { $0.kind != .none }.map(\.eventID))
        let all = strokes + labels.filter { !found.contains($0.eventID) && !$0.deleted }.map { StrokeEvent.manual($0, samples: [], sync: nil) }
        let times = Dictionary(all.map { ($0.eventID, $0.tWatch) }, uniquingKeysWith: { first, _ in first })
        let known = found.union(labels.map(\.eventID)), places = all.map { (id: $0.eventID, t: $0.tWatch) }
        var targets = StrokeEdit.strokes(of: edits, known: known, among: places, startT: startT)
        // Once another phone has sent the session, the page has another id for the same stroke.
        for edit in edits where targets[edit.strokeID] == nil {
            let t = startT + edit.tS
            targets[edit.strokeID] = places.filter { abs($0.t - t) < TennisConfig.eventMatchSeconds }.min { abs($0.t - t) < abs($1.t - t) }?.id
        }
        self.told = told.map { words in
            let ids = NearestStrokes.match(words.map { ($0.id, startT + $0.t) }, among: places, known: known)
            return Dictionary(words.map { (ids[$0.id] ?? $0.id, $0) }, uniquingKeysWith: { $1 })
        }
        // What the player sees at each stroke: its result may still have an id from before.
        var results = ShotTable.attach(outcomes, to: all)
        for record in outcomes where times[record.eventID] == nil { results[record.eventID] = record }

        for edit in StrokeEdit.oldestFirst(edits) {
            guard let change = edit.change else { continue }
            let id = targets[edit.strokeID] ?? edit.strokeID, kindThere = self.told.compactMap { $0[id]?.kind }.first.flatMap(StrokeKind.init(rawValue:))
            // Only the other phone has found this stroke. Without a kind it cannot be shown here, so it is left for that phone.
            if targets[edit.strokeID] == nil, kindThere == nil, !self.labels.contains(where: { $0.eventID == id }), !change.hasKind { continue }
            if edit.takenAt == nil { settled.append(edit) }
            guard self.done[edit.key]?.editID != edit.editID else { continue }
            let t = times[id] ?? startT + edit.tS
            switch change {
            case .kind(let kind):
                let label = self.labels.filter { $0.eventID == id }.max { $0.updatedAt < $1.updatedAt }
                // Without its label a stroke the app did not find would be gone.
                if kind != nil || guessed.contains(id),
                   takes(edit, for: id, over: label.map { (($0.deleted ? .none : $0.kind).rawValue, $0.updatedAt) }) {
                    self.labels.removeAll { $0.eventID == id }
                    if let kind { self.labels.append(StrokeLabel(eventID: id, tWatch: t, kind: kind, author: "web", updatedAt: edit.time)) }
                }
            case .outcome(let outcome):
                let old = results[id]
                if takes(edit, for: id, over: old.map { ($0.outcome.rawValue, $0.updatedAt) }) {
                    results[id] = outcome.map { OutcomeRecord(eventID: id, tWatch: t, outcome: $0, updatedAt: edit.time) }
                    self.outcomes.removeAll { $0.eventID == id || $0.eventID == old?.eventID }
                    if let new = results[id] { self.outcomes.append(new) }
                    // Taken away here and scored there: it comes back.
                    if outcome != nil, !known.contains(id), !self.labels.contains(where: { $0.eventID == id }), let kindThere {
                        self.labels.append(StrokeLabel(eventID: id, tWatch: t, kind: kindThere, author: "web", updatedAt: edit.time))
                    }
                }
            }
            self.done[edit.key] = Done(editID: edit.editID, value: edit.value, at: edit.time)
        }
        if self.labels != labels { self.labels.sort { $0.tWatch < $1.tWatch } }
    }

    /// `here`: what the player chose on this phone, and when.
    private mutating func takes(_ edit: StrokeEdit, for id: String, over here: (value: String, at: Double)?) -> Bool {
        let older = clashes.filter { $0.strokeID != id || $0.field != edit.field }
        guard here?.value != edit.value else {
            // Both say the same now, unless it is the edit that began it: the app was closed before it was noted as done.
            clashes.removeAll { $0.strokeID == id && $0.field == edit.field && ($0.web != edit.value || $0.webAt != edit.time) }
            return false
        }
        // Only the page has said something: the value came from there, or the page had it in view and it was no news of this phone.
        let isFromThere = done[edit.key].map { $0.value == here?.value && $0.at == here?.at } ?? false
        let isOld = told.allSatisfy { ($0[id].flatMap { edit.field == StrokeEdit.Field.kind ? $0.kind : $0.outcome }) == here?.value }
        guard let here, !isFromThere, here.value != edit.was || !isOld else {
            clashes = older
            return true
        }
        let tookWeb = edit.time > here.at
        clashes = older + [Clash(strokeID: id, field: edit.field, here: here.value, hereAt: here.at, web: edit.value, webAt: edit.time, tookWeb: tookWeb)]
        return tookWeb
    }
}

extension StrokeEdit {
    /// For `EditMerge.done`: the id the page knows, which a new analysis does not change.
    public var key: String { "\(strokeID) \(field)" }
}
