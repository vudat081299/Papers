import Foundation
import TennisCore

extension PlayerQuestion {
    static func placesOfMisses(_ look: EarlyLook) -> PlayerQuestion {
        let question = "Khi hỏng tôi đứng ở đâu?"
        let results = Figure(title: "Kết quả đã chấm", remark: remark(look), picture: .results(look.tally))
        let explanation = [
            "Chỉ tính cú thuận tay đã chấm và thấy được chỗ đứng. Chỗ đứng là khoảng cách tới vạch cuối.",
            "Đây là đếm, chưa phải so sánh: app không nói đứng xa thì hỏng nhiều hơn.",
        ]
        guard let places = look.places else {
            let isEmpty = look.tally.isEmpty
            return PlayerQuestion(question, answer: isEmpty ? "Chưa chấm cú nào" : "Chưa đủ cú",
                                  scope: "Cần \(EarlyLook.minForPlace) cú vào và \(EarlyLook.minForPlace) cú hỏng thấy được chỗ đứng.", isWaiting: true,
                                  page: Page(title: "Chỗ đứng khi hỏng", figures: isEmpty ? [] : [results], explanation: explanation))
        }
        let words = words(places)
        let count = Format.count(places.landed.strokes + places.missed.strokes)
        return PlayerQuestion(question, answer: words.answer, scope: "\(words.where)\(count) cú, chỉ đếm, chưa so", picture: .places(places),
                              page: Page(title: "Chỗ đứng khi hỏng", figures: [Figure(picture: .places(places)), results], explanation: explanation))
    }

    private static func remark(_ look: EarlyLook) -> String {
        let count = "\(look.rate.landed) trên \(look.rate.known) cú rõ kết quả vào sân"
        return look.rate.share.map { "\(count), \(Format.percent($0))" } ?? count
    }

    /// The side of the baseline is said once when both stand on the same one.
    private static func words(_ places: EarlyLook.Places) -> (answer: String, where: String) {
        let (missed, landed) = (places.missed.depth, places.landed.depth)
        let both = "Hỏng ở \(Format.metres(abs(missed))), vào ở \(Format.metres(abs(landed)))"
        if missed > 0, landed > 0 { return (both, "sau vạch cuối. ") }
        if missed <= 0, landed <= 0 { return (both, "trong sân, tính từ vạch cuối. ") }
        return ("Hỏng: \(Format.depth(missed).lowercased()), vào: \(Format.depth(landed).lowercased())", "")
    }
}
