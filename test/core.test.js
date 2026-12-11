const test = require('node:test');
const assert = require('node:assert');
const { redact } = require('../out/core/redact');
const { RangeStore } = require('../out/core/ranges');
const { buildPrompt } = require('../out/core/prompt');
const { buildRequest, parseResponse, explainError } = require('../out/core/providers');

test('redact masks keys, bearer tokens and passwords', () => {
  const s = 'const k = "sk-abcdefghijklmnop1234"; password = "hunter22"; Authorization: Bearer abcdefghijklmnop1234';
  const r = redact(s);
  assert.ok(!r.includes('sk-abcdefghijklmnop1234'));
  assert.ok(!r.includes('hunter22'));
  assert.ok(!r.includes('abcdefghijklmnop1234'));
  assert.ok(redact('let total = a + b;') === 'let total = a + b;');
});

test('range store groups by colour and shifts lines', () => {
  const s = new RangeStore();
  s.add('red', 'f', 10, 12, 'x');
  s.add('blue', 'f', 1, 2, 'y');
  assert.deepStrictEqual(s.colorsInUse(), ['red', 'blue']);
  s.shift('f', 5, 3);
  assert.strictEqual(s.byColor('red')[0].startLine, 13);
  assert.strictEqual(s.byColor('blue')[0].startLine, 1);
  s.clear('red');
  assert.strictEqual(s.all().length, 1);
});

test('prompt includes file:line, redacts, truncates', () => {
  const r = [{ id: 1, color: 'red', file: 'a.ts', startLine: 3, endLine: 4, text: 'token = "abcdefghij12345"\n' + 'x'.repeat(200) }];
  const p = buildPrompt({ question: 'why?', ranges: r, redactSecrets: true, maxChars: 100 });
  assert.ok(p.user.includes('a.ts:3-4'));
  assert.ok(!p.user.includes('abcdefghij12345'));
  assert.ok(p.truncated);
  assert.ok(p.user.endsWith('Question: why?'));
});

test('request shapes per provider', () => {
  const a = { system: 'S', user: 'U', key: 'KEY' };
  const o = buildRequest({ ...a, provider: 'openai' });
  assert.strictEqual(o.url, 'https://api.openai.com/v1/chat/completions');
  assert.strictEqual(o.headers.authorization, 'Bearer KEY');
  const c = buildRequest({ ...a, provider: 'claude' });
  assert.strictEqual(c.headers['x-api-key'], 'KEY');
  assert.strictEqual(JSON.parse(c.body).system, 'S');
  const g = buildRequest({ ...a, provider: 'gemini', model: 'gemini-2.5-pro' });
  assert.ok(!g.url.includes('KEY'), 'key must not be in the URL');
  assert.strictEqual(g.headers['x-goog-api-key'], 'KEY');
  const ar = buildRequest({ ...a, provider: 'aruaru', aruaruUrl: 'https://example.test/' });
  assert.strictEqual(ar.url, 'https://example.test/openenglish.AiGate/Generate');
  assert.strictEqual(buildRequest({ ...a, provider: 'aruaru', aruaruUrl: 'http://127.0.0.1:4600' }).url, 'http://127.0.0.1:4600/aruaru_llm.Llm/Generate');
  assert.ok(!('authorization' in ar.headers));
  for (const p of ['deepseek', 'grok']) assert.ok(buildRequest({ ...a, provider: p }).url.startsWith('https://api.'));
});

test('response parsing and error text', () => {
  assert.strictEqual(parseResponse('openai', { choices: [{ message: { content: 'hi' } }] }), 'hi');
  assert.strictEqual(parseResponse('claude', { content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] }), 'ab');
  assert.strictEqual(parseResponse('gemini', { candidates: [{ content: { parts: [{ text: 'z' }] } }] }), 'z');
  assert.strictEqual(parseResponse('aruaru', { text: 'q' }), 'q');
  assert.strictEqual(parseResponse('openai', {}), null);
  assert.ok(explainError(401, 'x').includes('API key'));
  assert.ok(explainError(429, 'x').includes('429'));
  assert.ok(explainError(404, 'x', 'aruaru').includes('aruaruUrl'));
});

const { Conversation, flattenTurns } = require('../out/core/chat');
const { extractCodeBlock, replaceLines } = require('../out/core/actions');

