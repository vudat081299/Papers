/* english/course.js — danh sách chương của khoá English From the Ground Up (một nguồn duy nhất).
   Kit đọc để dựng lộ trình, menu Chapters, Previous / Next. Khuôn: common/ui/README.md, mục Course data. */
window.COURSE = {
  root: new URL('.', document.currentScript.src).href,
  home: 'index.html',
  title: 'English From the Ground Up',
  parts: [
    { id: 'base', title: 'Build the base', desc: 'Biết mức của mình, đủ từ để đọc, nắm khung câu và động từ.' },
    { id: 'papers', title: 'Read and write papers', desc: 'Đọc bài báo ba lượt, viết đoạn văn trôi, ghép thành luận văn có nguồn.' },
    { id: 'voice', title: 'Email and speech', desc: 'Viết cho giảng viên, trình bày, nghe và trả lời câu hỏi.' }
  ],
  chapters: [
    { num: '01', slug: 'getting-started', thumb: 'chart-line', part: 'base', href: 'chapters/01-getting-started.html', title: 'Getting started', vi: 'Học thế nào cho vào', blurb: 'Bạn ở mức nào, lỗi đến từ đâu, ôn thế nào để nhớ.', ready: true },
    { num: '02', slug: 'academic-vocabulary', thumb: 'lang-vocab', part: 'base', href: 'chapters/02-academic-vocabulary.html', title: 'Academic vocabulary', vi: 'Từ nào học trước', blurb: 'Học từ theo tần suất, theo họ từ và theo cụm.', ready: true },
    { num: '03', slug: 'sentence-structure', thumb: 'lang-tree', part: 'base', href: 'chapters/03-sentence-structure.html', title: 'Sentence structure', vi: 'Câu dài cũng chỉ có một khung', blurb: 'Tìm khung câu, danh từ, mạo từ, cách ghép câu.', ready: true },
    { num: '04', slug: 'verbs-and-claims', thumb: 'lang-paradigm', part: 'base', href: 'chapters/04-verbs-and-claims.html', title: 'Verbs and claims', vi: 'Thì, bị động, mức chắc chắn', blurb: 'Phần nào của bài báo dùng thì nào, nói chắc tới đâu.', ready: true },
    { num: '05', slug: 'reading-papers', thumb: 'lang-annotated', part: 'papers', href: 'chapters/05-reading-papers.html', title: 'Reading papers', vi: 'Đọc bài báo ba lượt', blurb: 'Đọc phần nào trước, gỡ câu dài, ghi lại luận điểm.', ready: true },
    { num: '06', slug: 'clear-paragraphs', thumb: 'lang-parallel', part: 'papers', href: 'chapters/06-clear-paragraphs.html', title: 'Clear paragraphs', vi: 'Viết đoạn văn trôi', blurb: 'Cũ trước mới sau, gọn câu, nói đúng mức bằng chứng.', ready: true },
    { num: '07', slug: 'thesis-and-sources', thumb: 'lang-gloss', part: 'papers', href: 'chapters/07-thesis-and-sources.html', title: 'Thesis and sources', vi: 'Viết luận văn, dùng nguồn', blurb: 'Mở bài, thuật nguồn, diễn đạt lại, viết abstract.', ready: true },
    { num: '08', slug: 'email-talks-listening', thumb: 'lang-tones', part: 'voice', href: 'chapters/08-email-talks-listening.html', title: 'Email, talks and listening', vi: 'Email, trình bày, nghe nói', blurb: 'Email cho giảng viên, nói mười phút, nghe bài giảng.', ready: true }
  ],
  links: [{ title: 'Study plan', href: 'plan.html' }, { title: 'Sentence bank', href: 'sentences.html' }, { title: 'Reference', href: 'reference.html' }, { title: 'Glossary', href: 'glossary.html' }]
};
