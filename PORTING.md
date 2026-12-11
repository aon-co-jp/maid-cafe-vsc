# maid-cafe-vsc(CLAUDE.md)
- 目的: 色つき範囲指定 + 複数AI + maid-cafe.tokyo の質問・教室を持つ VS Code 拡張。`open-vsc-claude`(スタック選択+Claude生成)の機能は今後ここへ統合する。
- 純粋な部品は `src/core/`(VS Code に依存しない)。`npm test` で `tsc` と `node --test` が走る。
- 守ること: 新しい REST を作らない(aruaru-llm は版なしの Connect `/aruaru_llm.Llm/Generate`)。秘密は書かない(各社の鍵は SecretStorage)。有料AIは利用者が自分で契約し、運営は課金を扱わない。実測してから「完了」と書く。
- 未確認: 実 VS Code での起動、各社の実 API、aruaru-llm の応答形式。
- 再開: README の「足りない機能の候補」を上から。Node.js は VS Code 拡張に必要なため例外として使う。
# maid-cafe-vsc (CLAUDE.md, English)
Purpose, rules and open items as above: pure logic lives in `src/core/`; no new REST (versionless Connect only); no secrets in files (provider keys in SecretStorage); paid AI is the user's own contract; verify before saying done. Unverified: real VS Code run, real provider APIs, the aruaru-llm response shape.

## 2026-11-27 実VS Code試験・aruaru応答形式・会話/修正機能 / Real VS Code test, aruaru response shape, chat and fix
### 日本語
- 実VS Code(`@vscode/test-electron`)で拡張を読み込み、色つけ→保存→質問→続き→修正適用の2件が成功(`npm run test:vscode`、疑似aruaruサーバー使用、音なし)。単体8件成功。
- aruaru-llm はソースで `{prompt,max_new_tokens<=128,tenant}` → `{completion,engine,disclosure}` を確認し `parseResponse` を修正。公開URLへの実呼び出しは maid-cafe.tokyo が両経路404、aruaru.tokyoは405で**未確認**(本番ホスト確定待ち。版なし移行は別作業)。
- 追加: 会話履歴(`core/chat.ts`)、説明/修正/テスト作成と古い提案を拒む差分適用(`core/actions.ts`)。open-vsc-claude 統合は README に計画を記載(コード移植は未)。
### English
- Real VS Code (`@vscode/test-electron`) loads the extension; colour → save → ask → follow-up → fix-apply (2 tests) pass (`npm run test:vscode`, mock aruaru server, no sound). 8 unit tests pass.
- From the aruaru-llm source: `{prompt,max_new_tokens<=128,tenant}` → `{completion,engine,disclosure}`; `parseResponse` fixed. A live call to a public URL is **unverified**: maid-cafe.tokyo returns 404 on both paths, aruaru.tokyo 405 (waiting for the production host; the versionless migration is separate work).
- Added: conversation history (`core/chat.ts`), explain/fix/test and diff-apply that refuses stale proposals (`core/actions.ts`). The open-vsc-claude integration plan is in the README (no code moved yet).

## 2026-11-27(2) arurau紹介・案件取り込み・学習モード / arurau link, job import, learning mode
### 日本語
- `https://audiocafe.tokyo/aruaru` は curl で 200(案件・求人マッチング)。依頼の `/arurau` も 200 だが全ページ共通の言語選択ページだったので `/aruaru` を採用(綴りの確認をお願いします)。コマンドと設定 `maidCafe.arurauPageUrl` を追加。
- 追加: `core/project.ts`(個人情報の伏せ字・URL検査・HTML→テキスト・段階と学習モード)、コマンド `project.import` / `project.step`、設定 `redactPersonal` / `learningMode`。保存先 `.maid-cafe/projects/<名前>/`。URLは貼られたものを確認後1回だけ。pdf/docx・ドラッグ&ドロップは未対応。
- 試験: 単体9件、実VS Code4件が成功(疑似サーバー、音なし)。各社の実APIは未確認のまま。
### English
- `https://audiocafe.tokyo/aruaru` returns 200 by curl (job/project matching). The requested `/arurau` also returns 200 but is the site-wide language-selection page, so `/aruaru` is used (please confirm the spelling). Added the command and setting `maidCafe.arurauPageUrl`.
- Added: `core/project.ts` (personal-data masking, URL checks, HTML→text, stages and learning mode), commands `project.import` / `project.step`, settings `redactPersonal` / `learningMode`. Saved in `.maid-cafe/projects/<name>/`. A URL is fetched once after confirmation. pdf/docx and drag-and-drop are not supported yet.
- Tests: 9 unit + 4 real-VS-Code tests pass (mock server, no sound). Real provider APIs remain unverified.

