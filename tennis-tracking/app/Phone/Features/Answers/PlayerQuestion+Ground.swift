import Foundation
import TennisCore

extension PlayerQuestion {
    /// Where the player stands, over all strokes of all sessions.
    static func usualPlace(_ sessions: [SessionRows]) -> PlayerQuestion {
        let question = "Tôi hay đứng ở đâu?"
        let places = sessions.flatMap(\.places)
        let explanation = [
            "Đếm mọi loại cú thấy được chỗ đứng, trong mọi buổi. Mỗi ô là một mét vuông, ô càng đậm càng nhiều cú. Vạch đậm là vạch cuối.",
            "Đổi sân thì app gập hai nửa sân làm một.",
        ]
        guard places.count >= TennisConfig.positionMinStrokes else {
            return PlayerQuestion(question, answer: "Chưa đủ cú", scope: "Cần \(TennisConfig.positionMinStrokes) cú thấy được chỗ đứng, đang có \(places.count).",
                                  isWaiting: true, page: Page(title: "Chỗ hay đứng", explanation: explanation))
        }
        let zones = Dictionary(grouping: places) { CourtZone(depth: Court.depth(x: $0.x)) }.mapValues(\.count)
        let ranked = CourtZone.allCases.filter { zones[$0] != nil }.sorted { zones[$0]! > zones[$1]! }
        let shares = ranked.map { "\($0.title): \(Format.percent(Double(zones[$0]!) / Double(places.count)))" }.joined(separator: ". ")
        let ground = AnswerPicture.ground(Dictionary(grouping: places.map(onDrawing), by: HeatMap.Cell.init(containing:)).mapValues(\.count))
        let count = sessions.filter { !$0.places.isEmpty }.count
        return PlayerQuestion(question, answer: ranked[0].habit, scope: "\(Format.count(places.count)) cú, \(count) buổi", picture: ground,
                              page: Page(title: "Chỗ hay đứng", figures: [Figure(remark: shares + ".", picture: ground)], explanation: explanation))
    }

    /// A player far outside the court is drawn at the edge of the ground, never left out.
    private static func onDrawing(_ place: Point2) -> Point2 {
        Point2(x: max(-5.5, place.x), y: min(max(-1.5, place.y), Court.width + 1.5))
    }
}

private extension CourtZone {
    /// Said of most strokes.
    var habit: String {
        switch self {
        case .net: return "Gần lưới"
        case .inside: return "Trong sân"
        case .baseline: return "Ngay sau vạch cuối"
        case .deep: return "Sau vạch cuối hơn 1 m"
        case .unknown: return "Chưa rõ"
        }
    }
}
