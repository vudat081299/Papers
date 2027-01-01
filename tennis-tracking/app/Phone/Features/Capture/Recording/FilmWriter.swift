import AVFoundation
import TennisCore

/// One video file being made, fed by `CaptureEngine` on its queue. `MovieRecorder` keeps everything, `PlayRecorder` thins out the rests.
protocol FilmWriter: AnyObject, Sendable {
    var part: Int { get }
    /// Pictures lost because the phone could not keep up; never the ones left out on purpose.
    var dropped: Int { get }
    /// Pictures in the file.
    var frameCount: Int { get }
    /// Pictures accepted: written, waiting or left out. While this grows the camera works.
    var taken: Int { get }
    /// Length of what is kept whole; `nil` when everything is.
    var keptSeconds: Double? { get }
    /// `nil` when nothing ever waits.
    var backlog: FilmBacklog? { get }

    /// The samples already carry host-clock times.
    func append(video sample: CMSampleBuffer) throws
    func append(audio sample: CMSampleBuffer) throws
    func countDropped()
    /// The camera stops for a while and the file stays open: whatever is at hand goes into it.
    func pause() throws
    /// A block of a trial runs since this time and is kept whole; `nil`: it is over.
    func setBlock(since start: Double?)
    /// What was seen, heard or felt, on the clock of the samples.
    func take(_ news: SenseNews)
    /// Answers with an error when the end of the file is missing; what was written before stays playable.
    func finish(_ completion: @escaping @Sendable (Error?) -> Void)
}
