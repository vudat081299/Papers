/* rubik-playground-glossary.js — lời của tooltip (thống kê, cảnh báo) và dòng giải thích dưới mỗi mục cài đặt của pages/rubik-playground.html. Khuôn một mục: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  /* Thống kê */
  'current-step': { en: 'Current step', vi: 'Bước hiện tại', short: 'Số phép xoay thuật toán đã đi. Xoay 180° cũng là một bước. Các bước xáo không tính.' },
  'current-score': { en: 'Current score', vi: 'Điểm hiện tại', short: 'Tổng điểm sáu mặt của khối lúc này, trên điểm tối đa.' },
  'initial-score': { en: 'Initial score', vi: 'Điểm ban đầu', short: 'Điểm ngay sau khi xáo.' },
  'best-score': { en: 'Best score', vi: 'Điểm cao nhất', short: 'Điểm cao nhất từng đạt trong lần chạy này.' },
  'score-delta': { en: 'Score delta', vi: 'Thay đổi điểm', short: 'Điểm hiện tại trừ điểm của bước ngay trước.' },
  'full-faces': { en: 'Full faces', vi: 'Số mặt full', short: 'Mặt full là mặt có 8 ô ngoài cùng một số. Ô giữa không tính.' },
  'unique-states': { en: 'Unique states', vi: 'Trạng thái khác nhau', short: 'Số trạng thái khác nhau đã gặp, kể cả trạng thái ban đầu.' },
  'repeated-states': { en: 'Repeated states', vi: 'Số lần gặp lại', short: 'Số bước đưa khối về một trạng thái đã gặp trước đó.' },
  'improving-moves': { en: 'Improving moves', vi: 'Bước tăng điểm', short: 'Số bước làm điểm tăng.' },
  'neutral-moves': { en: 'Neutral moves', vi: 'Bước giữ điểm', short: 'Số bước không làm điểm đổi.' },
  'worsening-moves': { en: 'Worsening moves', vi: 'Bước giảm điểm', short: 'Số bước làm điểm giảm. Có thể là cố ý: chịu giảm ở nước này để cao hơn sau ba nước.' },
  /* Cảnh báo */
  'repeated-state': { en: 'Repeated state', vi: 'Gặp lại trạng thái cũ', short: 'Cả 54 ô giống hệt một bước trước. Chưa chắc sẽ lặp mãi.' },
  'strict-local-maximum': { en: 'Strict local maximum', vi: 'Đỉnh cục bộ', short: 'Cả 18 khối cách đây một nước đều thấp điểm hơn. Nước tới chắc chắn giảm điểm.' },
  'plateau': { en: 'Plateau', vi: 'Vùng bằng', short: 'Không khối nào cách đây một nước cao điểm hơn, nhưng có khối bằng điểm.' },
  'no-gain-ahead': { en: 'No gain ahead', vi: 'Không thấy đường tăng', short: 'Nhìn hết số nước cho phép mà không đường nào kết thúc cao hơn điểm hiện tại.' },
  'confirmed-cycle': { en: 'Confirmed cycle', vi: 'Chu kỳ chắc chắn', short: 'Mọi thứ quyết định bước sau đều đã lặp lại, nên đoạn này sẽ lặp mãi.' },
  /* Cài đặt */
  'shuffle-steps': { en: 'Shuffle steps', short: 'Số phép xoay ngẫu nhiên, không xoay hai lần liền một mặt.' },
  'seed': { en: 'Seed', short: 'Cùng seed, cùng cài đặt thì ra đúng khối và đúng đường đi cũ.' },
  'keep-seed': { en: 'Keep this seed', short: 'Tắt: mỗi lần Shuffle lấy một seed mới.' },
  'new-ties': { en: 'New tie draws on restart', short: 'Bật: Restart giữ khối cũ nhưng phá hoà theo một dãy khác. Tắt: đi lại đúng đường cũ.' },
  'tie-breaking': { en: 'Tie breaking', short: 'Random: chọn ngẫu nhiên trong các phương án cao điểm nhất. First: lấy phương án đầu theo thứ tự U R F D L B.' },
  'stop-condition': { en: 'Stop condition', short: 'Mặt full: 8 ô ngoài cùng một số, ô giữa không tính. Cả 6 mặt full thì luôn dừng.' },
  'lookahead-depth': { en: 'Look ahead', short: 'Chấm hiệu điểm giữa khối hiện tại A0 và khối ở cuối đường.' },
  'moves-per-look': { en: 'Moves per look', short: 'Chọn được đường tốt nhất rồi thì đi một nước hay đi hết đường ấy.' },
  'include-diagonal': { en: 'Include diagonal', short: 'Tính thêm 4 cặp chéo giữa các ô cạnh. Vẫn không đụng tới ô giữa.' },
  'allow-same-face': { en: 'Allow same face twice', short: 'Tắt: không xoay hai nước liền trên một mặt. Xoay ngược nước vừa đi thì luôn bị cấm.' },
  'allow-repeat': { en: 'Allow repeated state', short: 'Tắt: không được về trạng thái đã gặp.' },
  'allow-decrease': { en: 'Allow score decrease', short: 'Tắt: không được giảm điểm, hết đường thì dừng.' }
});