test('aruaru response is read from completion; history is flattened; tokens capped at 128', () => {
  assert.strictEqual(parseResponse('aruaru', { completion: 'hi', engine: 'e', disclosure: 'd' }), 'hi');
  const r = buildRequest({ provider: 'aruaru', system: 'S', user: 'U2', history: [{ role: 'user', content: 'U1' }, { role: 'assistant', content: 'A1' }], maxTokens: 4096 });
  const b = JSON.parse(r.body);
  assert.ok(b.prompt.includes('U1') && b.prompt.includes('A1') && b.prompt.endsWith('User: U2'));
  assert.strictEqual(b.max_new_tokens, 128);
  assert.strictEqual(JSON.parse(buildRequest({ provider: 'claude', system: 'S', user: 'U2', key: 'k', history: [{ role: 'user', content: 'U1' }, { role: 'assistant', content: 'A1' }] }).body).messages.length, 3);
});

test('conversation keeps a bounded user-first history', () => {
  const c = new Conversation(3);
  for (let i = 0; i < 4; i++) { c.add('user', 'q' + i); c.add('assistant', 'a' + i); }
  assert.ok(c.length <= 3 && c.all()[0].role === 'user');
  assert.ok(flattenTurns('S', [], 'Q').includes('User: Q'));
});

test('extractCodeBlock and replaceLines (stale proposals are refused)', () => {
  assert.strictEqual(extractCodeBlock('x\n```js\nlet a = 1;\n```\ny'), 'let a = 1;');
  assert.strictEqual(extractCodeBlock('no code'), null);
  const t = 'a\r\nb\r\nc\r\nd';
  assert.strictEqual(replaceLines(t, 2, 3, 'B\nC', 'b\nc'), 'a\r\nB\r\nC\r\nd');
  assert.strictEqual(replaceLines(t, 2, 3, 'B', 'changed'), null);
});

const { redactPersonal, slugify, checkFetchUrl, htmlToText, learningInstruction, projectDir } = require('../out/core/project');

test('personal info is masked, urls are checked, html is flattened', () => {
  const t = '氏名: 山田太郎\nメール yamada@example.com 電話 03-1234-5678\n単価: 80万円/月\n〒123-4567\nPython';
  const r = redactPersonal(t);
  for (const x of ['山田太郎', 'yamada@example.com', '03-1234-5678', '80万円', '123-4567']) assert.ok(!r.includes(x), x);
  assert.ok(r.includes('Python'));
  assert.strictEqual(checkFetchUrl('ftp://x/').ok, false);
  assert.strictEqual(checkFetchUrl('https://a:b@x.com/').ok, false);
  assert.strictEqual(checkFetchUrl('https://x.com/a').ok, true);
  assert.strictEqual(htmlToText('<style>a{}</style><p>Hi &amp; bye</p><script>1</script>'), 'Hi & bye');
  assert.strictEqual(slugify('../My Job:1'), 'My-Job-1');
  assert.strictEqual(projectDir('A b'), '.maid-cafe/projects/A-b');
  assert.ok(learningInstruction('debug', true).includes('Why') && learningInstruction('debug', false) === '');
});

const T = require('../out/core/translate');
test('translate: languages, code-preserving split, request shapes, poor-output check, cafe reply parsing', async () => {
  assert.strictEqual(T.findLanguage('Français').code, 'fr');
  assert.ok(T.LANGUAGES.length >= 30 && T.findLanguage('ja') && T.findLanguage('en'));
  const pkg = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '../package.json'), 'utf8'));
  assert.deepStrictEqual(pkg.contributes.configuration.properties['maidCafe.thirdLanguage'].enum, ['', ...T.LANGUAGES.map((l) => l.code)]);
  const out = await T.translateKeepingCode('A\n```x\ncode\n```\nB', async (p) => `<${p}>`);
  assert.strictEqual(out, '<A>\n```x\ncode\n```\n<B>');
  assert.strictEqual(await T.translateKeepingCode('A', async () => undefined), undefined);
  const fr = T.findLanguage('fr');
  const free = T.buildTranslateRequest({ provider: 'aruaru', text: 'hi', target: fr });
  assert.ok(free.url === 'https://maid-cafe.tokyo/openenglish.AiGate/Translate' && JSON.parse(free.body).target_lang === 'fr');
  assert.strictEqual(T.parseTranslateResponse('aruaru', { translation: 'salut' }), 'salut');
  assert.strictEqual(T.parseTranslateResponse('aruaru', { translation: 'junk', engine: 'gpt2-greedy-decode-v0' }), null);
  const paid = T.buildTranslateRequest({ provider: 'claude', key: 'K', text: 'hi', target: fr });
  assert.ok(JSON.parse(paid.body).system.includes('native speaker') && paid.url.includes('anthropic'));
  assert.ok(T.looksPoor('Hello world this is a test', '', fr) && T.looksPoor('Hello world this is a test', 'Hello world this is a test', fr));
  assert.ok(!T.looksPoor('Hello world this is a test sentence', 'Bonjour le monde, ceci est une phrase de test', fr));
  const p = T.parseCafeReply('Maid: Hi!\nCorrection: Perfect!\n日本語: やあ');
  assert.deepStrictEqual([p.maid, p.correction, p.ja], ['Hi!', 'Perfect!', 'やあ']);
  assert.strictEqual(T.parseCafeReply('just text').maid, 'just text');
  assert.ok(T.englishCafeSystem('beginner').includes('maid cafe'));
});

