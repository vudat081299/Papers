/// Where a video that plays only some parts goes when somebody slides through all of it. Movie seconds.
enum ClipRoute {
    /// `ranges`: the parts it plays, in order. `film`: everything that is stored. Between two parts it stands where the finger is, as long as
    /// there is film from there to the next part; otherwise at the start of that part. `index` is the part it is in, or comes to next.
    static func stop(at time: Double, among ranges: [ClosedRange<Double>], film: [ClosedRange<Double>]) -> (index: Int, time: Double)? {
        guard let first = ranges.first, let last = ranges.last else { return nil }
        let time = min(last.upperBound, max(first.lowerBound, time))
        guard let index = ranges.firstIndex(where: { time <= $0.upperBound }) else { return nil }
        let start = ranges[index].lowerBound
        let isStored = time >= start || film.contains { $0.contains(time) && $0.contains(start) }
        return (index, isStored ? time : start)
    }
}
