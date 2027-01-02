import Foundation

/// What the player said about one stroke, as a row of the table `sessions` tells it. What is missing is as the app found it.
public struct StrokeWord: Codable, Equatable, Sendable {
    public var id: String
    public var t: Double
    /// `none`: rejected.
    public var kind: String?
    public var outcome: String?

    public init(id: String, t: Double, kind: String? = nil, outcome: String? = nil) { (self.id, self.t, self.kind, self.outcome) = (id, t, kind, outcome) }
}

extension WebSession {
    /// Everything the player said about the strokes, and nothing else.
    public var words: [StrokeWord] {
        strokes.filter { $0.corrected || $0.outcome != nil }
            .map { StrokeWord(id: $0.id, t: $0.t, kind: $0.corrected ? $0.kind.rawValue : nil, outcome: $0.outcome?.rawValue) }
            + (rejected ?? []).map { StrokeWord(id: $0.id, t: $0.t, kind: StrokeKind.none.rawValue) }
    }
}

/// Puts the row that another phone wrote for the same session into the files of this one (SPEC section 8), stroke by stroke and field by field.
/// `told` says which side has changed something: what the row had before is no news, and what this phone has not touched since gives way. Where both changed
/// it, or nobody can tell, the phone keeps its own, and the other value goes to `clashes`.
public struct RowMerge: Equatable, Sendable {
    public private(set) var labels: [StrokeLabel]
    public private(set) var outcomes: [OutcomeRecord]
    public private(set) var clashes: [EditMerge.Clash]
    /// This phone says something that the row does not.
    public private(set) var isAhead = false

    /// By the id a stroke has here.
    private let told: [[String: StrokeWord]]
    /// The app that wrote it reads a row before it writes over it. An older one just replaced it, so a value may be missing that nobody took back.
    private let isCareful: Bool
    private let start: Double

    /// `told`: the words of the last row both sides agreed on, and of those this phone sent since without hearing that they arrived.
    /// `strokes`: of `strokes.json`, without those the player added. `startT`: zero of the times on the web.
    public init(_ web: WebSession, told: [[StrokeWord]], strokes: [StrokeEvent], labels: [StrokeLabel], outcomes: [OutcomeRecord], startT: Double, clashes: [EditMerge.Clash]) {
        let found = Set(strokes.map(\.eventID)), guessed = Set(strokes.filter { $0.kind != .none }.map(\.eventID))
        let added = labels.filter { !found.contains($0.eventID) }
        let all = strokes + added.map { StrokeEvent.manual($0, samples: [], sync: nil) }
        let results = ShotTable.attach(outcomes, to: all)
        // With the strokes this phone has no more, so that they keep one id, too.
        var places = all.map { (id: $0.eventID, t: $0.tWatch - startT) }
        var known: [[String: StrokeWord]] = []
        for words in told {
            let ids = NearestStrokes.match(words.map { ($0.id, $0.t) }, among: places)
            places += words.filter { ids[$0.id] == nil }.map { ($0.id, $0.t) }
            known.append(Dictionary(words.map { (ids[$0.id] ?? $0.id, $0) }, uniquingKeysWith: { $1 }))
        }
        self.labels = labels; self.outcomes = outcomes; self.clashes = clashes; self.told = known
        isCareful = web.rejected != nil
        start = Timestamp.date(web.startedAt)?.timeIntervalSince1970 ?? 0

        let there: [(id: String, t: Double, stroke: WebStroke?)] = web.strokes.map { ($0.id, $0.t, $0) } + (web.rejected ?? []).map { ($0.id, $0.t, nil) }
        let ids = NearestStrokes.match(there.map { ($0.id, $0.t) }, among: places)
        var seen: Set<String> = []
        for (old, t, stroke) in there {
            let id = ids[old] ?? old
            guard seen.insert(id).inserted else { continue }
            merge(id, t: t, tWatch: startT + t, with: stroke, isFound: guessed.contains(id), result: results[id])
        }
        for stroke in all where !seen.contains(stroke.eventID) { meetMissing(stroke, isFound: guessed.contains(stroke.eventID), result: results[stroke.eventID]) }
        if self.labels != labels { self.labels.sort { $0.tWatch < $1.tWatch } }
    }

    private func label(_ id: String) -> StrokeLabel? { labels.filter { $0.eventID == id }.max { $0.updatedAt < $1.updatedAt } }

