# `english/` — luật riêng của khoá

Dựng, sửa trang: skill `build-page` (`../.claude/skills/build-page/SKILL.md`). Git, tài liệu: `../CLAUDE.md`.

## Người học

- Người Việt học cao học, tự học. Mục tiêu số một: đọc bài báo và viết học thuật.
- Phần thấy ngay (không phải bấm mở): người mức A2–B1 đọc được. Phần cho B2 trở lên nằm trong khối gập.

## Khuôn một mục

- Chương chia mục theo ý của bài, không theo bộ mục trong `chapter-outline.md` của skill; cuối chương vẫn là `quiz`, `connections`.
- Một câu ý chính, một hình hoặc bảng nhỏ, ví dụ đúng / sai, một việc luyện ngay (`callout` "Try it"), rồi khối gập.
- Phần thấy ngay: mỗi mục tối đa khoảng 250 từ, mỗi bảng tối đa 7 hàng.
- Câu sai có dấu ✗, câu đúng có ✓; không chỉ dùng màu.
- Chính tả kiểu Mỹ. Phiên âm giọng Mỹ, có ː và ˈ.

## Bài báo mẫu

- Ví dụ học thuật lấy từ một nghiên cứu tự đặt ra về xe buýt trễ, bảng số ở `index.html#running-paper`. Đổi số thì đổi ở mọi trang dùng nó.
- Lần đầu mỗi chương nhắc tới nghiên cứu này: ghi rõ số là số minh hoạ và nghiên cứu không có thật.
- Câu ví dụ tự viết, không chép từ sách có bản quyền.

## Sentence bank

- Đừng sửa chữ trong `content/sentences.md` khi không cần: app nhận ra câu bằng chính chữ của nó, sửa một chữ là người học mất tiến độ của câu ấy.
- Từ và ngữ pháp của câu ở `content/sentence-notes.txt`. Sửa xong chạy `tools/build-sentences.py`, không sửa tay `data/sentences.json`.
- Không đổi khoá `localStorage`: `translation-drill`, `translation-drill:deck`, `english-sentences-learned`, `english-sprint-log`.

## Địa chỉ cũ

Hai trang cũ nằm ở repo `vudat081299.github.io`, chỉ còn chuyển hướng về đây:

- `pages/english-from-the-ground-up.html`: bảng `MAP` trong file nối `id` cũ với mục mới. Đổi hoặc bỏ `id` của một mục ở đây thì sửa bảng ấy.
- `translation-drill/`: về `sentences.html?mode=test`. Đừng đổi tên file và tham số này.
