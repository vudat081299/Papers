import Foundation
import TennisCore

/// Makes one film of all the parts of a session. The parts stay until the whole new film was read back and has taken its place, see `ShortFilm`.
struct FilmJoiner: Sendable {
    /// The folder of the session.
    let folder: URL

    func join(progress: @Sendable (Double) -> Void) async throws -> JoinPlan {
        let parts = await look()
        try Task.checkCancellation()
        let plan = JoinPlan(parts, freeBytes: Device.freeBytes)
        guard case .join(let order, let deletes) = plan else { return plan }
        let place = ShortFilm(session: folder)
        do {
            try place.begin()
            try await FilmCopy(folder: folder, parts: order).make(in: place, progress: progress)
            try place.markReady(deleting: deletes)
            return plan
        } catch {
            place.remove()
            // Going to the background first shows as an error of the reader or the writer; the wait lets the stop arrive.
            try await Task.sleep(for: .milliseconds(500))
            Log.fail(.analysis, "join \(order.count) parts", error)
            let bytes = parts.reduce(JoinPlan.reserveBytes) { $0 + $1.bytes }
            return .keep(isDiskFull(error) ? JoinRefusal(reason: .noRoom, bytes: bytes) : JoinRefusal(reason: .unreadable))
        }
    }

    private func look() async -> [JoinPlan.Part] {
        var parts: [JoinPlan.Part] = []
        for number in VideoParts.films(in: folder) {
            let times = VideoParts.times(number, in: folder)
            parts.append(JoinPlan.Part(number: number, firstT: times.first, lastT: times.last, count: times.count, bytes: VideoParts.bytes(number, in: folder),
                                       format: await FilmFormat.of(VideoParts.video(number, in: folder))))
        }
        return parts
    }
}
