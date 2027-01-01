#!/usr/bin/env python3
"""Màn hình của app iPhone không tự vẽ lại thứ đã có component. Bảng dưới: cách vẽ cũ, component phải dùng.
Thêm component dùng chung thì thêm một dòng vào đây."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCREENS = ROOT / 'app/Phone/Features'

RULES = [
    (r'clipShape\(RoundedRectangle\(cornerRadius: [^\n]*Radius\.(court|picture)', 'roundedPicture()'),
    (r'\.font\(\.footnote(\.weight\(\.medium\))?\)\s*\.foregroundStyle\(Palette\.(faint|onNightFaint)\)', 'smallPrint()'),
    (r'\.font\(\.largeTitle\.bold\(\)\)\.tracking', 'bigTitle()'),
    (r'Text\([^\n]*\)\.font\(\.(headline|subheadline\.weight\(\.semibold\))\)\n\s*(if [^\n]*\{ )?Text\([^\n]*\)\.smallPrint', 'TwoLines'),
    (r'Image\(systemName: "chevron\.right"\)\.font', 'RowArrow'),
    (r'Image\(systemName: "chevron\.down"\)', 'MenuArrow'),
    (r'frame\(width: Touch\.\w+, height: Touch\.\w+\)\s*\.background\([^\n]*(nightGlass|scrim|onNight)[^\n]*in: Circle\(\)\)', 'RoundIcon, nightCircle()'),
    (r'Palette\.nightGlass, in: RoundedRectangle\(cornerRadius: Radius\.card', 'nightTile()'),
    (r'Palette\.jadePale : \.clear', 'PickRow'),
    (r'\.fadesOutBelow\(\)', 'mainAction'),
    (r'if [\w.]+ \{ ProgressView\(\) \} else \{ Text\(', 'BusyLabel'),
    (r'\.tint\(Palette\.good\)', 'switchLook()'),
    (r'CardPart[^\n]*\{\s*Text\([^\n]*\)\s*Choice\(', 'OptionRow'),
    (r'NavigationStack \{\s*ScrollView \{', 'SheetPage'),
    (r'AnyLayout\(HStackLayout\(spacing: Space\.xl\)\) : AnyLayout\(VStackLayout', 'WordsAndButtons'),
    (r'smallPrint\(\)\.accessibilityHidden\(true\)\s*\n[^\n]*\.inputField\(\)', 'FieldFrame'),
    (r'foregroundStyle\(outcome\.ink\)\s*\.fixedSize\(\)', 'OutcomeTag'),
]
# Có lý do để vẽ riêng: Text ghép với Text thì không nhận modifier của View.
ALLOWED = re.compile(r' \+ Text\(')

wrong = 0
for path in sorted(SCREENS.rglob('*.swift')):
    text = path.read_text(encoding='utf-8')
    for pattern, component in RULES:
        for found in re.finditer(pattern, text):
            start = text.rfind('\n', 0, found.start()) + 1
            if ALLOWED.search(text[start:text.find('\n', found.end())]):
                continue
            wrong += 1
            print(f'{path.relative_to(ROOT)}:{text.count(chr(10), 0, found.start()) + 1}: dùng {component}')
if wrong:
    sys.exit(f'{wrong} chỗ tự vẽ lại component đã có.')
print(f'giao diện: {len(RULES)} component, không màn nào vẽ lại')
