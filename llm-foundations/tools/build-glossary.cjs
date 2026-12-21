#!/usr/bin/env node
/* tools/build-glossary.cjs — sinh llm-foundations/glossary.js từ content/glossary.md.
   Nguồn: content/glossary.md (cột term, slug, short_vi, note, chapter). Tên tiếng Việt và alias: bảng VI / EXTRA dưới đây.
   link = chapters/NN-slug.html#<id của mục có [[Term]] đầu tiên trong chương ấy> (id của section / h3 trong data/NN-slug.json).
   Chạy: node llm-foundations/tools/build-glossary.cjs   (sửa glossary.md hoặc bảng dưới rồi chạy lại; đừng sửa tay glossary.js). */
const fs = require('fs');
const path = require('path');

const DIR = path.resolve(__dirname, '..');
const md = fs.readFileSync(path.join(DIR, 'content/glossary.md'), 'utf8');

/* Tên tiếng Việt cho cột Vietnamese và tooltip. */
const VI = {
  'activation-function': 'Hàm kích hoạt', 'activations': 'Giá trị kích hoạt', 'active-parameters': 'Tham số hoạt động', 'adam': 'Thuật toán tối ưu Adam', 'agent': 'Tác nhân',
  'alexnet': 'Mạng AlexNet', 'alignment': 'Căn chỉnh theo ý người', 'alignment-tax': 'Cái giá của căn chỉnh', 'attention-head': 'Đầu chú ý',
  'attention-weight': 'Trọng số chú ý', 'autoregressive': 'Tự hồi quy', 'backpropagation': 'Lan truyền ngược', 'bias': 'Độ lệch',
  'bleu': 'Điểm BLEU (chất lượng dịch)', 'bpe': 'Gộp cặp byte', 'causal-mask': 'Mặt nạ nhân quả', 'chain-rule': 'Quy tắc chuỗi',
  'chinchilla': 'Mô hình Chinchilla', 'cnn': 'Mạng tích chập', 'compute': 'Lượng tính toán', 'compute-optimal': 'Tối ưu theo compute',
  'context-window': 'Cửa sổ ngữ cảnh', 'convolution': 'Tích chập', 'cosine-similarity': 'Độ tương đồng cosin', 'cross-entropy-loss': 'Hàm mất mát cross-entropy',
  'decode': 'Giai đoạn sinh', 'decoder': 'Bộ giải mã', 'decoder-only': 'Chỉ có bộ giải mã', 'deep-learning': 'Học sâu',
  'degradation-problem': 'Vấn đề suy giảm', 'derivative': 'Đạo hàm', 'discriminator': 'Mạng phân biệt', 'dropout': 'Tắt ngẫu nhiên neuron',
  'embedding': 'Vector nhúng', 'embedding-matrix': 'Ma trận nhúng', 'encoder': 'Bộ mã hoá', 'epoch': 'Một lượt dữ liệu', 'expert': 'Chuyên gia',
  'feature-map': 'Bản đồ đặc trưng', 'feed-forward-network': 'Mạng truyền thẳng', 'few-shot': 'Vài ví dụ mẫu', 'fine-tuning': 'Tinh chỉnh',
  'flops': 'Số phép tính dấu phẩy động', 'fp16': 'Số thực 16 bit', 'gan': 'Mạng đối kháng sinh', 'generative-model': 'Mô hình sinh',
  'generator': 'Mạng sinh', 'gpt': 'Họ mô hình GPT', 'gpu': 'Bộ xử lý đồ hoạ', 'gradient': 'Gradient (độ dốc)', 'gradient-descent': 'Giảm dần theo gradient',
  'grouped-query-attention': 'Attention chia nhóm query', 'hallucination': 'Ảo giác (bịa thông tin)', 'hidden-layer': 'Lớp ẩn', 'imagenet': 'Bộ dữ liệu ImageNet',
  'in-context-learning': 'Học trong ngữ cảnh', 'inference': 'Suy luận (chạy mô hình)', 'instruction-tuning': 'Tinh chỉnh theo hướng dẫn', 'int4': 'Số nguyên 4 bit',
  'int8': 'Số nguyên 8 bit', 'isoflop': 'Cùng mức FLOPs', 'kernel': 'Bộ lọc', 'key': 'Khoá (nhãn để so khớp)', 'kl-divergence': 'Độ lệch KL',
  'kv-cache': 'Bộ nhớ đệm Key–Value', 'language-model': 'Mô hình ngôn ngữ', 'latent-vector': 'Vector ẩn', 'layer': 'Lớp', 'layer-normalization': 'Chuẩn hoá theo lớp',
  'learning-rate': 'Tốc độ học', 'linear': 'Tuyến tính', 'load-balancing': 'Cân bằng tải', 'local-connectivity': 'Kết nối cục bộ', 'log-log-plot': 'Đồ thị log-log',
  'logits': 'Điểm thô trước softmax', 'lora': 'Tinh chỉnh hạng thấp', 'loss-function': 'Hàm mất mát', 'minimax': 'Trò chơi minimax', 'mini-batch': 'Lô nhỏ',
  'mixture-of-experts': 'Hỗn hợp chuyên gia', 'mlp': 'Mạng nhiều lớp', 'mode-collapse': 'Sụp mode', 'momentum': 'Quán tính', 'mse': 'Sai số bình phương trung bình',
  'multi-head-attention': 'Chú ý nhiều đầu', 'multi-query-attention': 'Attention một cặp key/value', 'neural-network': 'Mạng neuron', 'neuron': 'Neuron nhân tạo',
  'next-token-prediction': 'Đoán token tiếp theo', 'one-hot-vector': 'Vector one-hot', 'one-shot': 'Một ví dụ mẫu', 'oov': 'Từ ngoài từ điển',
  'outlier': 'Giá trị ngoại lai', 'overfitting': 'Học vẹt', 'parameter': 'Tham số', 'perplexity': 'Độ phân vân', 'policy': 'Chính sách', 'pooling': 'Gộp',
  'positional-encoding': 'Mã hoá vị trí', 'post-training-quantization': 'Lượng tử hoá sau huấn luyện', 'power-law': 'Luật luỹ thừa', 'ppo': 'Thuật toán PPO',
  'pre-training': 'Tiền huấn luyện', 'prefill': 'Giai đoạn đọc prompt', 'probability-distribution': 'Phân phối xác suất', 'prompt': 'Lời nhắc đầu vào',
  'quantization': 'Lượng tử hoá', 'query': 'Truy vấn (câu hỏi)', 'reinforcement-learning': 'Học tăng cường', 'relu': 'Hàm ReLU', 'residual-connection': 'Kết nối tắt',
  'resnet': 'Mạng ResNet', 'reward': 'Phần thưởng', 'reward-hacking': 'Lách luật phần thưởng', 'reward-model': 'Mô hình chấm điểm', 'rlhf': 'Học tăng cường từ phản hồi của con người',
  'rnn': 'Mạng hồi quy', 'router': 'Bộ định tuyến', 'saddle-point': 'Điểm yên ngựa', 'sampling': 'Lấy mẫu', 'scale': 'Hệ số tỉ lệ',
  'scaled-dot-product-attention': 'Attention tích vô hướng có chia tỉ lệ', 'scaling-laws': 'Quy luật quy mô', 'self-attention': 'Tự chú ý',
  'self-supervised-learning': 'Học tự giám sát', 'sgd': 'Gradient descent ngẫu nhiên', 'sigmoid': 'Hàm sigmoid', 'skip-connection': 'Đường nối tắt',
  'softmax': 'Hàm softmax', 'stride': 'Bước trượt', 'subword': 'Mảnh từ', 'supervised-fine-tuning': 'Tinh chỉnh có giám sát', 'temperature': 'Nhiệt độ',
  'token': 'Mảnh chữ', 'token-id': 'Số hiệu token', 'tokenization': 'Tách token', 'tokenizer': 'Bộ tách token', 'top-5-error': 'Lỗi top-5',
  'top-k-routing': 'Định tuyến top-k', 'transformer': 'Kiến trúc Transformer', 'transformer-block': 'Khối Transformer', 'undertrained': 'Huấn luyện chưa đủ',
  'value': 'Giá trị (nội dung)', 'vocabulary': 'Từ điển token', 'weight': 'Trọng số', 'weight-sharing': 'Dùng chung trọng số', 'word2vec': 'Phương pháp Word2Vec',
  'xor': 'Phép XOR', 'zero-shot': 'Không ví dụ mẫu',
  'batch-normalization': 'Chuẩn hoá theo lô', 'capacity-factor': 'Hệ số sức chứa của expert', 'data-augmentation': 'Tăng cường dữ liệu',
  'jensen-shannon-divergence': 'Độ lệch Jensen–Shannon', 'mmlu': 'Bộ đề MMLU', 'pagedattention': 'Quản lý KV cache theo trang',
  'vanishing-gradient': 'Gradient biến mất'
};

