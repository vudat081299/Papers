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
