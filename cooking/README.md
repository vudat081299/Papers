# `cooking/` — Cooking

Bốn trang công thức (Việt, Hàn, Âu mặn, bánh Âu: 205 công thức) và một trang kiến thức nền. Mỗi công thức mở bằng link riêng, đổi được khẩu phần, có hẹn giờ.

Live: <https://vudat081299.github.io/Papers/cooking/vietnamese-home-cooking.html>

## Cấu trúc

| Đường dẫn | Việc |
|---|---|
| `vietnamese-home-cooking.html`, `korean-home-cooking.html`, `european-savoury.html`, `european-baking.html` | khung của bốn trang công thức |
| `food-fundamentals.html` | kiến thức nền: phần thịt, hải sản, nhiệt độ, kỹ thuật, rượu, vị |
| `data/<trang>.json` | chữ của trang |
| `data/<trang>-recipes.json` | công thức, sốt, mâm ráp sẵn, tên các bộ lọc |
| `js/recipes.js` | tìm, lọc, danh sách, địa chỉ `#<id>` |
| `js/recipes-view.js`, `js/recipes-timer.js` | popup một công thức; thanh hẹn giờ |
| `js/food-fundamentals-cuts.js` | bản đồ phần thịt lợn, bò |
| `css/` | thẻ, popup công thức; thẻ của bản đồ thịt |
| `tools/verify-recipes.py` | kiểm công thức; `tools/check.sh` gọi nó |

Luật riêng: [CLAUDE.md](CLAUDE.md). Việc dở: [HANDOFF.md](HANDOFF.md). Luật chung: [`../CLAUDE.md`](../CLAUDE.md).

## Chạy

```bash
python3 -m http.server 8000                       # ở gốc repo, mở http://localhost:8000/cooking/food-fundamentals.html
python3 cooking/tools/verify-recipes.py           # sau khi sửa data/
node tools/check.cjs cooking/korean-home-cooking.html
```
