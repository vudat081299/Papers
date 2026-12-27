import Foundation

/// Everything that can stop a recording, with the sentence shown to the player.
enum RecorderProblem: Error, Equatable, Sendable {
    case noMotionSensor
    case motionRefused
    case noSamples
    case healthUnavailable
    case healthNotAsked
    case healthDenied
    case workoutFailed
    case workoutInterrupted
    case storageLow
    case storageFull
    case writeFailed
    case batteryLow
    case alreadyRecorded
    case saveFailed

    var message: String {
        switch self {
        case .noMotionSensor: return "Đồng hồ này không có cảm biến chuyển động."
        case .motionRefused: return "App chưa được đọc chuyển động. Mở Cài đặt trên iPhone, mục Quyền riêng tư, Chuyển động & Thể dục."
        case .noSamples: return "Cảm biến không trả về mẫu nào. Khởi động lại đồng hồ rồi thử lại."
        case .healthUnavailable: return "Đồng hồ này không hỗ trợ phiên tập nên không ghi được khi tắt màn hình."
        case .healthNotAsked: return "Hãy mở app trên Watch và cho phép ghi buổi tập trước."
        case .healthDenied: return "Cần quyền ghi buổi tập để ghi khi tắt màn hình. Mở app Sức khoẻ trên iPhone, chọn hồ sơ, Ứng dụng."
        case .workoutFailed: return "Không mở được phiên tập. Kết thúc buổi tập đang chạy ở app khác rồi thử lại."
        case .workoutInterrupted: return "Hệ thống đã dừng phiên tập, có thể do app khác mở buổi tập mới. Phần đã ghi vẫn còn."
        case .storageLow: return "Bộ nhớ còn quá ít để bắt đầu. Xoá bớt phiên đã gửi hoặc app khác."
        case .storageFull: return "Đã dừng vì gần hết bộ nhớ. Phần đã ghi vẫn còn."
        case .writeFailed: return "Đã dừng vì không ghi được file. Phần đã ghi vẫn còn."
        case .batteryLow: return "Pin dưới 10%. Sạc thêm rồi hãy bắt đầu."
        case .alreadyRecorded: return "Phiên này đã được ghi rồi. Tạo phiên mới trên iPhone."
        case .saveFailed: return "Chưa đóng được phiên vừa ghi. App sẽ thử lại khi mở lần sau."
        }
    }

    /// Problems of the disk reach us as Cocoa or POSIX errors.
    static func writing(_ error: Error) -> RecorderProblem {
        let error = error as NSError
        let isFull = (error.domain == NSCocoaErrorDomain && error.code == CocoaError.fileWriteOutOfSpace.rawValue)
            || (error.domain == NSPOSIXErrorDomain && error.code == Int(ENOSPC))
        if isFull { return .storageFull }
        if let underlying = error.userInfo[NSUnderlyingErrorKey] as? NSError { return writing(underlying) }
        return .writeFailed
    }
}
