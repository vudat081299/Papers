import Foundation
import TennisCore

/// Takes the rests out of a film that is already stored. The short film is made beside the old one, read back, and only then marked as ready.
struct RestRemover: Sendable {
    /// The folder of the session.
    let folder: URL
    /// On the clock of the frames.
    let keep: [ClosedRange<Double>]
    /// `film.json` as it will be.
    let film: FilmRecord

    func makeShortFilm(progress: @Sendable (Double) -> Void) async throws {
        try checkRoom()
        let place = ShortFilm(session: folder)
        try place.begin()
        do {
            try await FilmCopy(folder: folder, keep: keep).make(in: place, progress: progress)
            try TennisJSON.write(film, to: place.film)
            try place.markReady()
        } catch {
            place.remove()
            throw error
        }
    }

    private func checkRoom() throws {
        let times = VideoParts.times(1, in: folder)
        guard let first = times.first, let last = times.last else { throw FilmCopy.Failure.unreadable }
        let share = keep.reduce(0) { $0 + $1.upperBound - $1.lowerBound } / max(1, last - first)
        let bytes = Int64(Double(VideoParts.bytes(1, in: folder)) * min(1, share)) + JoinPlan.reserveBytes
        if let free = Device.freeBytes, free < bytes { throw FilmCopy.Failure.noRoom }
    }

    static func problem(_ error: Error) -> FilmProblem {
        if isDiskFull(error) { return FilmProblem(text: "iPhone không đủ chỗ trống để làm. Video cũ vẫn còn nguyên. Hãy xoá bớt rồi thử lại.") }
        switch error as? FilmCopy.Failure {
        case .noRoom: return FilmProblem(text: "App cần thêm chỗ trống để làm video ngắn trước khi bỏ video cũ. Hãy xoá bớt rồi thử lại.")
        case .timesDoNotFit: return FilmProblem(text: "Giờ của từng hình trong video này chưa chắc đúng. Cắt thì số liệu dễ sai, nên app giữ nguyên cả video.", canRetry: false)
        case .unreadable, .stuck, nil: return FilmProblem(text: "Chưa cắt được. Video cũ vẫn còn nguyên; hãy thử lại.")
        }
    }
}