test('script check flags output that is not in the target writing system; file kinds', async () => {
  const L = T.findLanguage;
  assert.ok(T.looksPoor('Please restart the server now', 'Please restart the server now!', L('ru')));
  assert.ok(T.looksPoor('Please restart the server now', 'Bitte starten Sie den Server neu', L('ar')));
  assert.ok(!T.looksPoor('Please restart the server now', 'Пожалуйста, перезапустите сервер сейчас', L('ru')));
  assert.ok(!T.looksPoor('Please restart the server now', '请现在重新启动服务器', L('zh')));
  const X = require('../out/core/extract');
  assert.deepStrictEqual(['a.MD', 'b.docx', 'c.pdf', 'd.exe'].map(X.fileKind), ['text', 'docx', 'pdf', 'unsupported']);
  await assert.rejects(X.extractText('d.exe', new Uint8Array(1)));
});

test('every %key% in package.json exists in the English and Japanese nls files; walkthrough files exist', () => {
  const fs = require('fs'), path = require('path');
  const root = path.join(__dirname, '..');
  const pkg = fs.readFileSync(path.join(root, 'package.json'), 'utf8');
  const en = JSON.parse(fs.readFileSync(path.join(root, 'package.nls.json'), 'utf8'));
  const ja = JSON.parse(fs.readFileSync(path.join(root, 'package.nls.ja.json'), 'utf8'));
  const keys = [...pkg.matchAll(/"%([\w.]+)%"/g)].map((m) => m[1]).concat([...pkg.matchAll(/%([\w.]+)%/g)].map((m) => m[1]));
  assert.ok(keys.length > 20);
  for (const k of new Set(keys)) assert.ok(en[k] && ja[k], k);
  for (const s of JSON.parse(pkg).contributes.walkthroughs[0].steps) assert.ok(fs.existsSync(path.join(root, s.media.markdown)));
  for (const c of JSON.parse(pkg).contributes.commands) assert.ok(c.title.startsWith('%'), c.command);
});

test('engagement type (freelance / dispatch / employee) is guessed from job text', () => {
  const P = require('../out/core/project');
  assert.deepStrictEqual(P.classifyEngagement('業務委託・リモート可 単価70万'), ['freelance']);
  assert.deepStrictEqual(P.classifyEngagement('紹介予定派遣のお仕事'), ['dispatch']);
  assert.deepStrictEqual(P.classifyEngagement('正社員募集(中途採用)'), ['employee']);
  assert.deepStrictEqual(P.classifyEngagement('Full-time employee or freelance contractor'), ['freelance', 'employee']);
  assert.deepStrictEqual(P.classifyEngagement('Rust engineer'), []);
  assert.ok(P.importHeader('派遣', 'url').includes('engagement=dispatch'));
});

// --- 画像だけの PDF の OCR(aruaru-llm の版なし Connect `/aruaru_llm.Llm/Ocr`)---
const http = require('node:http');
const zlibT = require('node:zlib');
const { extractPdfImages, encodePng, buildOcrRequest, parseOcrResponse, ocrImages } = require('../out/core/ocr');
const { extractText } = require('../out/core/extract');
const { makeImageOnlyPdf } = require('./helpers/scanpdf');

test('extractPdfImages finds JPEG and Flate gray images', () => {
  const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0x0a, 0x65, 0xff, 0xd9]);
  const j = extractPdfImages(makeImageOnlyPdf({ kind: 'jpeg', jpeg }));
  assert.strictEqual(j.length, 1);
  assert.strictEqual(j[0].mime, 'image/jpeg');
  assert.ok(j[0].data.equals(jpeg), 'jpeg bytes intact (even with a newline inside)');
  const g = extractPdfImages(makeImageOnlyPdf({ kind: 'gray', w: 4, h: 2 }));
  assert.strictEqual(g.length, 1);
  assert.strictEqual(g[0].mime, 'image/png');
  assert.ok(g[0].data.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])));
});

