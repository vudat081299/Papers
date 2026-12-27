/* rubik-playground-glossary.js — lời của tooltip (thống kê, cảnh báo) và dòng giải thích dưới mỗi mục cài đặt của pages/rubik-playground.html. Khuôn một mục: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  /* Thống kê */
  'current-step': { en: 'Current step', vi: 'Bước hiện tại', short: 'Số phép xoay thuật toán đã đi. Xoay 180° cũng là một bước. Các bước xáo không tính.' },
  'current-score': { en: 'Current score', vi: 'Điểm hiện tại', short: 'Tổng điểm sáu mặt của khối lúc này, trên điểm tối đa.' },
  'initial-score': { en: 'Initial score', vi: 'Điểm ban đầu', short: 'Điểm ngay sau khi xáo.' },
  'best-score': { en: 'Best score', vi: 'Điểm cao nhất', short: 'Điểm cao nhất từng đạt trong lần chạy này.' },
  'score-delta': { en: 'Score delta', vi: 'Thay đổi điểm', short: 'Điểm hiện tại trừ điểm của bước ngay trước.' },
  'solved-faces': { en: 'Solved faces', vi: 'Số mặt xong', short: 'Số mặt có đủ 9 ô cùng giá trị, tính cả ô tâm.' },
  'unique-states': { en: 'Unique states', vi: 'Trạng thái khác nhau', short: 'Số trạng thái khác nhau đã gặp, kể cả trạng thái ban đầu.' },
  'repeated-states': { en: 'Repeated states', vi: 'Số lần gặp lại', short: 'Số bước đưa khối về một trạng thái đã gặp trước đó.' },
  'improving-moves': { en: 'Improving moves', vi: 'Bước tăng điểm', short: 'Số bước làm điểm tăng.' },
  'neutral-moves': { en: 'Neutral moves', vi: 'Bước giữ điểm', short: 'Số bước không làm điểm đổi.' },
  'worsening-moves': { en: 'Worsening moves', vi: 'Bước giảm điểm', short: 'Số bước làm điểm giảm. Thuật toán vẫn đi khi cả 18 phương án đều giảm.' },
  /* Cảnh báo */
  'repeated-state': { en: 'Repeated state', vi: 'Gặp lại trạng thái cũ', short: 'Cả 54 ô giống hệt một bước trước. Chưa chắc sẽ lặp mãi.' },
  'strict-local-maximum': { en: 'Strict local maximum', vi: 'Đỉnh cục bộ', short: 'Cả 18 phương án đều cho điểm thấp hơn hiện tại. Bước tới chắc chắn giảm điểm.' },
  'plateau': { en: 'Plateau', vi: 'Vùng bằng', short: 'Không phương án nào tăng điểm, nhưng có phương án giữ nguyên.' },
  'confirmed-cycle': { en: 'Confirmed cycle', vi: 'Chu kỳ chắc chắn', short: 'Mọi thứ quyết định bước sau đều đã lặp lại, nên đoạn này sẽ lặp mãi.' },
  /* Cài đặt */
  'shuffle-steps': { en: 'Shuffle steps', short: 'Số phép xoay ngẫu nhiên, không xoay hai lần liền một mặt.' },
  'seed': { en: 'Seed', short: 'Cùng seed, cùng cài đặt thì ra đúng khối và đúng đường đi cũ.' },
  'keep-seed': { en: 'Keep this seed', short: 'Tắt: mỗi lần Shuffle lấy một seed mới.' },
  'new-ties': { en: 'New tie draws on restart', short: 'Bật: Restart giữ khối cũ nhưng phá hoà theo một dãy khác. Tắt: đi lại đúng đường cũ.' },
  'tie-breaking': { en: 'Tie breaking', short: 'Random: chọn ngẫu nhiên trong các phương án cao điểm nhất. First: lấy phương án đầu theo thứ tự U R F D L B.' },
  'stop-condition': { en: 'Stop condition', short: 'Khối giải xong thì luôn dừng, dù chọn điều kiện nào.' },
  'lookahead-depth': { en: 'Lookahead depth', short: 'Phiên bản này chỉ nhìn trước một bước.' },
  'include-center': { en: 'Include center', short: 'Tính thêm cặp ô tâm với bốn ô cạnh. Khi bật, ô tâm có ảnh hưởng tới việc chọn nước.' },
  'include-diagonal': { en: 'Include diagonal', short: 'Tính thêm các cặp chéo trong một mặt.' },
  'allow-reverse': { en: 'Allow reverse move', short: 'Tắt: không được xoay ngược lại nước vừa đi.' },
  'allow-repeat': { en: 'Allow repeated state', short: 'Tắt: không được về trạng thái đã gặp.' },
  'allow-decrease': { en: 'Allow score decrease', short: 'Tắt: không được giảm điểm, hết đường thì dừng.' }
});