## 2026-11-27(3) メイドカフェ英会話・第3言語の翻訳 / Maid-cafe English and third-language translation
### 日本語
- 追加: `core/translate.ts`(約40言語、コードを訳さない翻訳、翻訳要求の形、出来の悪さ判定、メイド英会話の指示と返答の分解)、コマンド `selectThirdLanguage` / `translateSelection` / `englishCafe` / `englishCafe.reset`、設定 `thirdLanguage` / `translateFallbackProvider` / `englishLevel`。
- 既存資産: aruaru-llm の `Translate`(`{text,target_lang(ISO),source_lang,tenant}` → `{translation,engine,disclosure}`)と `tools/translate-worker`(M2M100 418M + CTranslate2)を再利用(自作せず)。M2M100 は HuggingFace のモデルカードで license=mit を確認。**NLLB(CC-BY-NC)は使わない**。
- 試験: 単体10件、実VS Code5件(3回連続成功)。試験が前回の残りで狂う不具合(作業フォルダ・設定の持ち越し)を、毎回一時フォルダにして直した。未確認: 公開された aruaru-llm / 各社の実APIでの翻訳(疑似サーバーのみ)。
### English
- Added: `core/translate.ts` (about 40 languages, code-preserving translation, request shapes, poor-output check, maid English prompt and reply parsing), commands `selectThirdLanguage` / `translateSelection` / `englishCafe` / `englishCafe.reset`, settings `thirdLanguage` / `translateFallbackProvider` / `englishLevel`.
- Reused assets: aruaru-llm's `Translate` (`{text,target_lang(ISO),source_lang,tenant}` → `{translation,engine,disclosure}`) and `tools/translate-worker` (M2M100 418M + CTranslate2), nothing rebuilt. M2M100 license=mit confirmed on the HuggingFace model card. **NLLB (CC-BY-NC) is not used.**
- Tests: 10 unit + 5 real-VS-Code (3 passes in a row). Fixed a test flake caused by leftover workspace/settings by using a fresh temp dir per run. Unverified: translation through a public aruaru-llm or the real provider APIs (mock server only).

## 2026-11-27(4) pdf/docx・設計の連鎖試験・ガイド・日本語画面 / pdf/docx, chain test, walkthrough, nls
### 日本語
- 追加: `core/extract.ts`(md/txt/docx=mammoth/pdf=pdf-parse)。**実VS Codeで pdf.js が拡張ホスト内で失敗**したため、PDF は別の Node プロセス(`core/pdfChild.ts`、`ELECTRON_RUN_AS_NODE`)で読む方式に変更して直した。取り込み後の 要件→設計→タスク の連鎖(各段階が前の成果物と全資料を見る)を実試験。
- 修正: 回答パネルが操作中のエディターのフォーカスを奪い、直後の Fix が空振りする不具合(実VS Code試験のちらつきで発見)→ `preserveFocus`。
- 追加: 初回ガイド(walkthrough)、`package.nls.json` / `package.nls.ja.json`、翻訳の「文字体系チェック」。試験: 単体12件、実VS Code5件(3回連続成功)。
- 未了は README「未確認・未実施・未了」に一覧化。
### English
- Added `core/extract.ts` (md/txt, docx via mammoth, pdf via pdf-parse). **pdf.js failed inside the real VS Code extension host**, so PDFs are read in a separate Node process (`core/pdfChild.ts`, `ELECTRON_RUN_AS_NODE`) — fixed. The requirements → design → tasks chain after import (each step sees the previous output and all sources) is tested in real VS Code.
- Fixed: the answer panel stole focus from the editor so a following Fix did nothing (found as a flaky real-VS-Code test) → `preserveFocus`.
- Added: first-run walkthrough, `package.nls.json` / `package.nls.ja.json`, a writing-system check for translations. Tests: 12 unit, 5 real VS Code (3 passes in a row).
- Remaining work is listed in the README ("Unverified / not done").

