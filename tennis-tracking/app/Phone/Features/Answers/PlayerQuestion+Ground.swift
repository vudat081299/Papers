import Foundation
import TennisCore

extension PlayerQuestion {
    /// Where the player stands, over all strokes of all sessions.
    static func usualPlace(_ sessions: [SessionRows]) -> PlayerQuestion {
        let places = sessions.flatMap(\.places)
        let explanation = [
            "Đếm mọi loại cú thấy được chỗ đứng, trong mọi buổi. Mỗi ô là một mét vuông, ô càng đậm càng nhiều cú. Vạch đậm là vạch cuối.",
            "Đổi sân thì app gập hai nửa sân làm một.",
        ]
        guard places.count >= TennisConfig.positionMinStrokes else {
            return PlayerQuestion(.ground, answer: "Chưa đủ cú", scope: "Cần \(TennisConfig.positionMinStrokes) cú thấy được chỗ đứng, đang có \(places.count).",
                                  isWaiting: true, progress: AnswerGoal(title: "Cú", done: places.count, goal: TennisConfig.positionMinStrokes),
                                  page: Page(explanation: explanation))
        }
        let zones = Dictionary(grouping: places.compactMap { Advice.zone(Court.depth(x: $0.x)) }) { $0 }.mapValues(\.count)
        let ranked = StandingZone.allCases.filter { zones[$0] != nil }.sorted { zones[$0]! > zones[$1]! }
        let shares = ranked.map { "\($0.title): \(Format.percent(Double(zones[$0]!) / Double(places.count)))" }.joined(separator: ". ")
        let ground = AnswerPicture.ground(Dictionary(grouping: places.map(onDrawing), by: CourtCell.init(containing:)).mapValues(\.count))
        let count = sessions.filter { !$0.places.isEmpty }.count
        return PlayerQuestion(.ground, answer: ranked[0].title, scope: "\(Format.count(places.count)) cú, \(count) buổi",
                              page: Page(figures: [Figure(remark: shares + ".", picture: ground)], explanation: explanation))
    }

    /// A player far outside the court is drawn at the edge of the ground, never left out.
    private static func onDrawing(_ place: Point2) -> Point2 {
        Point2(x: max(-5.5, place.x), y: min(max(-1.5, place.y), Court.width + 1.5))
    }
}
