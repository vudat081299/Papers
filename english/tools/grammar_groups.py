"""Nhóm ngữ pháp của một khuôn câu: group('if + hiện tại, will + V') → 'conditionals'.

GROUPS: (id, tên hiện trên trang, biểu thức nhận ra khuôn), xét từ trên xuống, khớp đầu tiên thắng.
Khuôn không khớp nhóm nào thì vào 'frames': khung câu, cụm cố định.
"""
import re

GROUPS = [
    ('fixed', 'Fixed phrases', r'cố định|^lời chào'),
    ('reported', 'Reported speech, indirect questions', r'câu kể|tường thuật|gián tiếp|^(said|told|asked|warned|be told|(explained|admitted|complained) that|never thought)\b|^(do you know|could you tell me) \+ wh|^may i ask when|^whether (?!to)|^(see|don\'t know) if|^this (is (how|where)|explains why)|^i understand why'),
    ('conditionals', 'Conditionals and wishes', r'\b(if|unless|provided|as long as|wish|otherwise|were to|suppose|in case|but for)\b|^(had|were|should) \+ s\b.*,|^would rather \+ s\b|^it\'s time \+ s\b'),
    ('inversion', 'Emphasis and inversion', r'đảo ngữ|^(not only|never|rarely|seldom|no sooner|hardly|little|under no|at no|not until|nowhere)\b.*\+|^only when.*\+ s \+|^it (is|was|\'s).*(that|who)\b(?! *mệnh)|^what [^?]*(is|was)\b[^?]*$'),
    ('modal-perfect', 'Modals about the past', r"\b(may|might|must|could|can\'t|couldn\'t|should|shouldn\'t|needn\'t|would)( not)? have\b|^who could have"),
    ('future-perfect', 'Future perfect and continuous', r'\bwill (not )?have|\bwill \+ s \+ have|\b(will|\'ll|won\'t)( \+ s \+| you)? be \+ v-ing'),
    ('past-perfect', 'Past perfect', r'\bhad(n\'t)? (been|never|already|just|not|you)\b|\bhad(n\'t)? \+ (v3|been|s \+)'),
    ('perfect-continuous', 'Present perfect continuous', r'(have|has|\'ve|\'s|haven\'t|hasn\'t).{0,12}been.{0,5}v-ing'),
    ('passive', 'Passive and causative', r'bị động|\b(be|is|are|was|were|been|being|get|got)\b[^,]{0,14}\+ ?v3|(have|get) \+ vật.*v3|made of'),
    ('present-perfect', 'Present perfect', r'\b(have|has|haven\'t|hasn\'t|\'ve)\b.*v3|have been|has been|have had|hiện tại hoàn thành'),
    ('used-to', 'Used to and habits', r'used to|no longer|not .*anymore'),
    ('comparison', 'Comparison and preference', r'so sánh|\bas\b(?! soon).+\bas\b|\bthan\b|the same as|different from|similar to|compared|\bless\b|\brather\b|prefer\b'),
    ('past-continuous', 'Past continuous', r'\b(was|were|wasn\'t|weren\'t)\b.{0,12}v-ing|what were you doing|quá khứ tiếp diễn'),
    ('there-is', 'There is, there are', r'\b(there|is there|are there|were there|here (is|are))\b(?! \+ s)|there any'),
    ('past-simple', 'Past simple', r'quá khứ đơn|\bdid(n\'t)?\b|\bv2\b|^(was|were)\b(?!.*going to)|\b(was|were) \+|^i had \+'),
    ('going-to', 'Will and be going to', r'going to|\bwill\b|\'ll\b|won\'t|tương lai'),
    ('modals', 'Modals', r'\b(can|could|may|might|must|should|shall|ought|would|have to|has to|need to|had better|cannot|can\'t|couldn\'t|shouldn\'t|mustn\'t|needn\'t|be able to|be supposed to)\b'),
    ('relative', 'Relative clauses', r'mệnh đề quan hệ|rút gọn|^(?![^+]*(suggest|sure|mean)).*\b(who|which|whose|whom)\b[^?]*$|\bn \+ (that|s) \+|^n \+ (associated|based)|^(cases where|the day|the way)\b'),
    ('present-continuous', 'Present continuous', r'\b(be|am|is|are|i\'m|isn\'t|aren\'t|who\'s)\b(?! worth| sorry| comfortable| responsible).{0,14}v-ing|hiện tại tiếp diễn'),
    ('imperative', 'Imperatives and let\'s', r'mệnh lệnh|^(please|let\'s|let me|remember to|don\'t forget|make sure|feel free|ask \+ o)\b'),
    ('ing-to', 'Verb patterns: V-ing, to V', r'v-ing|\bto \+? ?v\b|having \+|^(help|let|have) \+ (v|o|người)\b|^suggest (that|\(that\)) \+ s \+ v'),
    ('linking', 'Linking ideas', r'^(?!when (is|does)).*\b(although|though|despite|in spite|because|due to|since|while|whereas|however|therefore|moreover|overall|on the one hand|whatever|whichever|so that|when|before|after|until|once|as soon as|only when|not only|either|neither|both|instead|in order|given|regardless|within|without|the reason|that is why|as a result)\b|^so (\(that\)|\+ mệnh đề)|^as \+|^adj \+ as\b|nối'),
    ('questions', 'Questions', r'\?$'),
    ('present-simple', 'Present simple and be', r'hiện tại đơn|trạng từ tần suất|\bdo(es)?n\'t\b|^(s|be|each|not every|not everyone|not all|need|bộ phận|it hurts|i have) \+|^(be|this is|it\'s|i\'m|my .* is|a few times|depend on|aren\'t)\b'),
    ('frames', 'Sentence frames', r''),
]
# Thứ tự học, dùng cho danh sách chọn trên trang: dễ trước, khó sau.
ORDER = ('present-simple there-is questions fixed imperative present-continuous past-simple going-to modals comparison '
         'present-perfect past-continuous used-to ing-to linking conditionals passive relative perfect-continuous '
         'past-perfect reported modal-perfect future-perfect inversion frames').split()
assert sorted(ORDER) == sorted(i for i, _, _ in GROUPS)
_RX = [(i, re.compile(rx, re.I)) for i, _, rx in GROUPS]


def group(pattern):
    p = pattern.replace('’', "'")
    return next(i for i, rx in _RX if rx.search(p))