## Versionless API の方針 / Versionless API policy (2026-11-25)
**日本語**: このリポジトリのAPIは **Versionless**(URL・パッケージ名に `v1` 等を付けず、互換性を壊さず足すだけで進化させる)。欄は足すだけ・足す欄は省略可能・知らない欄は無視・名前変更は新名を足して旧を非推奨に(期限は既定で6か月以上、使用0を確認してから削除)・enumは未知の値を許容・安全上の緊急修正は例外。既存の `.v1` は呼び出し側を壊さないよう当面残し、版なしの別名を追加して段階的に畳む。詳細・出典は [`runo/API-POLICY.md`](https://github.com/aon-co-jp/runo/blob/main/API-POLICY.md) 末尾。適用はこれから順に行う。
**English**: This repository's APIs are **Versionless**: no `v1` in URLs or package names; evolve by adding only, without breaking compatibility. Only add fields, new fields are optional, ignore unknown fields, rename by adding the new name and deprecating the old (default deadline 6 months or more, remove only after confirming zero use), tolerate unknown enum values, emergency security fixes are the exception. Existing `.v1` names stay for now so callers do not break; a versionless alias is added and `.v1` is retired in stages. Details and sources: the end of [`runo/API-POLICY.md`](https://github.com/aon-co-jp/runo/blob/main/API-POLICY.md). Rollout is step by step.

## API 方針: REST 全廃・gRPC / Connect へ
**日本語**: このリポジトリでは **REST API を新規に作らない**。ブラウザ・`curl` から呼ぶ API は **Connect の単純呼び出し**(`POST /<パッケージ>.<Service>/<Method>`、`content-type: application/json`)、サービス間は **gRPC / gRPC-web**。GraphQL は読み取り専用。既存の REST は触るときに移し、移したら旧経路は消す。JSON は RJSON(`from_str_secure` / `parse_secure`)で読む。例外は相手の規格が形を決めるもの(ACME、OAuth/OIDC のコールバック、第三者の Webhook、ヘルスチェック、静的ファイル、OTLP)のみ。迷ったら Connect。正本は [`runo/API-POLICY.md`](https://github.com/aon-co-jp/runo/blob/main/API-POLICY.md)。
**English**: This repository **does not add new REST APIs**. APIs called from browsers or `curl` use **Connect unary calls** (`POST /<package>.<Service>/<Method>`, `content-type: application/json`); service-to-service calls use **gRPC / gRPC-web**. GraphQL is read-only. Existing REST is migrated when touched and the old route is removed. Read JSON with RJSON (`from_str_secure` / `parse_secure`). Exceptions are only shapes dictated by someone else's standard (ACME, OAuth/OIDC callbacks, third-party webhooks, health checks, static files, OTLP). When in doubt, use Connect. Source of truth: the link above.

## 完成まで作り切る方針 / Finish everything policy (2026-11-27)
**日本語**: 全リポジトリで、**未確認は自動で確認し、未実施は実施し、未了は完成させる**(確認を求めず進める)。使用頻度が低いと判断される機能や、**1から作り直す大規模開発になる内容でも、やめずに最後まで開発・TEST・DEBUGする**(別の方式で済ませない、後回しにしない)。進め方: 調査(英語・日本語の検索とGitHub) → 設計 → 実装 → 実機/実データで確認 → 失敗は原因を直して再試験 → README・CLAUDE・PORTING・POLICY を日英で更新 → push。「できた」と書くのは実測した範囲だけ、確認できなかった所は「未確認」と正直に書く。例外(確認を取る): 元に戻せない削除、秘密の公開、所有者の認証・決済・実機操作が要るもの、利用者のシステム設定の変更。
**English**: In every repository, **verify what is unverified, do what is not yet done, and finish what is unfinished** automatically, without asking. Even features that look rarely used, or work that means **a large rewrite from scratch, are developed, tested and debugged to the end** (no substituting another approach, no postponing). Method: research (English and Japanese search plus GitHub) -> design -> implement -> verify on real devices or data -> fix causes and retest on failure -> update README, CLAUDE, PORTING and POLICY in Japanese and English -> push. Write "done" only for what was measured, and say "unverified" honestly for the rest. Exceptions that still need confirmation: irreversible deletions, publishing secrets, anything needing the owner's authentication, payment or real-device actions, and changes to the user's system settings.

## 2026-11-27(5) 0.2.0 の .vsix・配備・翻訳測定の結果 / 0.2.0 vsix, deployment, translation measurement result
### 日本語
- `package.json` を 0.2.0 にし、`@vscode/vsce package` で .vsix を作成(約10MB、SHA-256 `50c7a61b…49b0`)。展開して PDF/docx 読み込みを確認。サーバー(conoha)の `/var/www/maid-cafe-download/vsc/` に置き、旧 0.1.0 と旧 index.html は `vsc-backup/` に退避。ダウンロードのハッシュ一致を確認。紹介ページを 0.2.0 に更新。GitHub Release は未作成(公開操作のため本人確認待ち)。
- 翻訳の実測は環境の制約(torch 変換不可)でできず、未測定と明記。
### English
- Bumped to 0.2.0 and built the .vsix with `@vscode/vsce package` (about 10 MB, SHA-256 `50c7a61b…49b0`); verified PDF/docx reading from the unpacked package. Placed in `/var/www/maid-cafe-download/vsc/` on conoha; the old 0.1.0 and old index.html moved to `vsc-backup/`. The downloaded hash matches. The intro page now says 0.2.0. No GitHub Release yet (public action; waiting for the user's confirmation).
- Real translation measurement was not possible (no torch conversion environment); recorded as unmeasured.

## 2026-11-27(6) 雇用形態の推定・URLの再確認 / Engagement type, URL recheck
### 日本語
- 取り込んだ案件資料の先頭に、雇用形態(フリーランス・派遣・社員、本文の語から推定、複数可・不明は unknown)と取り込み元を記録する見出しを付けるようにした(`core/project.ts` の `classifyEngagement`/`importHeader`)。単体13件・実VS Code5件が成功。
- URL再確認(2026-11-27): `https://audiocafe.tokyo/aruaru` は200「aruaru | ITエンジニア案件・求人マッチング」、依頼の `/arurau` は200だが全体共通の言語選択ページ。正しいURLは `/aruaru`(設定済み)。
- 4機能(第3言語つき英会話と翻訳=版なし Connect `aruaru_llm.Llm/Translate`、arurau紹介、案件の取り込み、学びながら設計→開発→DEBUG)は既に実装済みで、今回は実VS Code試験で動作を再確認した。**未確認**: 公開 aruaru-llm への実呼び出しと翻訳品質、各社の実API。
### English
- Imported job material now starts with a header recording the engagement type (freelance / dispatch / employee, guessed from the text, several allowed, otherwise unknown) and the source (`classifyEngagement` / `importHeader` in `core/project.ts`). 13 unit and 5 real VS Code tests pass.
- URL recheck (2026-11-27): `https://audiocafe.tokyo/aruaru` returns 200 with the job-matching title; the requested `/arurau` returns 200 but is the site-wide language picker. The correct URL `/aruaru` is configured.
- All four features (third-language English chat and translation via versionless Connect `aruaru_llm.Llm/Translate`, the arurau intro, job import, learn-while-you-design/build/debug) already existed; this round re-verified them in real VS Code. **Unverified**: live calls to a public aruaru-llm and translation quality, real provider APIs.

## 2026-11-27 ドラッグ&ドロップ取り込みと画像だけのPDFのOCR / Drag-and-drop import and OCR for image-only PDFs
**日本語**
- **ドラッグ&ドロップ**: エクスプローラーに「メイドカフェ: 案件資料をここへドロップ」ビューを追加(VS Code のエクスプローラーや OS からのファイルを受ける)。コマンド「案件資料をドラッグ&ドロップで取り込む」で開く Webview にファイルを落としても取り込める(md・txt・docx・pdf、複数可、未対応形式は警告して飛ばす)。取り込み先は今の案件(無ければ名前を聞く)。
- **画像だけのPDFのOCR**: PDF から文字が取れないとき、埋め込み画像(JPEG、または 8bit の Gray/RGB の Flate 画像を PNG にしたもの、最大16ページ)を取り出し、aruaru-llm の版なし Connect `POST /aruaru_llm.Llm/Ocr` に送る(新しいRESTは作らない、`x-tenant: maid-cafe-vsc`)。届かない・404・503 のときは理由と「`maidCafe.aruaruUrl` を確認するか文章を貼り付けて」と表示する。
- **試験(実測)**: `npm test` 17件成功(画像抽出・PNG・要求形・疑似サーバーでのOCR成功/404/接続不可)。`npm run test:vscode` 6件成功(実VS Code 1.148.0: uri-list のドロップ、Webview のファイルのドロップ、画像だけのPDFのOCR、ドロップ用Webviewが開くこと)。
- **未確認・制限(正直に)**: マウスでの実際のドラッグ操作は自動試験で再現できず未確認(処理は同じ関数を通している)。**本番の `https://maid-cafe.tokyo/aruaru_llm.Llm/Ocr` は 2026-11-27 時点で 404**(OCR未公開)なので、既定設定ではOCRはエラー表示になる。OCRを提供する aruaru-llm を `maidCafe.aruaruUrl` に指す必要がある。本物の OCR エンジンでの読み取りは未確認(疑似サーバーのみ)。PDF を描画して画像化する機能は無いので、JPEG/Flate 以外の画像(JBIG2・CCITT・JPX 等)のスキャンPDFは読めない。

**English**
- **Drag and drop**: a "Maid Cafe: Drop job files" view in the Explorer accepts files from the VS Code explorer or the OS; the command "Drop job files (drag & drop import)" opens a webview drop zone (md, txt, docx, pdf; several at once; unsupported types are skipped with a warning). Files go to the current project (asks for a name if none).
- **OCR for image-only PDFs**: when a PDF yields no text, its embedded images (JPEG, or 8-bit Gray/RGB Flate images re-encoded as PNG; up to 16 pages) are sent to aruaru-llm's versionless Connect `POST /aruaru_llm.Llm/Ocr` (no new REST; `x-tenant: maid-cafe-vsc`). Unreachable, 404 or 503 show the reason and "check `maidCafe.aruaruUrl` or paste the text".
- **Tests (measured)**: `npm test` 17 pass; `npm run test:vscode` 6 pass in real VS Code 1.148.0 (uri-list drop, webview file drop, OCR of an image-only PDF, drop webview opens).
- **Unverified / limits**: a real mouse drag is not reproduced by automated tests. **Production `https://maid-cafe.tokyo/aruaru_llm.Llm/Ocr` returns 404 as of 2026-11-27**, so with default settings OCR shows the error; point `maidCafe.aruaruUrl` at an aruaru-llm that serves OCR. Real OCR-engine output is unverified (mock server only). There is no PDF rasterizer, so scans using JBIG2, CCITT, JPX etc. cannot be read.

## 2026-11-27 プログラマー向けアンケート / Programmer survey
**日本語**
- コマンド「プログラマー向けアンケート」: 取り込んだ資料(仕様書・設計書・URL・貼り付けた本文)から、案件で使う言語・フレームワークを自動で判定し、選択画面で印を付けて出す(31種類)。資料が無くても、マウスで選ぶか、類似語で入力できる(例「リアクト」「React.js」「ｒｅａｃｔ」→ React、「パイソン」→ Python)。go・rust・react などの一般の英単語は、大文字で始まるときだけ技術名とみなす。
- 言語・フレームワークごとにレベルを選ぶ: 超初心者・初心者・中級者・上級者・ベテラン。結果は案件フォルダーの `survey.json` に保存し、次回は前回のレベルを初期値として使う。
- 要件→設計→タスク→実装→レビュー→DEBUG の各段階で、保存した技術とレベルを AI への指示に加える。学習モードが有効なら、一番低いレベルに合わせて説明の詳しさ・手順の細かさ・最後の課題を変える(超初心者=用語をすべて説明し1動作ずつの手順+小さな課題、ベテラン=気づきにくい危険だけ指摘+任意の挑戦課題)。新しい REST は作っていない(AI 呼び出しは既存の版なし Connect)。
- 試験(実測): `npm test` 19件成功(類似語の解決・資料からの判定・一般語を誤判定しないこと・レベル別の指示・保存形式)。`npm run test:vscode` 7件成功(実 VS Code: 類似語入力→保存→次回の再利用→設計段階の指示に反映)。
- 未確認: 選択画面をマウスで操作する流れ(試験は引数で指定)。実際の AI がレベルに応じて説明を変えるかの品質(疑似サーバーでは指示が送られることだけ確認)。

**English**
- Command "Programmer survey": detects the job's languages and frameworks (31 entries) from imported documents (specs, designs, URLs, pasted text) and pre-checks them in a picker. Without documents, pick with the mouse or type a similar name (e.g. "リアクト", "React.js", full-width "ｒｅａｃｔ" -> React). Common English words such as go, rust, react only count when capitalized.
- Choose a level per technology: absolute beginner, beginner, intermediate, advanced, veteran. Saved to `survey.json` in the project folder; next time the previous levels are the defaults.
- Every step (requirements, design, tasks, implement, review, debug) adds the saved stack and levels to the AI instruction; with learning mode on, the lowest level sets how detailed the explanation, how small the steps and what the closing practice task is. No new REST (AI calls stay on the existing versionless Connect).
- Tests (measured): `npm test` 19 pass; `npm run test:vscode` 7 pass in real VS Code (similar-name input, save, reuse, design prompt adapts).
- Unverified: the mouse-driven picker flow (tests pass arguments), and whether a real AI actually adapts its answers (the mock only confirms the instruction is sent).

## 2026-11-27 無料AI(aruaru-llm)の実測 / Free AI (aruaru-llm) measured
**日本語**: 既定の接続先 `https://maid-cafe.tokyo` へ版なし Connect の `Translate`・`Generate`・`Ocr` を1回ずつ送ると、すべて **404**(約0.2秒)。原因: 前面の open-web-server の `maid-cafe.tokyo` は open-english(8104)などへ振り分けており、aruaru-llm(127.0.0.1:4600)へ転送する経路が無い(aruaru-llm は外部に公開されていない)。VPS内から 4600 へ直接1回ずつ呼ぶと、Translate は200だが**翻訳ワーカー(M2M100)未設定のためGPT-2で代用され、訳にならない**(ja→en 31秒、en→ja 11秒・en→fr 11秒、いずれも英語の無関係な文)、Generate は200・6秒で事実と違う文。**OCR**: aruaru-llm のソースに版なし `Ocr` 経路はあり、4600 では空の本文に400(経路は存在)。本番の404は OCR が無いのではなく、maid-cafe.tokyo が aruaru-llm を転送していないため。本番の入れ替え・転送設定の追加はしていない(要判断)。**拡張の修正**: aruaru の404で設定 `maidCafe.aruaruUrl` の変更か鍵つきAIへの切替を案内、GPT-2代用の応答(`engine` に gpt2)は訳として採用せず鍵つきAIへ回す。テスト19件成功。
**English**: Calling versionless Connect `Translate`, `Generate` and `Ocr` once each on the default `https://maid-cafe.tokyo` returns **404** (about 0.2 s). Cause: the front open-web-server routes `maid-cafe.tokyo` to open-english (8104) and others, with no route to aruaru-llm (127.0.0.1:4600, not public). Called directly on the VPS, Translate returns 200 but **falls back to GPT-2 because no M2M100 translate worker is configured, so output is not a translation** (ja→en 31 s, en→ja and en→fr 11 s, unrelated English text); Generate returns 200 in 6 s with an inaccurate answer. **OCR**: aruaru-llm has the versionless `Ocr` route (400 on an empty body at 4600); production's 404 is because maid-cafe.tokyo does not forward to aruaru-llm, not a missing OCR. No production change was made (needs a decision). **Extension fix**: on an aruaru 404 it tells the user to set `maidCafe.aruaruUrl` or use a keyed AI; GPT-2 fallback replies (`engine` contains gpt2) are not accepted as translations and go to the keyed AI. 19 tests pass.

## 2026-11-27 無料AIのログイン(メールのワンタイムパスワード) / Free AI login (e-mail one-time code)
**日本語**: 既定の `https://maid-cafe.tokyo` では、無料AI(翻訳・回答・OCR)はログイン必須の門 `/openenglish.AiGate/<Method>` を通る(`src/core/aigate.ts`)。初回や期限切れ(401)のときは、メールアドレス入力→届いたコード入力の画面が出て、トークンは VS Code の SecretStorage に保存、同じ要求を1回だけやり直す。混雑(503)のときは Retry-After の秒数を添えて案内する。コマンド「Maid Cafe: 無料AIにログイン/ログアウト」。手元の aruaru-llm(localhost / 127.0.0.1)は従来どおり直接 `/aruaru_llm.Llm/*` を呼ぶ。試験: 単体20件・VS Code 結合7件成功、本番へ未ログインで送ると401を実測。**実メールでのログインの通しは未確認**(サーバー側の門は open-english の記録を参照)。
**English**: With the default `https://maid-cafe.tokyo`, the free AI (translate, answer, OCR) goes through the login gate `/openenglish.AiGate/<Method>` (`src/core/aigate.ts`). On first use or expiry (401) you are asked for your e-mail and then the code that arrives; the token is kept in VS Code SecretStorage and the request is retried once. When the server is busy (503) a message shows the Retry-After wait. Commands: "Maid Cafe: Log in to / Log out of the free AI". A local aruaru-llm (localhost / 127.0.0.1) is still called directly at `/aruaru_llm.Llm/*`. Tests: 20 unit and 7 VS Code integration tests pass; an unauthenticated request to production returns 401 (measured). **A full login with a real e-mail is unverified** (the server gate is documented in open-english).

## 2026-11-29 翻訳品質の実測 / Translation quality measured
### 日本語
- WSL(CTranslate2 + M2M100 418M int8、測定専用)で、日→英と英→19言語の短文3つを訳して目視評価し、README に言語別の表を載せた。1回目は終端記号 `</s>` の付け忘れで無効、直して再測定。主要言語は日常文で実用、**弱い言語はベンガル・スワヒリ・タミル、西**。短文のみ・目視評価で、長文と数値評価は未実施。
- 追加: `polishTranslation`(「!」後の空白抜け・文頭の小文字を直す後処理、CJK/タイ等は対象外)、単体21件成功。
- GitHub Release は引き続きユーザー本人の確認待ち(未作成)。
### English
- Measured with CTranslate2 + M2M100 418M int8 in WSL (measurement only): three short sentences, Japanese→English and English→19 languages, visually judged; a per-language table is in the README. The first run was invalid (missing `</s>`), redone. Major languages are usable for everyday sentences; **weak: Bengali, Swahili, Tamil, Spanish**. Short sentences and visual judgment only; long text and numeric scores are not done.
- Added `polishTranslation` (fixes a missing space after "!" and lowercase sentence starts; skipped for CJK/Thai etc.); 21 unit tests pass.
- The GitHub Release is still waiting for the user's own confirmation (not created).

## 2026-11-29(2) 長文の翻訳を追加測定 / Longer-text translation check
- 英→9言語で3文(約300字)を測定(1.9〜4.1秒)。中・独・仏は良好、技術用語の誤訳(依存症・移動・migogoro)が主な弱点。README に追記。文ごとの分割訳は未実装・未測定。
- Measured a 3-sentence (~300 chars) text from English into 9 languages (1.9–4.1 s). Chinese, German and French are good; technical-term errors are the main weakness. Added to the README. Sentence-wise splitting is neither implemented nor measured.

## 2026-11-30 Release v0.2.0・文ごとの分割訳 / Release v0.2.0 and sentence-wise translation
### 日本語
- ユーザー本人の指示で GitHub Release v0.2.0 を作成(https://github.com/aon-co-jp/maid-cafe-vsc/releases/tag/v0.2.0 、.vsix の SHA-256 先頭 `50c7a61b4709253f` が配備済みと一致)。
- 追加: `splitSentences`、無料AI(aruaru)の翻訳は1文ずつ訳して連結(有料AIは従来どおり一括)。単体22件成功。**分割で長文の質が上がるかは未測定**(WSL に前回のモデルが無く再測定できず)。
- 未了: 本番 aruaru-llm の翻訳ワーカー設定(サーバー側の変更で、運営の判断が必要)、各社の実API確認(利用者の鍵が必要)、本物のAIでの学習モードの質。
### English
- Created GitHub Release v0.2.0 at the user's own instruction (hash prefix matches the deployed vsix).
- Added `splitSentences`; the free AI (aruaru) translates sentence by sentence and joins (paid providers unchanged). 22 unit tests pass. **Whether splitting improves long text is unmeasured** (the earlier model is gone from WSL).
- Still open: production aruaru-llm translate worker (server-side change needing the operator's decision), real provider APIs (need the user's keys), learning-mode quality with a real AI.

## 2026-11-30(2) 分割訳の実測(WSL) / Sentence-splitting measured (WSL)
### 日本語
- WSL(Python 3.14、pip を get-pip で `--target` に導入、ctranslate2 4.9.1、変換済み M2M100 418M = michaelfeil/ct2fast-m2m100_418M、license=mit)で、長文3文(約300字)を英→9言語に「一括」と「1文ずつ」で訳して比較した(速度は同程度の3〜7秒、目視評価)。
- **分割のほうが良かった点**: 日本語は一括だと最後の文の意味が逆(「ログのエラーを読む前にコードを変更します」)になったが、分割では「変更する前に…読んでください」と正しくなった。韓国語は一括だと「。」の後の空白が抜け、スワヒリ語は一括で最後の文が崩れた。西語は分割で命令形が揃った。独・仏・ヒンディー語は同程度。
- **分割でも残る欠点**: 技術用語の誤訳(日: dependencies→「依存症」、log→「ロゴ」、韓: migrations→「이민(移民)」、スワヒリ: uhamiaji(移住))。分割は意味の取り違えを減らすが、用語の問題は直らない。重要な訳は `maidCafe.translateFallbackProvider` を使う。
- 3文×9言語の目視評価のみ(数値評価なし)。
### English
- In WSL (Python 3.14, pip bootstrapped with get-pip into `--target`, ctranslate2 4.9.1, converted M2M100 418M = michaelfeil/ct2fast-m2m100_418M, license mit) the 3-sentence (~300 chars) text was translated English→9 languages whole vs sentence by sentence (similar speed, 3–7 s; visual judgment).
- **Splitting helped**: Japanese whole-text reversed the last sentence's meaning ("change the code before reading the log"); split was correct. Korean whole-text lost spaces after periods; Swahili whole-text broke the last sentence; Spanish imperatives became consistent. German, French, Hindi were about equal.
- **Still wrong with splitting**: technical terms (ja: dependencies→"addiction", log→"logo"; ko: migrations→"immigration"; sw: "migration of people"). Splitting reduces meaning mix-ups but does not fix terminology; use `maidCafe.translateFallbackProvider` for important text.
- Visual check on 3 sentences × 9 languages only; no numeric score.

## 2026-12-01 Rust 化の着手(docx 抽出) / Rust port started (docx extraction)
### 日本語
- 目的: 脆弱性修正が頻繁に入る npm 依存(mammoth、pdf-parse に同梱の古い pdf.js)を減らすため、拡張の純粋な部品を Rust にする。**VS Code 拡張は実行側が JS なので、Rust は WASM にして呼ぶ方式**。RPoem/RPoRea は Web サーバーの枠組みで拡張には使わない(不要)。
- 実測: `rust/`(crate `maid_core`、zip + quick-xml、unsafe なし)に `docx_to_text` を実装。`cargo test` 2件成功(非zipを拒否、実 spec.docx から本文を取得)。npm audit は現状 0 件。
- **未完**: ① WASM ビルドは成功したが `wasm-bindgen` の出力が失敗(バージョン不一致の警告)、② `extract.ts` を mammoth から WASM へ切り替える作業と実 VS Code 試験、③ PDF の Rust 化(lopdf 等)、④ 他の core の移植。ループは期限(11-30 22:45)を過ぎたため停止。「Rust 化した」とはまだ言えない(docx の関数のみ、拡張へは未接続)。
### English
- Goal: cut npm dependencies that need frequent security fixes (mammoth, the old pdf.js bundled in pdf-parse) by moving pure parts to Rust. **The extension host runs JS, so Rust is compiled to WASM and called from JS.** RPoem/RPoRea are web-server frameworks and are not needed for an extension.
- Measured: `rust/` (crate `maid_core`, zip + quick-xml, no unsafe) has `docx_to_text`; 2 `cargo test` pass (rejects non-zip, reads the real spec.docx). npm audit currently reports 0.
- **Not done**: (1) the WASM build succeeded but `wasm-bindgen` output failed (version-mismatch warning), (2) switching `extract.ts` from mammoth to WASM plus a real VS Code test, (3) PDF in Rust (lopdf etc.), (4) porting the rest of core. The loop stopped after its deadline (11-30 22:45). It is not yet fair to say "ported to Rust": only the docx function exists and it is not wired into the extension.

## 2026-12-12 docx 読み取りを Rust(WASM)へ・0.2.1 / docx reading moved to Rust (WASM), 0.2.1
### 日本語
- `extract.ts` の docx を mammoth から Rust crate `maid_core`(`rust/`、WASM、`wasm/` に生成物をコミット)へ切り替え、mammoth を依存から外した。wasm-bindgen の失敗は crate 側を `=0.2.126`(CLI と同じ)に固定して解消。
- `cargo audit` が quick-xml 0.36.2 に高(RUSTSEC-2026-0194/0195、メモリ枯渇)を報告 → 0.41 へ上げ、新 API(実体参照は別イベント)に合わせ、`&amp; &lt; &#x…;` を保つ試験を追加。再監査で脆弱性なし(出力に警告のみ)。
- 実測: `cargo test` 3件、`npm test` 23件(Rust 経由の docx 読み込みと不正入力の拒否を含む)、実 VS Code 7件が成功。.vsix 0.2.1(8.78MB、SHA-256 `873408295f79d0d5…ef94ab`)を作成。
- 未完: PDF の Rust 化(pdf-parse は残る)、他の core の移植、WASM を使う .vsix を実際にインストールしての確認(試験は開発版の読み込みのみ)。
### English
- docx in `extract.ts` now uses the Rust crate `maid_core` (`rust/`, WASM; generated files committed under `wasm/`) instead of mammoth, which is removed. The wasm-bindgen failure was fixed by pinning the crate to `=0.2.126` (same as the CLI).
- `cargo audit` flagged quick-xml 0.36.2 (RUSTSEC-2026-0194/0195, memory exhaustion) → upgraded to 0.41 and adapted to its new API (entity references arrive as separate events), with a test keeping `&amp; &lt; &#x…;`. Re-audit: no vulnerabilities.
- Measured: `cargo test` 3, `npm test` 23 (including docx via Rust and rejecting bad input), real VS Code 7 all pass. Built .vsix 0.2.1 (8.78 MB, SHA-256 `873408295f79d0d5…ef94ab`).
- Not done: PDF in Rust (pdf-parse remains), porting the rest of core, and installing the 0.2.1 .vsix to confirm WASM loads there (tests load the dev build only).

### 再開メッセージ(引っ越し用) / Resume message
- 日本語: maid-cafe-vsc は 0.2.1(docx=Rust WASM)まで push 済み。次は ①PDF を Rust(lopdf 等)へ、②.vsix をインストールして WASM 読み込み確認、③他の core の移植。ビルド: `cd rust && cargo build --release --target wasm32-unknown-unknown && wasm-bindgen --target nodejs --out-dir ../wasm target/wasm32-unknown-unknown/release/maid_core.wasm`。cargo は `~/.cargo/bin`。VPS は ssh Host `conoha` の `/var/www/maid-cafe-download/vsc/`。GitHub Release は v0.2.0 のみ(0.2.1 は未作成=本人確認が必要)。
- English: maid-cafe-vsc is pushed through 0.2.1 (docx via Rust WASM). Next: (1) PDF in Rust (lopdf etc.), (2) install the .vsix and confirm WASM loads, (3) port the rest of core. Build: see command above; cargo lives in `~/.cargo/bin`. VPS: ssh Host `conoha`, `/var/www/maid-cafe-download/vsc/`. Only Release v0.2.0 exists (0.2.1 needs the owner's confirmation).

## 2026-12-12(2) .vsix 0.2.1 の展開後の読み込み確認 / Packaged 0.2.1 verified
- 日本語: 0.2.1 の .vsix を展開し、その `out/core/extract.js` から Node で docx(Rust WASM)と PDF(pdf-parse の子プロセス)を読んだ。docx は本文が取れ、PDF も取れた(実測)。これで「.vsix 内で WASM が読めるか」は確認済み。残り: 実際に VS Code へインストールしての操作、PDF の Rust 化、他の core の移植。
- English: Unpacked the 0.2.1 .vsix and ran its `out/core/extract.js` in Node: docx (Rust WASM) and PDF (pdf-parse child process) both extract text (measured). So WASM loading inside the packaged .vsix is confirmed. Remaining: installing it in VS Code and using it, PDF in Rust, porting the rest of core.
- 再開 / Resume: next = PDF in Rust (lopdf etc.) behind the same `extractText` API; keep OCR image extraction (`core/ocr.ts`) in TS until ported.

## 2026-12-12(3) PDF も Rust(WASM)で先に読む・0.2.2 / PDF now read by Rust (WASM) first, 0.2.2
- 日本語: crate に `pdf_to_text`(pdf-extract 0.12、WASM)を追加。`extractText` は PDF をまず Rust で読み、失敗または空なら従来の pdf-parse(別プロセス)、それでも空なら OCR の順。実測: 実 spec.pdf の本文取得、壊れた入力4種(非PDF・半分に切断・空・バイト破損)は例外で拒否され、その後も同じモジュールが正常に動く。`cargo audit`: 脆弱性なし(ttf-parser が「メンテ終了」の警告1件のみ)。`npm test` 24件、実 VS Code 7件、`cargo test` 成功。.vsix 0.2.2 の SHA-256 先頭 `33df92020a612d57`。
- **未確認・制限**: 日本語など CJK フォントの PDF での読み取り品質(試験用 PDF は英語のみ)、Rust が読めなかった場合の pdf-parse は依存に残っている(CJK で問題なしと確認できたら外す)。
- English: Added `pdf_to_text` (pdf-extract 0.12, WASM). `extractText` reads PDFs with Rust first, then falls back to pdf-parse (child process) if it fails or is empty, then OCR. Measured: the real spec.pdf is read; four broken inputs (non-PDF, truncated, empty, corrupted bytes) are rejected with exceptions and the module keeps working afterwards. `cargo audit`: no vulnerabilities (one "unmaintained" warning for ttf-parser). 24 `npm test`, 7 real VS Code, `cargo test` pass. .vsix 0.2.2 SHA-256 prefix `33df92020a612d57`.
- **Unverified / limits**: reading quality on CJK-font PDFs (the fixture is English only); pdf-parse stays as a fallback dependency (remove it once CJK is confirmed fine).
- 再開 / Resume: next = confirm CJK PDF quality (need a Japanese PDF), then drop pdf-parse; then port other core pieces (project.ts redaction, translate.ts) to Rust.

## 2026-12-12(4) 日本語 PDF の実測・康熙部首の補正・0.2.3 / Japanese PDF measured, Kangxi radical fix, 0.2.3
- 日本語: Edge の headless 印刷で日本語 PDF(`test/vscode/fixture/spec-ja.pdf`)を作り、Rust(pdf-extract)と pdf-parse を比較した。Rust は日本語を読めたが、**「注文」が「注⽂」(康熙部首 U+2F42)になる**差があった(pdf-parse は正しい)。`fixCjkRadicals`(U+2E80–2FDF だけ NFKC)で直し、単体試験を追加。`npm test` 25件、実 VS Code 7件成功。0.2.3 の .vsix SHA-256 先頭 `683a2fbb9a9c5cd2`。
- **未確認・制限**: 日本語 PDF は1件(Chrome 生成・Meiryo)のみで、他の作成元(Word 出力、縦書き、埋め込みフォントの特殊なもの)は未確認。そのため pdf-parse は予備として残す。
- English: Built a Japanese PDF (`test/vscode/fixture/spec-ja.pdf`) with Edge headless print and compared Rust (pdf-extract) with pdf-parse. Rust reads Japanese, but **"注文" came out as "注⽂" (Kangxi radical U+2F42)**; pdf-parse was correct. `fixCjkRadicals` (NFKC only for U+2E80–2FDF) fixes it, with a unit test. 25 `npm test` and 7 real VS Code pass. 0.2.3 .vsix SHA-256 prefix `683a2fbb9a9c5cd2`.
- **Unverified / limits**: only one Japanese PDF (Chrome-made, Meiryo); other producers (Word export, vertical text, unusual embedded fonts) are unchecked, so pdf-parse stays as a fallback.
- 再開 / Resume: collect more PDFs (Word/LibreOffice-made) and compare Rust vs pdf-parse; then drop pdf-parse; then port redaction (`project.ts`) and `translate.ts` helpers to Rust.