    /// `stroke`: `nil` when the player rejected it there.
    private mutating func merge(_ id: String, t: Double, tWatch: Double, with stroke: WebStroke?, isFound: Bool, result: OutcomeRecord?) {
        let label = label(id), rejected = StrokeKind.none.rawValue
        guard isFound || label != nil else { return meetUnknown(id, t: t, tWatch: tWatch, stroke, result: result) }
        let here = (kind: label.map { $0.deleted ? rejected : $0.kind.rawValue }, outcome: result?.outcome.rawValue)
        let web = (kind: stroke.map { $0.corrected ? $0.kind.rawValue : nil } ?? rejected, outcome: stroke?.outcome?.rawValue)
        var (kind, outcome) = (choose(StrokeEdit.Field.kind, of: id, here: here.kind, since: label?.updatedAt, web: web.kind, told: told.map { $0[id]?.kind }, at: start + t), here.outcome)
        // Of a stroke rejected on either side nobody sees the result. It stays in the files, in case the stroke comes back.
        if stroke != nil {
            outcome = choose(StrokeEdit.Field.outcome, of: id, here: here.outcome, since: result?.updatedAt, web: web.outcome, told: told.map { $0[id]?.outcome }, at: start + t)
        }
        if kind != web.kind || (kind != rejected && outcome != web.outcome) { isAhead = true }
        // One this phone did not find is only there with a name.
        if !isFound, kind == nil { kind = stroke?.kind.rawValue }
        if kind != here.kind { name(id, kind, tWatch: label?.tWatch ?? tWatch, isFound: isFound, at: start + t) }
        if outcome != here.outcome { score(id, outcome, over: result, tWatch: tWatch, at: start + t) }
    }

    /// Not found here, or taken away. What the player has said there since puts it in.
    private mutating func meetUnknown(_ id: String, t: Double, tWatch: Double, _ stroke: WebStroke?, result: OutcomeRecord?) {
        guard let stroke else { return }
        let kind = stroke.corrected ? stroke.kind.rawValue : nil, outcome = stroke.outcome?.rawValue, old = told.last?[id]
        guard kind != nil || outcome != nil, old?.kind != kind || old?.outcome != outcome else {
            // Taken away here, and the row still has it.
            if old != nil { isAhead = true }
            return
        }
        name(id, stroke.kind.rawValue, tWatch: tWatch, isFound: false, at: start + t)
        score(id, outcome, over: result, tWatch: tWatch, at: start + t)
    }

    /// The row does not have the stroke at all.
    private mutating func meetMissing(_ stroke: StrokeEvent, isFound: Bool, result: OutcomeRecord?) {
        let id = stroke.eventID, label = label(id), here = StrokeWord(id: id, t: 0, kind: label.map { ($0.deleted ? .none : $0.kind).rawValue }, outcome: result?.outcome.rawValue)
        // Nothing was said about it, or nobody sees it here either.
        guard here.kind != nil || here.outcome != nil, here.kind != StrokeKind.none.rawValue, isFound || label != nil else { return }
        // The app there did not find it and has not heard of it, or never read what it wrote over.
        guard told.first?[id] != nil, isCareful || !isFound else { return isAhead = true }
        // It was there, so the player took it away. One the app found here has to be rejected, or it would stay.
        if isCareful, told.allSatisfy({ $0[id]?.kind == here.kind && $0[id]?.outcome == here.outcome }) {
            clashes.removeAll { $0.strokeID == id }
            name(id, StrokeKind.none.rawValue, tWatch: stroke.tWatch, isFound: isFound, at: start)
            if !isFound { score(id, nil, over: result, tWatch: stroke.tWatch, at: start) }
        } else {
            isAhead = true
            keep(StrokeEdit.Field.kind, of: id, here: here.kind, since: label?.updatedAt ?? result?.updatedAt, web: StrokeKind.none.rawValue, at: start)
        }
    }

    private mutating func name(_ id: String, _ kind: String?, tWatch: Double, isFound: Bool, at time: Double) {
        labels.removeAll { $0.eventID == id }
        guard let kind = kind.flatMap(StrokeKind.init(rawValue:)), isFound || kind != .none else { return }
        labels.append(StrokeLabel(eventID: id, tWatch: tWatch, kind: kind, deleted: kind == .none, author: "web", updatedAt: time))
    }

    private mutating func score(_ id: String, _ outcome: String?, over old: OutcomeRecord?, tWatch: Double, at time: Double) {
        outcomes.removeAll { $0.eventID == id || $0.eventID == old?.eventID }
        guard let outcome = outcome.flatMap(ShotOutcome.init(rawValue:)) else { return }
        outcomes.append(OutcomeRecord(eventID: id, tWatch: old?.tWatch ?? tWatch, outcome: outcome, updatedAt: time))
    }

    /// The value that holds from now on.
    private mutating func choose(_ field: String, of id: String, here: String?, since: Double?, web: String?, told: [String?], at time: Double) -> String? {
        let told = told.isEmpty ? [nil] : told
        // Nothing new was said there. An older value than the last one sent is news: it may have been chosen again.
        if told.last == web { return here }
        if here != web, !told.allSatisfy({ $0 == here }) || (!isCareful && here != nil) {
            keep(field, of: id, here: here, since: since, web: web, at: time)
            return here
        }
        clashes.removeAll { $0.strokeID == id && $0.field == field }
        return web
    }

    private mutating func keep(_ field: String, of id: String, here: String?, since: Double?, web: String?, at time: Double) {
        clashes.removeAll { $0.strokeID == id && $0.field == field }
        clashes.append(.init(strokeID: id, field: field, here: here, hereAt: since ?? time, web: web, webAt: time, tookWeb: false))
    }
}