test('encodePng writes valid IHDR and filtered rows', () => {
  const png = encodePng(2, 2, 1, Buffer.from([1, 2, 3, 4]));
  assert.strictEqual(png.readUInt32BE(16), 2);
  assert.strictEqual(png.readUInt32BE(20), 2);
  const idatLen = png.readUInt32BE(33);
  assert.strictEqual(png.subarray(37, 41).toString('latin1'), 'IDAT');
  assert.deepStrictEqual([...zlibT.inflateSync(png.subarray(41, 41 + idatLen))], [0, 1, 2, 0, 3, 4]);
});

test('OCR request is versionless Connect and response is parsed', () => {
  const r = buildOcrRequest('http://x/', [{ mime: 'image/png', data: Buffer.from('ab') }]);
  assert.strictEqual(r.url, 'http://x/openenglish.AiGate/Ocr');
  assert.ok(!r.url.includes('.v1'));
  assert.deepStrictEqual(JSON.parse(r.body).images_base64, ['YWI=']);
  assert.strictEqual(parseOcrResponse({ pages: [{ lines: [{ text: 'a' }, { text: 'b' }] }, { lines: [{ text: 'c' }] }] }), 'a\nb\n\nc');
});

test('image-only PDF: OCR via mock aruaru-llm, clear errors when OCR is missing or unreachable', async () => {
  const seen = [];
  const srv = http.createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      seen.push({ url: req.url, body: JSON.parse(b || '{}') });
      if (req.url !== '/aruaru_llm.Llm/Ocr') {
        res.statusCode = 404;
        return res.end();
      }
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({ pages: [{ lines: [{ text: 'スキャンした案件: Rust エンジニア募集' }] }] }));
    });
  });
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    const pdf = makeImageOnlyPdf({ kind: 'gray' });
    const text = await extractText('scan.pdf', pdf, (imgs) => ocrImages(base, imgs));
    assert.ok(text.includes('Rust エンジニア募集'));
    assert.strictEqual(seen[0].url, '/aruaru_llm.Llm/Ocr');
    assert.strictEqual(seen[0].body.images_base64.length, 1);
    await assert.rejects(extractText('scan.pdf', pdf), /only images; OCR is needed/);
    await assert.rejects(extractText('scan.pdf', pdf, (imgs) => ocrImages(base + '/nope', imgs)), /OCR failed \(this server has no OCR\)/);
  } finally {
    srv.close();
  }
  await assert.rejects(ocrImages('http://127.0.0.1:1', [{ mime: 'image/png', data: Buffer.from('x') }]), /could not be reached/);
});

// --- プログラマー向けアンケート ---
const sv = require('../out/core/survey');

test('survey: similar names resolve, documents are detected, ambiguous words are not', () => {
  assert.strictEqual(sv.resolveTech('リアクト').id, 'react');
  assert.strictEqual(sv.resolveTech('React.js').id, 'react');
  assert.strictEqual(sv.resolveTech('ｒｅａｃｔ').id, 'react');
  assert.strictEqual(sv.resolveTech('Express.js').id, 'express');
  assert.strictEqual(sv.resolveTech('スプリング ブート').id, 'spring');
  const r = sv.resolveTechList('パイソン、FastAPI, foo');
  assert.deepStrictEqual(r.techs.map((t) => t.id), ['python', 'fastapi']);
  assert.deepStrictEqual(r.unknown, ['foo']);
  const d = sv.detectTechs('必須: TypeScript / React.js(Next.js)、バックエンドは Python と FastAPI、DB は PostgreSQL。');
  for (const id of ['typescript', 'react', 'nextjs', 'python', 'fastapi', 'sql']) assert.ok(d.includes(id), id);
  assert.ok(!d.includes('java'), 'JavaScript-free text has no Java');
  assert.deepStrictEqual(sv.detectTechs('We go to the office and react quickly; no rust on the express train.'), []);
  assert.ok(sv.detectTechs('JavaScript only').includes('javascript') && !sv.detectTechs('JavaScript only').includes('java'));
  assert.ok(sv.detectTechs('Java 17 と Spring Boot').includes('java'));
});

