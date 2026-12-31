import Foundation
import TennisCore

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

    /// A few words for a glance; `message` says what to do.
    var title: String {
        switch self {
        case .noMotionSensor, .healthUnavailable: return "Watch không ghi được"
        case .motionRefused, .healthNotAsked, .healthDenied: return "Thiếu quyền"
        case .noSamples: return "Không đo được"
        case .workoutFailed, .alreadyRecorded: return "Chưa ghi được"
        case .workoutInterrupted, .storageFull, .writeFailed: return "Đã dừng sớm"
        case .storageLow: return "Sắp hết bộ nhớ"
        case .batteryLow: return "Pin dưới 10%"
        case .saveFailed: return "Chưa lưu xong"
        }
    }

    var message: String {
        switch self {
        case .noMotionSensor: return "Đồng hồ này không có cảm biến chuyển động."
        case .motionRefused: return "App chưa được đọc chuyển động. Mở Cài đặt trên iPhone, mục Quyền riêng tư, Chuyển động & Thể dục."
        case .noSamples: return "Cảm biến không trả về mẫu nào. Khởi động lại đồng hồ rồi thử lại."
        case .healthUnavailable: return "Đồng hồ này không hỗ trợ phiên tập nên không ghi được khi tắt màn hình."
        case .healthNotAsked: return "Hãy mở app trên Watch và cho phép ghi buổi tập trước."
        case .healthDenied: return "Cần quyền ghi buổi tập để ghi khi tắt màn hình. Mở app Sức khoẻ trên iPhone, bấm ảnh hồ sơ, mục Ứng dụng, chọn Tennis Tracking rồi bật ghi Bài tập."
        case .workoutFailed: return "Không mở được phiên tập. Kết thúc buổi tập đang chạy ở app khác rồi thử lại."
        case .workoutInterrupted: return "Hệ thống đã dừng phiên tập, có thể do app khác mở buổi tập mới. Phần đã ghi vẫn còn."
        case .storageLow: return "Bộ nhớ còn quá ít để bắt đầu. Xoá bớt buổi đã gửi hoặc app khác."
        case .storageFull: return "Đã dừng vì gần hết bộ nhớ. Phần đã ghi vẫn còn."
        case .writeFailed: return "Đã dừng vì không ghi được file. Phần đã ghi vẫn còn."
        case .batteryLow: return "Pin dưới 10%. Sạc thêm rồi hãy bắt đầu."
        case .alreadyRecorded: return "Không ghi tiếp được buổi này. Hãy bấm Start để ghi buổi mới."
        case .saveFailed: return "Chưa đóng được buổi vừa ghi. App sẽ thử lại khi mở lần sau."
        }
    }

    static func writing(_ error: Error) -> RecorderProblem { isDiskFull(error) ? .storageFull : .writeFailed }
}
