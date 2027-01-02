#!/usr/bin/env node
/* Compares pages/data/tennis-system-design-contract.json (the data that each part of Tennis Tracking sends) with the code: Swift, schema.sql, the fixtures, the dashboard.
   And the timings that pages/data/tennis-system-design.json quotes with the constants of the contract.
     node tennis-tracking/tools/check-contract-doc.cjs [--fix | --accept]
   Exit 1 when they differ. A cited line that only moved is a remark, not an error.
   --fix     writes the new line numbers, and the commit and the day of the check.
   --accept  also takes the text that now stands at each cited line. Only after reading it again and correcting the contract.
   How a structure is compared is in its `check`:
     swift-dict     keys of `var dictionary` and of `init?(dictionary:)`, types of what is written there
     swift-codable  CodingKeys, property types, optionals, defaults
     sql            columns of schema.sql              sql-row  the columns that a `select=` asks for, as schema.sql has them
     binary         offsets, sizes, the fixture when there is one
     body           keys of the literal on the cited line: { key: … } or ["key": …]
     lines          only the cited lines: a wrong type or `nullable` in the contract is not seen. The last line says how many fields.
   Not compared at all: words without a constant behind them, such as “800 mẫu mỗi giây”.                                          */
'use strict';
const fs = require('fs'), path = require('path'), crypto = require('crypto'), { execFileSync } = require('child_process');

const root = path.join(__dirname, '../..'), PAGE = 'pages/data/tennis-system-design.json', contractPath = path.join(root, 'pages/data/tennis-system-design-contract.json');
const accept = process.argv.includes('--accept'), fix = accept || process.argv.includes('--fix');
const contract = JSON.parse(fs.readFileSync(contractPath, 'utf8')), { structures, paths, constants } = contract;
const ALWAYS = 'không', NULL = 'được', MISSING = 'có thể thiếu khoá';
const TT = 'tennis-tracking/', CORE = TT + 'app/TennisCore/Sources/TennisCore/', SCHEMA = TT + 'backend/schema.sql';
const errors = [], moved = [], loose = [], undirected = [], files = new Map(), nowAt = new Map();
const wrong = (where, what) => errors.push(`${where}: ${what}`);

function text(file) {
  if (!files.has(file)) files.set(file, fs.existsSync(path.join(root, file)) ? fs.readFileSync(path.join(root, file), 'utf8') : null);
  const found = files.get(file);
  if (found == null) throw new Error(`không có file ${file}`);
  return found;
}
const json = (file) => JSON.parse(text(file));
const hash = (line) => crypto.createHash('sha256').update(line.trim()).digest('hex').slice(0, 8);
function sameSet(where, what, code, doc) {
  const extra = code.filter((x) => !doc.includes(x)), gone = doc.filter((x) => !code.includes(x));
  if (extra.length) wrong(where, `${what} có trong code, thiếu trong contract: ${extra.join(', ')}`);
  if (gone.length) wrong(where, `${what} có trong contract, không còn trong code: ${gone.join(', ')}`);
}

// ---------- cited lines

/** `inside`: the type of the structure. A line that looks the same in another type is another line. */
function cited(where, holder, name, inside) {
  const source = holder[name];
  if (!source) return;
  const cut = source.lastIndexOf(':'), file = source.slice(0, cut), line = Number(source.slice(cut + 1)), lines = text(file).split('\n'), key = name + '_hash';
  if (lines[line - 1] !== undefined && hash(lines[line - 1]) === holder[key]) return;
  const within = inside && inside.files.includes(file) ? lineRange(text(file), inside.type) : null;
  const same = lines.map((l, i) => (hash(l) === holder[key] ? i + 1 : 0)).filter((n) => n && (!within || n >= within[0] && n <= within[1])).sort((a, b) => Math.abs(a - line) - Math.abs(b - line));
  if (same.length) {
    nowAt.set(source, same[0]);
    moved.push(`${where}: ${source} → dòng ${same[0]}`);
    if (fix) holder[name] = `${file}:${same[0]}`;
  } else if (accept && lines[line - 1] !== undefined) holder[key] = hash(lines[line - 1]);
  else wrong(where, `dòng ${source} đã đổi, đọc lại rồi sửa contract. Nay là: ${(lines[line - 1] || '').trim().slice(0, 120)}`);
}

// ---------- Swift

