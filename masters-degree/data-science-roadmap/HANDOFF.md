# HANDOFF — data-science-roadmap

Chỉ việc còn dở. Xong việc nào thì xoá nó khỏi đây và kể lại ở [HISTORY.md](HISTORY.md).

## ĐANG LÀM

Không có.

## CHƯA LÀM

### Chuyển nội dung chữ từ HTML ra `data/` (DS-004)

Còn trong `data-science-roadmap.html`: 84 bài, 28 ngăn phải, 29 popup (`<template>`), và các khối `TREE`, `PAYOFF`,
`WEEKS`, `DAYS`, `ACCEPT`, `COMPS`, `PORTFOLIO`… trong script.

## NỢ

Không có.

## CHỜ CHỦ TRANG

### Ngăn của roadmap mặc định 1/3 cửa sổ (DS-026) hay 47% như code

Ở 1440px, 1/3 chỉ vừa ~52 ký tự mono nên snippet cuộn ngang; 47% vừa ~78, khớp trần 76 ký tự của `example.code`.
Giữ 47% thì ghi quyết định thay DS-026; về 1/3 thì hạ trần hoặc chấp nhận cuộn (`--rm-drawer-w`, `build-roadmap.mjs`).

### Quiz của bài dài có chia thành nhiều cụm không

`pr-code` và `pr-eval` có hơn hai chục câu, tên "Kiểm tra nhanh" không còn đúng. Chia theo mục hay theo
mức là quyết định giáo trình; đừng giảm số câu để né (DS-010).

### Mục lục bên trái lộ lớp phía sau khi kéo mạnh quá đầu (Chrome/Mac)

Đã sửa theo ảnh chụp của chủ trang (tách vai sticky và vai cuộn của `#sidenav`); agent chưa tái hiện được.
Còn lỗi thì cần chủ trang tả cụ thể: còn thấy thẻ nổi bo góc không, hay lỗi đổi dạng.
