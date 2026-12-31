#!/bin/bash
# Chuẩn bị một máy Mac để cài app lên máy thật; mỗi bản clone chạy một lần.
# Tạo project Xcode, và đặt hook để git pull tự tạo lại project khi app có thay đổi.
set -eu
cd "$(git rev-parse --show-toplevel)"
command -v xcodegen >/dev/null || { echo "Chưa có xcodegen. Chạy: brew install xcodegen"; exit 1; }

hook=$(git rev-parse --git-path hooks)/post-merge
mark="# tennis-tracking/tools/setup-mac.sh"
if [ -e "$hook" ] && ! grep -qF "$mark" "$hook"; then echo "Đã có hook khác ở $hook; hãy tự gộp."; exit 1; fi
mkdir -p "$(dirname "$hook")"
cat > "$hook" <<HOOK
#!/bin/bash
$mark
# Sau git pull: tạo lại project Xcode nếu app có thay đổi.
export PATH="/opt/homebrew/bin:/usr/local/bin:\$PATH"
cd "\$(git rev-parse --show-toplevel)/tennis-tracking/app" 2>/dev/null || exit 0
git diff --quiet ORIG_HEAD HEAD -- . && exit 0
xcodegen --quiet && echo "Đã tạo lại TennisTracking.xcodeproj." || echo "Chưa tạo lại được project Xcode: chạy xcodegen trong tennis-tracking/app."
HOOK
chmod +x "$hook"

cd tennis-tracking/app && xcodegen --quiet
echo "Xong. Mở app: open tennis-tracking/app/TennisTracking.xcodeproj"
