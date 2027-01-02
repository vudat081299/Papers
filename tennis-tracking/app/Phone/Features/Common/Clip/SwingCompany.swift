import Foundation
import TennisCore

/// The swings that one swing is seen among: those whose wrist goes the same way.
struct SwingCompany: Equatable, Sendable {
    enum Standing: Equatable, Sendable {
        /// `count`: its strokes in every session, with this one. `isOnly`: there is no other group of the kind.
        case group(letter: String, state: StrokeGroups.State, count: Int, isOnly: Bool)
        /// Like no group.
        case odd
        case noJolt
        /// The samples do not tell which way the wrist went.
        case noPath
        /// Its session has too many strokes to take part in the groups.
        case tooLong
    }

    /// More lines than this hide the one that matters.
    static let most = 5

    let standing: Standing
    /// From the time of the stroke to its jolt.
    let snapS: Double?
    /// The last few of the group, the oldest first.
    let earlier: [Swing]
    /// The middle half of the group in this session at every point of the curves. Empty with too few strokes to call anything usual.
    let low: [Double?]
    let high: [Double?]
    /// The strokes of the group in this session; `nil` without a group.
    let peers: Set<String>?

    var hasUsual: Bool { !low.isEmpty }

    /// Nothing to be compared with.
    init(_ standing: Standing, snapS: Double? = nil) {
        (self.standing, self.snapS, earlier, low, high, peers) = (standing, snapS, [], [], [], nil)
    }

    /// `session`: all of the group in the session of the stroke; `before`: the last ones of earlier sessions. Both in time order.
    init(_ standing: Standing, of item: StrokeItem, snapS: Double, session: [Swing], before: [Swing]) {
        self.standing = standing
        self.snapS = snapS
        earlier = (before + session.filter { $0.id != item.id && $0.tWatch < item.tWatch }).suffix(Self.most)
        let usual = SwingCurve.usual(session.map(\.curve))
        low = usual?.low ?? []
        high = usual?.high ?? []
        peers = Set(session.map(\.id))
    }

    /// The slowest and the fastest of the earlier ones.
    var peaks: ClosedRange<Double>? {
        let all = earlier.map(\.peakDPS)
        return all.min().flatMap { low in all.max().map { low...$0 } }
    }

    /// Whom the stroke is compared with, or why with nobody.
    func note(_ kind: StrokeKind) -> String {
        whom(kind) + (earlier.isEmpty && !hasUsual ? "" : " Các đường chồng nhau ở lúc giật, thường là lúc bóng chạm vợt.")
    }

    private func whom(_ kind: StrokeKind) -> String {
        let name = kind.title.lowercased()
        switch standing {
        case .odd: return "Cú này đi khác mọi kiểu \(name) của bạn, nên không so với kiểu nào."
        case .noJolt: return "Không thấy cú giật, có thể là vung không bóng. App không so cú này với cú khác."
        case .noPath: return "Không đủ dữ liệu để biết cổ tay đi đường nào, nên không so với cú khác."
        case .tooLong: return "Buổi này có trên \(Format.count(TennisConfig.webWristMaxStrokes)) cú, nên app không xếp kiểu cho cú của buổi. Lần sau hãy chia buổi dài thành hai buổi trên Watch."
        case .group(_, _, count: 1, isOnly: true): return "Chưa có cú \(name) nào khác để so."
        case .group(let letter, let state, let count, let isOnly):
            let whom = isOnly ? "So với \(Format.number(Double(count - 1))) cú \(name) khác của bạn, mọi buổi."
                : "So với kiểu \(letter): \(Format.number(Double(count))) cú \(name) có đường cổ tay giống nhau, mọi buổi."
            switch state {
            case .split: return whom
            case .one: return whom + " Các cú đi theo một kiểu."
            case .unsure: return whom + " Có dấu hiệu nhiều kiểu nhưng chưa tách rõ, đánh thêm thì nhóm có thể đổi."
            case .few: return whom + " Cần khoảng \(TennisConfig.groupEnough) cú mới biết bạn có mấy kiểu."
            }
        }
    }
}

/// Finds the company of a stroke, and remembers what it takes while the player goes from stroke to stroke.
@MainActor
final class SwingHistory {
    private let library: SessionLibrary
    private var file: CurveFile?
    /// Goes on when the player goes on to another stroke: that one needs it, too.
    private var others: Task<[SessionWays], Never>?
    private let memory = GroupMemory()

    init(library: SessionLibrary) { self.library = library }

    deinit { others?.cancel() }

    /// `nil` when nothing measured the swing.
    func company(of item: StrokeItem, in bundle: SessionBundle) async -> SwingCompany? {
        guard item.kind != .none, item.kind != .unknown, let place = bundle.swingPlace else { return nil }
        if file?.holds(bundle.namedStrokes.map(\.stroke)) != true { file = await library.curves(bundle) }
        guard let file, let path = file.byStroke[item.id]?.path else { return nil }
        guard path.wrist != nil else { return SwingCompany(.noPath) }
        guard let snapS = path.snapS else { return SwingCompany(.noJolt) }

        guard !bundle.isTooLongForWays else { return SwingCompany(.tooLong) }

        let ways = await ways(of: item.kind, in: bundle.ways(in: file), beside: bundle.info, at: place)
        guard let groups = await memory.groups(of: .init(hand: bundle.info.racketHand, kind: item.kind), ways.all, ends: ways.ends),
              let own = ways.all.firstIndex(where: { $0.stroke == item.id && $0.session == bundle.info.sessionID }) else {
            return SwingCompany(.noPath)
        }
        guard let letter = groups.letters[own] else { return SwingCompany(.odd, snapS: snapS) }
        let alike = zip(ways.all, groups.letters).filter { $0.1 == letter }.map(\.0)
        let peers = Set(alike.filter { $0.session == bundle.info.sessionID }.map(\.stroke))
        let session = bundle.swings(of: item.kind, in: file).filter { peers.contains($0.id) }
        let missing = SwingCompany.most - session.filter { $0.tWatch < item.tWatch }.count
        let before = missing > 0 ? alike.prefix { $0.session != bundle.info.sessionID }.suffix(missing) : []
        return SwingCompany(.group(letter: letter, state: groups.state, count: alike.count, isOnly: Set(groups.letters.compactMap { $0 }).count == 1),
                            of: item, snapS: snapS, session: session, before: await library.swings(Array(before), of: item.kind))
    }

    /// Every stroke of the kind by date, and how many there are up to the end of each session.
    private func ways(of kind: StrokeKind, in session: SessionWays, beside info: SessionInfo, at place: SwingPlace) async -> (all: [SwingWay], ends: [Int]) {
        let task = others ?? Task { [library] in await library.ways(beside: info, at: place) }
        others = task
        let sessions = (await task.value + [session]).sorted { $0.order < $1.order }
        var (all, ends): ([SwingWay], [Int]) = ([], [])
        for ways in sessions.compactMap({ $0.ways[kind] }) {
            all += ways
            ends.append(all.count)
        }
        return (all, ends)
    }
}