/* Ghi đè / bổ sung (alias, more có TeX). Alias là chữ khác trỏ về cùng mục khi .term không có data-term. */
const EXTRA = {
  'activations': { aliases: ['activation', 'activation values'] },
  'activation-function': { aliases: ['activation function', 'ReLU'] },
  'self-attention': { more: '$\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}(QK^\\top/\\sqrt{d_k})\\,V$', aliases: ['scaled dot-product'] },
  'scaled-dot-product-attention': { more: 'Chia $\\sqrt{d_k}$ để điểm không quá lớn khi số chiều lớn, tránh softmax bị "gắt" gần one-hot.' },
  'mixture-of-experts': { en: 'Mixture of Experts (MoE)', aliases: ['MoE', 'experts'] },
  'layer-normalization': { aliases: ['LayerNorm', 'layer norm'] },
  'feed-forward-network': { aliases: ['FFN', 'feed-forward'] },
  'multi-head-attention': { aliases: ['multi-head'] },
  'attention-head': { aliases: ['head', 'heads', 'attention heads'] },
  'attention-weight': { aliases: ['attention weights'] },
  'residual-connection': { aliases: ['residual', 'residual connections'] },
  'positional-encoding': { aliases: ['position embedding', 'positional embedding'] },
  'causal-mask': { aliases: ['mask', 'masked attention'] },
  'grouped-query-attention': { aliases: ['GQA'] },
  'multi-query-attention': { aliases: ['MQA'] },
  'cross-entropy-loss': { aliases: ['cross-entropy'] },
  'kv-cache': { aliases: ['KV caching'] },
  'supervised-fine-tuning': { aliases: ['SFT'] },
  'one-hot-vector': { aliases: ['one-hot'] },
  'scaling-laws': { aliases: ['scaling law'] },
  'compute-optimal': { aliases: ['compute optimal'] },
  'token-id': { aliases: ['token IDs', 'ID'] },
  'logits': { aliases: ['logit'] },
  'query': { aliases: ['queries'] },
  'key': { aliases: ['keys'] },
  'value': { aliases: ['values'] },
  'encoder': { aliases: ['encoder-only'] },
  'batch-normalization': { aliases: ['BatchNorm', 'batch norm'] },
  'jensen-shannon-divergence': { aliases: ['JSD', 'Jensen-Shannon'] },
  'vanishing-gradient': { aliases: ['vanishing gradients'] },
  'capacity-factor': { aliases: ['capacity'] }
};

