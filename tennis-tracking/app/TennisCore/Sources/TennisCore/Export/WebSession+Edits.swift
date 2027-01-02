import Foundation

extension WebSession {
    /// With the corrections made on the web page that the row does not have yet. The page lays them the same way (`TD.edits.lay`).
    public func laying(_ edits: [StrokeEdit]) -> WebSession {
        var session = self
        let index = Dictionary(strokes.enumerated().map { ($1.id, $0) }, uniquingKeysWith: { first, _ in first })
        let targets = StrokeEdit.strokes(of: edits, known: Set(index.keys), among: strokes.map { ($0.id, $0.t) })
        for edit in StrokeEdit.oldestFirst(edits) {
            guard let place = targets[edit.strokeID].flatMap({ index[$0] }) else { continue }
            session.strokes[place].take(edit)
        }
        return session
    }

    /// The edits for a phone that has the recording, too. Once another phone has taken one and sent the session, this row says what holds: the player may
    /// have changed the stroke there since. Such an edit gets the value of the row, and an id that changes with it, so that `EditMerge` takes each value once.
    /// One whose stroke is not in the row any more is left out. Edits nobody has taken stay as they are.
    public func current(_ edits: [StrokeEdit]) -> [StrokeEdit] {
        let stroke = Dictionary(strokes.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        let targets = StrokeEdit.strokes(of: edits, known: Set(stroke.keys), among: strokes.map { ($0.id, $0.t) })
        return edits.compactMap { edit in
            guard edit.takenAt != nil, let change = edit.change else { return edit }
            guard let now = targets[edit.strokeID].flatMap({ stroke[$0] }) else { return nil }
            var edit = edit
            let value: String?
            switch change {
            case .kind: value = now.corrected ? now.kind.rawValue : nil
            case .outcome: value = now.outcome?.rawValue
            }
            if value != edit.value { (edit.value, edit.editID) = (value, "\(edit.editID) \(value ?? "-")") }
            return edit
        }
    }

    /// What the player said about the strokes, as if it had been corrected on the page at the time of each stroke. So a recording that arrives
    /// again, or another phone with the same one, gets it back through `EditMerge`. That needs an empty `done`, and what it returns as `done` is
    /// not to be kept: these are no edits of the server. Without a `was`, anything the player did on that phone is newer and stays.
    public var playerEdits: [StrokeEdit] {
        let start = Timestamp.date(startedAt) ?? Date(timeIntervalSince1970: 0)
        return strokes.flatMap { stroke -> [StrokeEdit] in
            func edit(_ field: String, _ value: String) -> StrokeEdit {
                StrokeEdit(sessionID: sessionID, strokeID: stroke.id, field: field, value: value, was: nil, tS: stroke.t,
                           editID: "", updatedAt: Timestamp.string(start + stroke.t))
            }
            return (stroke.corrected ? [edit(StrokeEdit.Field.kind, stroke.kind.rawValue)] : [])
                + (stroke.outcome.map { [edit(StrokeEdit.Field.outcome, $0.rawValue)] } ?? [])
        }
    }

    /// The curves and the ways of the wrist are most of the size and wanted for one stroke at a time, so they get a file of their own.
    public func withoutCurves() -> (session: WebSession, curves: CurveFile) {
        var session = self
        var records: [CurveFile.Record] = []
        for (index, stroke) in strokes.enumerated() {
            guard let curve = stroke.curve else { continue }
            records.append(.init(eventID: stroke.id, tWatch: stroke.t, curve: curve,
                                 path: WristRecord(snapS: stroke.snapS, wrist: stroke.wrist, heightDeg: stroke.heightDeg, rollDeg: stroke.rollDeg,
                                                   face: stroke.face, top: stroke.top)))
            (session.strokes[index].curve, session.strokes[index].wrist) = (nil, nil)
        }
        return (session, CurveFile(fromS: curveFromS, stepS: curveStepS, wristFromS: wristFromS, wristStepS: wristStepS, curves: records))
    }
}

extension WebStroke {
    fileprivate mutating func take(_ edit: StrokeEdit) {
        switch edit.change {
        case .kind(let new?): (kind, corrected) = (new, true)
        case .kind(nil):
            // One the app did not find has nothing to go back to.
            if let modelKind, modelKind != .none { (kind, corrected) = (modelKind, false) }
        case .outcome(let new): outcome = new
        case nil: break
        }
    }
}
