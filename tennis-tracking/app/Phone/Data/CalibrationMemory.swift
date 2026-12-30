import Foundation
import Observation
import TennisCore

/// The court lines marked last, and how the camera was set up then.
struct RememberedLines: Codable, Equatable, Sendable {
    /// Lines only have a chance to fit when all of this is the same.
    struct Setup: Codable, Equatable, Sendable {
        var deviceID: String
        var phoneModel: String?
        var place: CameraPlace
        var lens: String
        /// How the picture is turned to stand upright.
        var rotation: Int
        var imageWidth: Int
        var imageHeight: Int

        enum CodingKeys: String, CodingKey {
            case deviceID = "device_id", phoneModel = "phone_model", place, lens, rotation, imageWidth = "image_width", imageHeight = "image_height"
        }
    }

    var record: CalibrationRecord
    var setup: Setup
    /// Where the focus was locked, which decides the scale of the picture.
    var lensPosition: Float?
    /// Unix time.
    var savedAt: Double

    func fits(_ now: Setup) -> Bool { setup == now && record.hasLines }

    enum CodingKeys: String, CodingKey { case record, setup, lensPosition = "lens_position", savedAt = "saved_at" }
}

/// Remembers one marking, to be offered the next time. It holds a picture of a court and maybe of people, so it stays on this phone, out of every
/// backup, and the picture goes as soon as the player deletes a session.
@MainActor
@Observable
final class CalibrationMemory {
    private(set) var last: RememberedLines?
    @ObservationIgnored private let file: URL
    @ObservationIgnored private let pictureFile: URL

    init(folder: URL) {
        file = folder.appendingPathComponent("lines.json")
        pictureFile = folder.appendingPathComponent("lines.jpg")
        last = (try? Data(contentsOf: file)).flatMap { try? JSONDecoder().decode(RememberedLines.self, from: $0) }
    }

    /// `nil`: the player deleted it, or it could not be written. The lines can still be looked at.
    var picture: Data? { try? Data(contentsOf: pictureFile) }

    func save(_ lines: RememberedLines, picture: Data?) {
        // First, so that no picture ever stands next to the lines of another one.
        forgetPicture()
        do {
            try JSONEncoder().encode(lines).write(to: file, options: .atomic)
            last = lines
            try picture?.write(to: pictureFile, options: .atomic)
            for url in [file, pictureFile] { SessionRepository.excludeFromBackup(url) }
        } catch {
            // Only a convenience is lost.
            Log.fail(.data, "remember the court lines", error)
        }
    }

    func forgetPicture() { try? FileManager.default.removeItem(at: pictureFile) }
}