test('survey: level-based instruction and safe parsing', () => {
  const s = sv.newSurvey(['python', 'react'], { python: 'veteran', react: 'novice' }, 'mixed');
  const on = sv.surveyInstruction(s, 'implement', true);
  assert.ok(on.includes('Python: Veteran') && on.includes('React: Absolute beginner'));
  assert.ok(on.includes('very small numbered steps'), 'lowest level drives step size');
  const off = sv.surveyInstruction(s, 'implement', false);
  assert.ok(off.includes('PROJECT STACK') && !off.includes('numbered steps'));
  assert.strictEqual(sv.surveyInstruction(undefined, 'design', true), '');
  assert.deepStrictEqual(sv.parseSurvey(JSON.stringify({ techs: ['go'], levels: { go: 'advanced', x: 'god' } })).levels, { go: 'advanced' });
  assert.strictEqual(sv.parseSurvey('{bad'), undefined);
  assert.deepStrictEqual(sv.LEVELS.map((l) => l.ja), ['超初心者', '初心者', '中級者', '上級者', 'ベテラン']);
});

// --- 無料AIの門(maid-cafe.tokyo のログイン必須の入口、2026-11-27)---
test('aigate: local goes direct, remote goes through the login gate', () => {
  const G = require('../out/core/aigate');
  assert.strictEqual(G.aiMethodUrl(undefined, 'Translate'), 'https://maid-cafe.tokyo/openenglish.AiGate/Translate');
  assert.strictEqual(G.aiMethodUrl('http://localhost:4600/', 'Ocr'), 'http://localhost:4600/aruaru_llm.Llm/Ocr');
  assert.ok(G.isGateUrl('https://maid-cafe.tokyo/openenglish.AiGate/Generate'));
  assert.ok(!G.isGateUrl('http://127.0.0.1:4600/aruaru_llm.Llm/Generate'));
  assert.deepStrictEqual(G.gateLoginUrls('https://h.test/openenglish.AiGate/Ocr'), { requestOtp: 'https://h.test/openenglish.AiGate/RequestOtp', verifyOtp: 'https://h.test/openenglish.AiGate/VerifyOtp' });
  assert.ok(G.busyMessage('30').includes('30 seconds'));
  assert.ok(G.looksLikeEmail('a@b.jp') && !G.looksLikeEmail('nope'));
  assert.ok(explainError(401, '', 'aruaru').includes('Log in'));
  assert.ok(explainError(503, '', 'aruaru').includes('busy'));
});

test('polishTranslation fixes spacing and capitals but not CJK', () => {
  const L = T.findLanguage;
  assert.strictEqual(T.polishTranslation('Willkommen zurück!Was möchten Sie? ich komme.', L('de')), 'Willkommen zurück! Was möchten Sie? Ich komme.');
  assert.strictEqual(T.polishTranslation('欢迎回来!今天', L('zh')), '欢迎回来!今天');
  assert.strictEqual(T.polishTranslation('Bienvenido! ¿qué', L('es')), 'Bienvenido! ¿qué');
});

test('splitSentences splits per sentence and keeps decimals', () => {
  const { splitSentences } = require('../out/core/translate');
  assert.deepEqual(splitSentences('Install it. Run npm test! Version 1.5 is ok?'), ['Install it.', 'Run npm test!', 'Version 1.5 is ok?']);
  assert.deepEqual(splitSentences('サーバーを再起動して。ログを確認して。'), ['サーバーを再起動して。', 'ログを確認して。']);
  assert.deepEqual(splitSentences('no end'), ['no end']);
});

test('docx is read by the Rust (WASM) core', async () => {
  const { extractText } = require('../out/core/extract');
  const bytes = require('node:fs').readFileSync(require('node:path').join(__dirname, 'vscode/fixture/spec.docx'));
  assert.match(await extractText('spec.docx', bytes), /FastAPI/);
  await assert.rejects(extractText('bad.docx', Buffer.from('not a zip')));
});

test('PDF is read by the Rust (WASM) core', async () => {
  const w = require('../wasm/maid_core');
  const bytes = require('node:fs').readFileSync(require('node:path').join(__dirname, 'vscode/fixture/spec.pdf'));
  assert.match(w.pdf_text(bytes), /Rust engineer/);
  assert.throws(() => w.pdf_text(Buffer.from('not a pdf')));
});

test('Japanese PDF: Rust reads it and Kangxi radicals are normalised', () => {
  const { fixCjkRadicals } = require('../out/core/extract');
  const w = require('../wasm/maid_core');
  const t = fixCjkRadicals(w.pdf_text(require('node:fs').readFileSync(require('node:path').join(__dirname, 'vscode/fixture/spec-ja.pdf'))));
  assert.match(t, /案件概要/);
  assert.match(t, /注文システム/);
  assert.strictEqual(fixCjkRadicals('注⽂ ｱ'), '注文 ｱ');
});