const rows = md.split('\n').filter(l => /^\| /.test(l)).slice(2)
  .map(l => l.replace(/^\|\s*|\s*\|\s*$/g, '').split(/\s*\|\s*/));

/* Mục dạy thuật ngữ: [[Term]] / [[key|chữ]] đầu tiên trong data/NN-slug.json, theo thứ tự đọc.
   Id lấy từ block section / h3 gần nhất phía trên (hero: anchor của TL;DR). */
const dataDir = path.join(DIR, 'data');
const chapters = {};
for (const f of fs.readdirSync(dataDir)) {
  const m = f.match(/^(\d\d)-(.+)\.json$/);
  if (m) {
    const strings = []; /* [{id, text}] theo thứ tự tài liệu */
    const doc = JSON.parse(fs.readFileSync(path.join(dataDir, f), 'utf8')).blocks;
    const tl = doc.find(b => b.type === 'tldr' && b.id);
    let id = tl ? tl.id : null; /* hero nằm ngay trên TL;DR: dùng anchor của TL;DR */
    (function walk(v) {
      if (typeof v === 'string') strings.push({ id, text: v });
      else if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') {
        if ((v.type === 'section' || v.type === 'h3' || v.type === 'tldr') && v.id) id = v.id;
        Object.keys(v).forEach(k => walk(v[k]));
      }
    })(doc);
    chapters[m[1]] = { file: f.replace(/\.json$/, '.html'), strings };
  }
}
function anchorFor(ch, term, slug) {
  const c = chapters[ch];
  if (!c) return null;
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tagged = new RegExp('\\[\\[(' + esc(term) + '|' + esc(slug) + ')(\\||\\]\\])', 'i');
  const plain = new RegExp('(^|[^\\w-])' + esc(term) + '([^\\w-]|$)', 'i');
  let pick = null;
  for (const re of [tagged, plain]) {
    const hit = c.strings.find(s => re.test(s.text));
    if (hit) { pick = hit.id; break; }
  }
  return 'chapters/' + c.file + (pick ? '#' + pick : '');
}

const out = {};
const missingVi = [];
for (const [term, slug, short, note, ch] of rows) {
  if (!slug || slug === 'slug') continue;
  const e = { en: term, vi: VI[slug], short: short };
  if (!e.vi) missingVi.push(slug);
  if (note) e.more = note;
  const link = anchorFor(ch, term, slug);
  if (link) e.link = link;
  Object.assign(e, EXTRA[slug] || {});
  out[slug] = e;
}

const q = s => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const body = Object.keys(out).sort().map(k => {
  const e = out[k];
  const parts = ['en', 'vi', 'short', 'more', 'link'].filter(f => e[f]).map(f => f + ': ' + q(e[f]));
  if (e.aliases) parts.push('aliases: [' + e.aliases.map(q).join(', ') + ']');
  return '  ' + q(k) + ': { ' + parts.join(', ') + ' }';
}).join(',\n');

const js = `/* llm-foundations/glossary.js — SINH TỰ ĐỘNG bởi tools/build-glossary.cjs từ content/glossary.md. Đừng sửa tay: sửa nguồn rồi chạy lại.
   Tầng page: thắng thuật ngữ chung cùng khoá ở common/ui/glossary/common-terms.js. Khuôn mục: { en, vi, short, more?, link?, aliases? }.
   link tính từ thư mục llm-foundations/. Trang của khoá nạp: <script src="../glossary.js"></script> (chương) hoặc "glossary.js" (gốc khoá). */
window.GLOSSARY = Object.assign(window.GLOSSARY || {}, {
${body}
});
`;
fs.writeFileSync(path.join(DIR, 'glossary.js'), js);
console.log('glossary.js:', Object.keys(out).length, 'terms');
if (missingVi.length) { console.log('missing vi:', missingVi.join(', ')); process.exitCode = 1; }
