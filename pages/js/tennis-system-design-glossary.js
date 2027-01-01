/* pages/js/tennis-system-design-glossary.js — thuật ngữ riêng của page Tennis System Design. Khuôn: common/ui/README.md, mục Glossary. */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
  'watch': { en: 'Watch', vi: 'App trên Apple Watch', short: 'Ghi chuyển động của cổ tay và nhịp tim, rồi chuyển hết sang iPhone. Không đăng nhập, không gọi BE.' },
  'iphone': { en: 'iPhone', vi: 'App trên iPhone', short: 'Quay video, nhận số đo của Watch, tìm từng cú, và là máy duy nhất gửi số liệu buổi lên BE.' },
  'be': { en: 'BE', vi: 'Phần chạy trên server', short: 'Viết tắt của back end. Ở đây là một dự án Supabase, giữ tài khoản và số liệu đã phân tích.', more: 'Supabase là dịch vụ cho thuê sẵn cơ sở dữ liệu PostgreSQL kèm phần đăng nhập.' },
  'dashboard': { en: 'Dashboard', vi: 'Trang web xem số liệu', short: 'Trang Tennis Dashboard. Mọi phép tính chạy trong trình duyệt của người xem.' },
  'use-case': { en: 'Use Case', vi: 'Một việc nhờ hệ thống làm', short: 'Một việc trọn vẹn mà người dùng hoặc một hệ thống khác nhờ hệ thống này làm, ví dụ “ghi một buổi tập”.' },
  'keychain': { en: 'Keychain', vi: 'Kho khoá của iOS', short: 'Chỗ iOS cất thứ bí mật, được mã hoá và tách khỏi dữ liệu thường của app.' },
  'crc32': { en: 'CRC32', vi: 'Mã kiểm file', short: 'Một con số tính từ nội dung file. Bên nhận tính lại; khác nhau nghĩa là file bị hỏng trên đường.' },
  'ack': { en: 'Ack', vi: 'Báo đã nhận đủ', short: 'Tin iPhone gửi cho Watch khi mọi file của một buổi đã tới và đúng. Có tin này thì Watch mới cho xoá buổi.' },
  'hash': { en: 'Hash', vi: 'Dấu của nội dung', short: 'Một chuỗi ngắn tính từ nội dung. Hai bản có cùng chuỗi thì coi như giống nhau, nên khỏi tải hoặc gửi lại.', more: 'Ở đây là 16 chữ số hex đầu của SHA-256.' },
  'upsert': { en: 'Upsert', vi: 'Có thì ghi đè, chưa có thì thêm', short: 'Một lệnh ghi dùng khoá để biết dòng đã có chưa. Gửi hai lần vẫn chỉ có một dòng.' },
  'indexeddb': { en: 'IndexedDB', vi: 'Kho dữ liệu của trình duyệt', short: 'Chỗ trang web cất dữ liệu ngay trên máy người xem, còn lại sau khi đóng trang.' },
  'healthkit': { en: 'HealthKit', vi: 'Kho sức khoẻ của Apple', short: 'Phần của iOS và watchOS quản nhịp tim, buổi tập. Ở đây còn dùng để iPhone mở app trên Watch.' },
  'rls': { en: 'RLS', vi: 'Luật theo từng dòng', short: 'Viết tắt của Row Level Security. Cơ sở dữ liệu tự kiểm mỗi dòng có thuộc người đang hỏi không trước khi trả ra.' },
  'token': { en: 'Token', vi: 'Thẻ đăng nhập', short: 'Một chuỗi bí mật BE cấp sau khi đăng nhập. App gửi kèm mỗi lời gọi để chứng minh mình là ai; nó hết hạn sau một thời gian và phải xin lại.' },
  'manifest': { en: 'Manifest', vi: 'Bản kê file', short: 'File viết sau khi Stop, liệt kê buổi có những file nào, bao nhiêu mẫu, mã CRC32 của từng file. iPhone dựa vào đó để biết đã đủ chưa.' },
  'chunk': { en: 'Chunk', vi: 'File số đo từng phút', short: 'Watch không ghi cả buổi vào một file mà cắt mỗi phút một file, để gửi dần và hỏng thì chỉ mất một phần.' },
  'watchconnectivity': { en: 'WatchConnectivity', vi: 'Đường nối Watch và iPhone', short: 'Phần có sẵn của Apple để hai app trên Watch và iPhone gửi tin nhắn và file cho nhau.' },
  'cascade': { en: 'Cascade', vi: 'Xoá kéo theo', short: 'Luật của cơ sở dữ liệu: xoá dòng cha thì các dòng con trỏ tới nó cũng bị xoá.' },
  'jsonb': { en: 'jsonb', vi: 'Cột chứa cả một khối dữ liệu', short: 'Kiểu cột của PostgreSQL chứa được một cấu trúc JSON. Nhờ vậy cả một buổi nằm gọn trong một dòng.' },
  'homography': { en: 'Homography', vi: 'Phép đổi từ hình sang mặt sân', short: 'Công thức đổi một điểm trên hình thành một chỗ trên mặt sân phẳng, tính từ vài điểm đã biết như góc các vạch.' },
  'localstorage': { en: 'localStorage', vi: 'Ngăn nhỏ của trình duyệt', short: 'Chỗ trang web cất vài dòng chữ trên máy người xem, như phiên đăng nhập. Dữ liệu lớn thì để ở IndexedDB.' }
});