/** From `{` after `head` to its `}`. Strings and comments do not count. */
function block(source, head, from = 0) {
  const found = new RegExp(head).exec(source.slice(from));
  if (!found) return null;
  const clean = source.replace(/"(?:\\.|[^"\\\n])*"|\/\/[^\n]*/g, (s) => ' '.repeat(s.length));
  let depth = 0;
  for (let i = clean.indexOf('{', from + found.index); i >= 0 && i < clean.length; i++) {
    if (clean[i] === '{') depth++;
    if (clean[i] === '}' && --depth === 0) return source.slice(from + found.index, i + 1);
  }
  return null;
}
function lineRange(source, name) {
  const body = block(source, `\\b(struct|enum|class) ${name}\\b`), start = body ? source.slice(0, source.indexOf(body)).split('\n').length : 0;
  return body && [start, start + body.split('\n').length - 1];
}
function swiftType(file, name) {
  const body = block(text(file), `\\b(struct|enum|class) ${name}\\b`);
  if (!body) throw new Error(`không thấy ${name} trong ${file}`);
  return body;
}
/** The raw values of `case a, b = "c"`. */
function rawValues(file, name) {
  const values = [];
  for (const [, list] of swiftType(file, name).replace(/\/\/[^\n]*|`/g, '').matchAll(/\bcase ([a-z]\w*(?: = [^,\n}]+)?(?:,\s*[a-z]\w*(?: = [^,\n}]+)?)*)/g)) {
    for (const one of list.split(',')) {
      const [key, value] = one.split('=').map((s) => s.trim());
      values.push(value === undefined ? key : value.startsWith('"') ? value.slice(1, -1) : Number(value));
    }
  }
  return values;
}
/** key → can it be left out. What stands in the first literal is always there. */
function writtenKeys(body, linkCase) {
  let code = block(body, 'var dictionary: \\[String: Any\\]');
  if (linkCase) code = code.slice(code.indexOf(`case .${linkCase}(`)).split(/\n\s*case \./)[0];
  const keys = new Map(), put = (key, free) => { if (!keys.has(key)) keys.set(key, free); };
  for (const line of code.replace(/\/\/[^\n]*/g, '').split('\n')) {
    for (const m of line.matchAll(/\["(\w+)"\] = /g)) put(m[1], true);
    for (const m of line.matchAll(/"(\w+)": /g)) put(m[1], /\bif\b|\.merge\(/.test(line));
  }
  return keys;
}
/** key → what is written there, as text: `"index": index` → index. */
function writtenWords(body, linkCase) {
  let code = block(body, 'var dictionary: \\[String: Any\\]');
  if (linkCase) code = code.slice(code.indexOf(`case .${linkCase}(`)).split(/\n\s*case \./)[0];
  return new Map([...code.matchAll(/"(\w+)"(?:: |\] = )([^,\]\n]+)/g)].map((m) => [m[1], m[2].trim()]));
}
/** The contract's type for `word`: a literal, or a property of the type. `null`: the word says too little. */
function wordFits(word, source, props, f) {
  if (/^"/.test(word)) return f.type === 'string';
  if (/^(true|false)$/.test(word)) return f.type === 'bool';
  const [, name, rest] = /^(?:\w+\()?(\w+)\??((?:\.\w+)*)\)?$/.exec(word) || [], swift = name && (new RegExp(`\\b(?:var|let) ${name}: ([^={\\n]+)`).exec(props) || [])[1];
  if (!swift) return null;
  const bare = swift.trim().replace(/\?$/, '');
  if (rest === '.rawValue') return f.type === 'string';
  if (rest === '.dictionary' || !rest) return typeFits(bare, f.type, f);
  const inner = block(source, `\\b(struct|enum) ${bare}\\b`);
  return inner && (new RegExp(`\\b(?:var|let) ${rest.slice(1)}: ([^={\\n]+)`).exec(inner) || [])[1] ? typeFits(new RegExp(`\\b(?:var|let) ${rest.slice(1)}: ([^={\\n]+)`).exec(inner)[1].trim(), f.type, f) : null;
}
/** Also those read by a type that is handed the whole dictionary. */
function readKeys(source, body, linkCase) {
  let code = block(body, 'init\\?\\(dictionary: \\[String: Any\\]\\)');
  // What stands before the first case is read for every case.
  if (linkCase) code = code.split(/\n\s*case "/)[0] + code.slice(code.indexOf(`case "${linkCase}":`)).split(/\n\s*case "/)[0];
  const own = [...code.matchAll(/dictionary\["(\w+)"\]/g)].map((m) => m[1]), handed = [...code.matchAll(/(\w+)\(dictionary: dictionary\)/g)].map((m) => block(source, `extension ${m[1]}\\b`));
  return [...new Set(own.concat(...handed.filter(Boolean).map((b) => readKeys(source, b))))];
}
/** What stands directly in the type: of everything in deeper braces only `{}` is left. */
function surface(body) {
  let depth = 0, out = '';
  for (const c of body.replace(/"(?:\\.|[^"\\\n])*"|\/\/[^\n]*/g, (s) => (s[0] === '"' ? '""' : ''))) {
    if (c === '}') depth--;
    if (depth <= 1) out += c;
    if (c === '{') depth++;
  }
  return out;
}
/** The types that stand directly in `body`, and `body` without them. */
function split(body) {
  const types = [];
  let rest = body;
  for (let m; (m = /\b(struct|enum|class) \w+/.exec(rest.slice(1)));) {
    types.push(block(rest, '\\b(struct|enum|class) \\w+', 1));
    rest = rest.replace(types.at(-1), '');
  }
  return { types, rest };
}
/** JSON key → its Swift type; `starts`: what it is set to at first; `encoded`: the keys that an encoder of its own writes, null and all. */
function codableKeys(body) {
  const { types, rest } = split(body), props = new Map(), starts = new Map(), keys = new Map(), coding = types.find((t) => /^enum \w+: String, CodingKey\b/.test(t));
  const lined = surface(rest).replace(/[;{]/g, '$&\n').replace(/;/g, '').replace(/\}/g, '\n}');
  for (const m of lined.matchAll(/^\s*(?:public |private\(set\) )*(?:var|let) (\w+)(?:: ([^={\n]+?))?(?: = ([^\n{]+))?\s*$/gm)) {
    if (m[3]) starts.set(m[1], m[3].trim());
    props.set(m[1], (m[2] || (/^"/.test(m[3]) ? 'String' : /^(true|false)$/.test(m[3]) ? 'Bool' : /^-?\d+\.\d+$/.test(m[3]) ? 'Double' : 'Int')).trim());
  }
  if (!coding) return { keys: props, starts, encoded: null };
  const jsonName = new Map();
  for (const [, list] of coding.matchAll(/\bcase ([^\n}]+)/g)) {
    for (const one of list.split(',')) { const [name, key] = one.split('=').map((s) => s.trim()); jsonName.set(name, key ? key.slice(1, -1) : name); }
  }
  for (const [name, key] of jsonName) { keys.set(key, props.get(name)); if (starts.has(name)) starts.set(key, starts.get(name)); }
  const encoder = block(rest, 'func encode\\(to');
  return { keys, starts, encoded: encoder ? [...encoder.matchAll(/\.encode\(.*, forKey: \.(\w+)\)/g)].map((m) => jsonName.get(m[1])) : null };
}
const SIMPLE = { String: 'string', Int: 'int', UInt32: 'uint32', Double: 'float64', Bool: 'bool' };
function typeFits(swift, doc, field) {
  const list = /^\[(.+)\]$/.exec(swift);
  if (list) { const inner = /^array<(.+)>$/.exec(doc); return !!inner && typeFits(list[1], inner[1], field); }
  if (swift.endsWith('?')) return doc.endsWith('|null') && typeFits(swift.slice(0, -1), doc.slice(0, -5), field);
  if (SIMPLE[swift]) return doc.split(' ')[0] === SIMPLE[swift];
  const ref = structures[doc.replace(/^object<|>$/g, '')];
  return ref ? (ref.check.type === swift.split('.').pop()) : doc === 'string' && !!field.values_source && field.values_source.endsWith('#' + swift.split('.').pop());
}

// ---------- one structure

const names = (s) => s.fields.map((f) => f.name);
const compare = {
  lines(id, s) { for (const f of s.fields) loose.push(`${id}.${f.name}`); },

  body(id, s) {
    const cut = s.source.lastIndexOf(':'), line = text(s.source.slice(0, cut)).split('\n')[(nowAt.get(s.source) || Number(s.source.slice(cut + 1))) - 1];
    const literal = line.slice(Math.max(line.lastIndexOf('{ '), line.lastIndexOf('["'))).split(/[\]}]/)[0];
    sameSet(id, 'khoá', [...literal.matchAll(/[[{,] ?"?(\w+)"?: /g)].map((m) => m[1]), names(s));
    for (const f of s.fields) if (f.nullable !== ALWAYS || f.type !== 'string') wrong(`${id}.${f.name}`, `code luôn gửi khoá này, kiểu string; contract ghi ${f.type}, “${f.nullable}”`);
  },

  'sql-row'(id, s, check) {
    const table = tables().get(check.table), cut = s.source.lastIndexOf(':'), line = text(s.source.slice(0, cut)).split('\n')[(nowAt.get(s.source) || Number(s.source.slice(cut + 1))) - 1];
    const asked = /select=([\w,]+)/.exec(line), TYPE = { uuid: 'string (uuid)', text: 'string', timestamptz: 'string (ISO 8601)', jsonb: 'object' };
    if (asked) sameSet(id, 'cột được hỏi', asked[1].split(','), names(s));
    for (const f of s.fields) {
      const column = table.get(f.name);
      if (!column) wrong(`${id}.${f.name}`, `bảng ${check.table} không có cột này`);
      else if (column.nullable !== (f.nullable !== ALWAYS) || TYPE[column.type] !== f.type.replace(/<.*/, '')) wrong(`${id}.${f.name}`, `ghi ${f.type}, “${f.nullable}”; schema.sql là ${column.type}${column.nullable ? '' : ' not null'}`);
    }
  },

  'swift-dict'(id, s, check) {
    const source = text(check.file), body = check.dictAfter ? block(source, check.dictAfter.replace(/\s*\{$/, '')) : swiftType(check.file, check.type);
    const written = writtenKeys(body, check.case), read = readKeys(source, body, check.case), { with: other } = check;
    if (other) {
      // The keys of another type stand among its own.
      const theirs = swiftType(other.file, other.type);
      for (const [key, free] of writtenKeys(theirs)) if (!other.without.includes(key)) written.set(key, free);
      read.push(...readKeys(text(other.file), theirs));
    }
    for (const key of check.without || []) written.delete(key);
    sameSet(id, 'khoá được gửi', [...written.keys()], names(s));
    // The type of a message is read one level up; `unused` says that nobody reads the key.
    const unread = (k) => k === 'type' || !!(s.fields.find((f) => f.name === k) || {}).unused;
    sameSet(id, 'khoá được đọc', [...new Set(read)].filter((k) => !unread(k)), names(s).filter((k) => !unread(k)));
    for (const f of s.fields) if (written.has(f.name) && written.get(f.name) !== (f.nullable === MISSING)) wrong(`${id}.${f.name}`, `nullable là “${f.nullable}”, code thì ${written.get(f.name) ? 'có lúc không gửi khoá' : 'luôn gửi khoá'}`);
    const words = writtenWords(body, check.case), props = check.props ? swiftType(check.props, check.type) : swiftType(check.file, check.type);
    for (const f of s.fields) {
      const fit = words.has(f.name) ? wordFits(words.get(f.name), source, props, f) : null;
      if (fit === null) loose.push(`${id}.${f.name}`); else if (!fit) wrong(`${id}.${f.name}`, `kiểu là ${f.type}, code ghi ${words.get(f.name)}`);
    }
  },

  'swift-codable'(id, s, check) {
    const { keys, starts, encoded } = codableKeys(swiftType(check.file, check.type)), free = check.nil === 'null' || encoded ? NULL : MISSING;
    sameSet(id, 'khoá', [...keys.keys()], names(s));
    if (encoded) sameSet(id, 'khoá được ghi', encoded, names(s));
    for (const f of s.fields) {
      const type = keys.get(f.name);
      if (!type) continue;
      const optional = type.endsWith('?'), bare = optional ? type.slice(0, -1) : type, expected = optional ? free : ALWAYS;
      if (f.nullable !== expected) wrong(`${id}.${f.name}`, `nullable là “${f.nullable}”, code là “${expected}” (${type})`);
      if (!typeFits(bare, f.type, f)) wrong(`${id}.${f.name}`, `kiểu là ${f.type}, code là ${type}`);
      if (f.default !== undefined && String(f.default) !== starts.get(f.name) && Number(f.default) !== Number(starts.get(f.name))) wrong(`${id}.${f.name}`, `mặc định là ${f.default}, code là ${starts.get(f.name)}`);
    }
  },

  sql(id, s, check) {
    const table = tables().get(check.table);
    if (!table) return wrong(id, `không có bảng ${check.table}`);
    sameSet(id, 'cột', [...table.keys()], names(s));
    for (const f of s.fields) {
      const column = table.get(f.name);
      if (!column) continue;
      if (column.type !== f.type) wrong(`${id}.${f.name}`, `kiểu là ${f.type}, schema.sql là ${column.type}`);
      if (column.nullable !== (f.nullable !== ALWAYS)) wrong(`${id}.${f.name}`, `nullable là “${f.nullable}”, schema.sql ${column.nullable ? 'cho' : 'không cho'} null`);
      if (column.primary !== /\bPK\b/.test(f.key || '')) wrong(`${id}.${f.name}`, 'khoá chính lệch với schema.sql');
      if (column.foreign !== /\bFK\b/.test(f.key || '')) wrong(`${id}.${f.name}`, 'khoá ngoại lệch với schema.sql');
    }
    if (!table.has('data')) return;
    const shape = new RegExp(`constraint ${check.table}_shape check \\(([\\s\\S]*?)\\);`).exec(text(SCHEMA)), limit = (name) => (s.fields.find((f) => f.name === name) || {}).limit || '';
    if (!shape) { if (limit('data') || table.has('data')) wrong(id, 'schema.sql không còn constraint _shape'); return; }
    const characters = /hash ~ '\^\[0-9a-f\]\{(\d+)\}\$'/.exec(shape[1]), bytes = /octet_length\(data::text\) <= (\d+)/.exec(shape[1]);
    if (!!characters !== !!limit('hash') || characters && !says(limit('hash'), Number(characters[1]))) wrong(`${id}.hash`, 'giới hạn lệch với schema.sql');
    if (!bytes || !says(limit('data'), Number(bytes[1]))) wrong(`${id}.data`, `giới hạn lệch với schema.sql (${bytes && bytes[1]} byte)`);
  },

  binary(id, s, check) {
    let end = 0, last = ['', 0];
    for (const f of s.fields) {
      const source = f.source, file = source.split(':')[0], at = nowAt.get(source) || Number(source.split(':')[1]);
      if (f.offset !== end) wrong(`${id}.${f.name}`, `bắt đầu ở byte ${f.offset}, trường trước hết ở ${end}`);
      if (WIDTH[f.type.replace(/\[.*/, '')] * (Number((/\[(\d+)\]/.exec(f.type) || [])[1]) || 1) !== f.size) wrong(`${id}.${f.name}`, `${f.type} không dài ${f.size} byte`);
      if (file === last[0] && at < last[1]) wrong(`${id}.${f.name}`, 'thứ tự trường khác thứ tự trong code');
      end = f.offset + f.size; last = [file, at];
    }
    const size = check.size_constant ? constants.find((c) => c.id === check.size_constant).value : check.size;
    if (end !== size) wrong(id, `dài ${end} byte, code là ${size}`);
    if (check.decode) decode(id, s, json(check.decode));
  },
};

const WIDTH = { char: 1, uuid: 1, int8: 1, uint8: 1, int16: 2, uint16: 2, uint32: 4, uint64: 8, float32: 4, float64: 8 };
/** The bytes of fixtures/motion.json, cut up as the contract says, have to give its numbers. */
function decode(id, s, fixture) {
  const data = Buffer.from(fixture.file_base64, 'base64'), header = structures.tmot_header.fields.at(-1), start = id === 'tmot_header' ? 0 : header.offset + header.size, got = {};
  const read = { char: (o, n) => data.toString('latin1', o, o + n), uint16: (o) => data.readUInt16LE(o), uint32: (o) => data.readUInt32LE(o), float32: (o) => data.readFloatLE(o), float64: (o) => data.readDoubleLE(o) };
  for (const f of s.fields) got[f.name] = read[f.type.replace(/\[.*/, '')](start + f.offset, f.size);
  const first = fixture.samples[0], want = id === 'tmot_header' ? { magic: 'TMOT', chunk_index: fixture.chunk_index, count: fixture.samples.length, first_t: first.t, crc32: fixture.crc32 } : { t: first.t, seq: first.seq, flags: first.flags };
  if (id !== 'tmot_header') for (const group of ['acc', 'gyro', 'gravity', 'quat']) ['x', 'y', 'z'].forEach((axis, i) => { want[`${group}_${axis}`] = first[group][i]; });
  for (const [name, value] of Object.entries(want)) if (typeof value === 'number' ? !(Math.abs(got[name] - value) < 1e-5) : got[name] !== value) wrong(`${id}.${name}`, `đọc fixtures/motion.json ra ${got[name]}, đúng là ${value}`);
}

/** table → column → {type, nullable, primary, foreign} */
function tables() {
  const found = new Map();
  for (const [, name, body] of text(SCHEMA).matchAll(/create table if not exists public\.(\w+) \(\n([\s\S]*?)\n\);/g)) {
    const columns = new Map(), together = (/^\s*primary key \(([^)]+)\)/m.exec(body) || [, ''])[1].split(',').map((c) => c.trim());
    const linked = (/^\s*foreign key \(([^)]+)\)/m.exec(body) || [, ''])[1].split(',').map((c) => c.trim());
    for (const line of body.split('\n')) {
      const m = /^\s*(\w+)\s+(\w+)(.*)$/.exec(line);
      if (!m || m[1] === 'primary' || m[1] === 'foreign') continue;
      const primary = /primary key/.test(m[3]) || together.includes(m[1]);
      columns.set(m[1], { type: m[2], nullable: !primary && !/not null/.test(m[3]), primary, foreign: /references/.test(m[3]) || linked.includes(m[1]) });
    }
    found.set(name, columns);
  }
  return found;
}

// ---------- values, samples, fixtures

/** Is the number in the text, written as 3,000,000 and −1? */
function says(words, value) {
  const number = value.toLocaleString('en-US', { maximumFractionDigits: 6 }).replace('-', '−');
  return new RegExp(`(?<![\\d.,−])${number.replace(/[.]/g, '\\.')}(?![\\d]|[.,]\\d)`).test(words.replace(/(?<!\d)(\d{4,})(?!\d)/g, (n) => Number(n).toLocaleString('en-US')));
}
function values(where, f) {
  if (!f.values_source) return;
  const [file, name] = f.values_source.split('#'), code = rawValues(file, name);
  sameSet(where, 'giá trị', code.filter((v) => !(f.values_except || []).includes(v)), f.values);
}
const KIND_OF = { string: 'string', bool: 'boolean', object: 'object', array: 'object', int: 'number', uint: 'number', float: 'number' };
function fits(where, s, sample, isFixture) {
  sameSet(where, 'khoá của mẫu', Object.keys(sample), names(s).filter((n) => n in sample || s.fields.find((f) => f.name === n).nullable !== MISSING));
  for (const f of s.fields) {
    const value = sample[f.name];
    if (value === undefined || value === '…' && !isFixture) continue;
    if (value === null) { if (f.nullable !== NULL) wrong(`${where}.${f.name}`, 'mẫu là null'); continue; }
    const kind = KIND_OF[(/^[a-z]+/.exec(f.type) || [''])[0]];
    if (kind && typeof value !== kind) wrong(`${where}.${f.name}`, `mẫu không phải ${f.type}: ${JSON.stringify(value).slice(0, 40)}`);
    if (f.values) for (const one of Array.isArray(value) ? value : [value]) if (!f.values.includes(one)) wrong(`${where}.${f.name}`, `mẫu có giá trị lạ: ${one}`);
  }
}
/** `expected.sessions[].strokes[]` → every stroke of the fixture. */
function pick(data, route) {
  return route.split('.').reduce((all, step) => all.flatMap((o) => { const v = o == null ? null : o[step.replace('[]', '')]; return v == null ? [] : step.endsWith('[]') ? v : [v]; }), [data]);
}

// ---------- run

const guard = (where, work) => { try { work(); } catch (e) { wrong(where, e.message); } };

for (const c of constants) guard(`hằng số ${c.id}`, () => {
  const m = new RegExp(c.pattern).exec(text(c.file));
  if (!m) wrong(`hằng số ${c.id}`, `không thấy trong ${c.file}`);
  else {
    const code = m.slice(1).map((n) => Number(n.replace(/_/g, '')));
    if (String(code) !== String(c.value)) wrong(`hằng số ${c.id}`, `contract ghi ${c.value}, code là ${code} (${c.file}). Sửa cả chữ nhắc tới nó`);
  }
});
function numbers(where, holder, words) {
  for (const id of holder.constants || []) {
    const c = constants.find((x) => x.id === id);
    if (!c) wrong(where, `không có hằng số ${id}`); else if (!says(words, c.value)) wrong(where, `chữ không nhắc đúng ${c.value} (${id})`);
  }
}

let fields = 0;
for (const [id, s] of Object.entries(structures)) guard(id, () => {
  const inside = s.check.type && { type: s.check.type, files: [s.check.file, s.check.props] };
  cited(id, s, 'source');
  for (const f of s.fields) {
    fields++;
    const where = `${id}.${f.name}`;
    guard(where, () => { cited(where, f, 'source', inside); cited(where, f, 'limit_source'); values(where, f); });
    numbers(where, f, [f.limit, f.meaning].join(' '));
    if (![ALWAYS, NULL, MISSING].includes(f.nullable)) wrong(where, `nullable lạ: ${f.nullable}`);
    if (f.limit ? !['be', 'app', 'convention'].includes(f.enforced_by) : f.enforced_by) wrong(where, 'limit và enforced_by phải đi cùng nhau');
    if (f.ref && !structures[f.ref]) wrong(where, `trỏ tới ${f.ref} không có`);
  }
  numbers(id, s, [s.limits_overall, s.notes, ...s.fields.flatMap((f) => [f.limit, f.meaning, f.unit])].join(' ') + (s.check.kind === 'binary' ? ' ' + JSON.stringify(s.samples) : ''));
  compare[s.check.kind](id, s, s.check);
  s.samples.forEach((sample, i) => fits(`${id} mẫu ${i + 1}`, s, sample, false));
  if (s.fixture) pick(json(TT + 'fixtures/web-export.json'), s.fixture).forEach((sample) => fits(`${id} (web-export.json)`, s, sample, true));
});

for (const p of paths) guard(p.id, () => {
  cited(p.id, p, 'source');
  numbers(p.id, p, [p.when, p.notes, p.transport].join(' '));
  for (const id of p.structures) if (!structures[id]) wrong(p.id, `trỏ tới ${id} không có`);
  if (!p.todo && !p.structures.length) wrong(p.id, 'không có cấu trúc nào');
});

// A constant with `page_value` is quoted by the page: `values.<page_value>` of its JSON.
guard(PAGE, () => {
  const quoted = json(PAGE).values, TIME = { 'giây': 1, 'phút': 60, 'giờ': 3600 }, COUNT = { '%': 0.01, MB: 1e6, KB: 1e3, 'mẫu': 1, 'cú': 1, 'lượt': 1, 'lần': 1, 'buổi': 1 };
  for (const c of constants.filter((x) => x.page_value)) {
    // The end of the id says what the constant counts in: _s, _ms, _hours, or no time at all.
    const where = `${PAGE} values.${c.page_value}`, words = quoted[c.page_value] || '', found = [...words.matchAll(/\d[\d,]*(?:\.\d+)?/g)].map((m) => Number(m[0].replace(/,/g, ''))), unit = words.split(/[\d ]/).at(-1);
    const per = /_ms$/.test(c.id) ? 1000 : /_s$/.test(c.id) ? 1 : /_hours$/.test(c.id) ? 1 / 3600 : 0, size = (per ? TIME : COUNT)[unit];
    if (!size) { wrong(where, `“${words}”: đơn vị phải là ${Object.keys(per ? TIME : COUNT).join(', ')}`); continue; }
    const got = found.map((n) => n * size * (per || 1)), want = [].concat(c.value);
    if (got.length !== want.length || got.some((n, i) => Math.abs(n - want[i]) > 1e-9 * Math.max(1, want[i]))) wrong(where, `ghi ${words}, code là ${c.value} (${c.id})`);
  }
});

// Who sends: the machine whose code makes the call. For HTTPS that is always the phone or the web page, also when it asks for rows.
guard('chiều của đường', () => {
  const machine = (file) => (/app\/Watch\//.test(file) ? 'watch' : /app\/Phone\//.test(file) ? 'phone' : /^pages\/js\//.test(file) ? 'web' : null);
  const swift = (name) => fs.readdirSync(path.join(root, TT, 'app', name), { recursive: true }).filter((n) => n.endsWith('.swift')).map((n) => fs.readFileSync(path.join(root, TT, 'app', name, n), 'utf8')).join('\n');
  const code = { watch: swift('Watch'), phone: swift('Phone') };
  for (const p of paths.filter((x) => x.source)) {
    const cut = p.source.lastIndexOf(':'), here = machine(p.source.slice(0, cut)), cases = p.structures.map((id) => structures[id]).filter((s) => s && s.fields[0] && s.fields[0].name === 'type' && s.fields[0].values && s.fields[0].values.length === 1).map((s) => s.fields[0].values[0]);
    let from = null, to = null;
    if (/^HTTPS (GET|DELETE|POST|\/auth)|^HTTPS, trả lời/.test(p.transport)) [from, to] = /^HTTPS (GET|, )|^HTTPS,/.test(p.transport) ? ['be', here] : [here, 'be'];
    else if (/^WatchConnectivity/.test(p.transport)) {
      const sends = (m) => here ? here === m : (cases.length ? cases : ['LivePacket']).every((v) => new RegExp(v === 'LivePacket' ? 'LivePacket\\.encode\\(' : `(LinkMessage|send\\(|ask\\()\\.${v}\\(`).test(code[m]));
      from = ['watch', 'phone'].find(sends); to = from === 'watch' ? 'phone' : 'watch';
    } else if (/^HealthKit startWatchApp/.test(p.transport)) [from, to] = ['phone', 'watch'];
    if (!from) undirected.push(p.id); else if (p.from !== from || p.to !== to) wrong(p.id, `ghi ${p.from} → ${p.to}, code là ${from} → ${to}`);
  }
});

// Nothing that is sent may be left out of the contract.
guard('đủ cấu trúc', () => {
  const all = Object.values(structures), types = (kind, file) => all.filter((s) => s.check.kind === kind && s.check.file === file).map((s) => s.check.type);
  const messages = text(CORE + 'Link/Messages.swift'), sent = [...block(messages, 'enum LinkMessage').matchAll(/case "(\w+)":/g)].map((m) => m[1]);
  sameSet('Messages.swift', 'loại tin', sent, all.filter((s) => s.check.kind === 'swift-dict' && s.fields[0].name === 'type' && s.fields[0].values.length === 1).map((s) => s.fields[0].values[0]));
  for (const name of fs.readdirSync(path.join(root, CORE + 'Link')).filter((n) => n.endsWith('.swift'))) {
    const file = CORE + 'Link/' + name, source = text(file);
    const owners = [...source.matchAll(/\b(?:struct|enum|extension) (\w+)[^\n]*\{/g)].map((m) => m[1]).filter((t, i, list) => list.indexOf(t) === i && (block(source, `\\b(struct|enum|extension) ${t}\\b`) || '').includes('var dictionary: [String: Any]'));
    sameSet(name, 'khối gửi qua WatchConnectivity', owners, [...new Set(types('swift-dict', file))]);
  }
  for (const name of fs.readdirSync(path.join(root, CORE + 'Export')).filter((n) => n.endsWith('.swift'))) {
    const file = CORE + 'Export/' + name, codable = [...text(file).matchAll(/\bstruct (\w+): (?:Codable|Encodable|Decodable)\b/g)].map((m) => m[1]);
    sameSet(name, 'khối gửi lên web', codable, types('swift-codable', file));
  }
  const inCode = (file) => text(file).replace(/\/\/[^\n]*/g, ''), dir = TT + 'app/Phone/Data/Cloud/', swiftHeaders = fs.readdirSync(path.join(root, dir)).filter((n) => n.endsWith('.swift')).map((n) => inCode(dir + n)).join('\n');
  const headers = [...swiftHeaders.matchAll(/var all = (\[.*\])|all(\["[\w-]+"\]) = |headers: (\["[^\]]+\])|let merge = (\[.*\])/g)].flatMap((m) => [...m.slice(1).filter(Boolean).join().matchAll(/[[ ]"([\w-]+)"[:\]]/g)].map((k) => k[1]));
  const webHeaders = [...inCode('pages/js/tennis-dashboard-cloud.js').matchAll(/head = \{ (\w+):|head\.(\w+) = |head\['([\w-]+)'\] = /g)].map((m) => m[1] || m[2] || m[3]);
  sameSet('api_headers', 'header', [...new Set(headers.concat(webHeaders))], names(structures.api_headers));
  sameSet('schema.sql', 'bảng', [...tables().keys()], all.filter((s) => s.check.kind === 'sql').map((s) => s.check.table));
  sameSet('paths', 'cấu trúc', Object.keys(structures), [...new Set(paths.flatMap((p) => p.structures))]);
});

if (fix) {
  // A check that failed is no check.
  if (!errors.length) contract.checked_at_commit = execFileSync('git', ['-C', root, 'rev-parse', '--short=7', 'HEAD'], { encoding: 'utf8' }).trim();
  if (!errors.length) contract.checked_on = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(contractPath, JSON.stringify(contract, null, 1) + '\n');
}
if (moved.length) console.log(`${moved.length} dòng nguồn đã dời chỗ${fix ? ', đã ghi số dòng mới' : ', chạy --fix để ghi số dòng mới'}`);
for (const e of errors) console.log('LỆCH ' + e);
console.log(errors.length ? `hợp đồng dữ liệu: ${errors.length} chỗ lệch` : `hợp đồng dữ liệu: đúng với code (${Object.keys(structures).length} cấu trúc, ${fields} trường, ${constants.length} hằng số, ${paths.length} đường). Chỉ so bằng dòng nguồn: kiểu của ${loose.length} trường; chiều của ${undirected.length} đường`);
process.exit(errors.length ? 1 : 0);
