# 引き継ぎ: Vercel版 UI磨き込み ＋ 矢印キー操作の見直し

- 日付: 2026-07-15
- 対象ブランチ: **`hackathon-vercel-ui-polish`**（`hackathon-vercel` = PR #11 から分岐・**まだ空コミット**。ここに実装する）
- 前提: Phase 1+2 は **PR #11**（`hackathon-vercel` → `main`, OPEN・CI緑）。`main`/`origin` は未変更。このUI磨き込みは PR #11 とは別コミット群（完了後に #11 へ fold するか別PRにするかはユーザー確認）。

## 環境・進め方
- 起動: `just dev`（= `cd frontend && npm run dev`, http://localhost:3000）。**起動前に stale :3000 を掃除**（`lsof -ti tcp:3000 | xargs kill -9`）— [[e2e-stale-dev-server]] 参照。
- テスト: `cd frontend && npm test`（現在 **148/148 緑**）。lint: `npm run lint`（prettier --check を含む＝コミット前に `npm run format`）。build: `npm run build`。
- フルVitestは高負荷並行で稀に flaky＝[[resource-starvation-flake]]（isolated 再実行で確認）。
- 実機確認はヘッドレス Chromium で可（`node_modules/@playwright/test` の `chromium`）。Playwright Locator の select は **`selectOption`（単数）**。
- 次Next.jsは破壊的変更版（`frontend/AGENTS.md`）。API/ルートは既存 `route.ts` パターンに倣う。
- TDD厳守。純ロジック（selector/store nav/combo整形）はユニット先行。

## テスト安全メモ（既存テストへの影響）
- `layout.test.ts` は `position.x` が number であることのみ検査（座標値は未検査）→ **NODE_W/H/nodesep/ranksep は変更可**。
- `ShortcutsOverlay.test.tsx` は各 `description` の表示のみ検査（combo文字列は未検査）→ **combo表示の整形は自由**。
- `keymap.test.ts` は「Shift+L → arrange」を検査（Task8で追加）→ 維持。矢印キー再設計時は store/selector に**新規テストを追加**。
- `ProjectSidebar.test.tsx` は `＋ 新規` ボタンと項目クリックを検査。削除/リネームは **aria-label 維持**（`${name} を削除` / `${name} をリネーム`）ならアイコン化しても壊れない。
- `MindmapEditor.test.tsx` は capabilities を stub 済み。トーストに閉じるボタン追加は無影響。

---

## やること（8項目）

### 1. ショートカットヒントを右上へ
- `frontend/src/features/shortcuts/ShortcutHint.module.css`: `left: 8px` → `right: 8px`。

### 2. md出力後トーストに「閉じる」ボタン
- 対象: `frontend/src/features/mindmap/MindmapEditor.tsx` の `banner` トースト（`{banner && (<div ... onClick={()=>setBanner(null)}>{banner}</div>)}`, 76-80行付近）。
- flex で `<span>{banner}</span>` ＋ `<button aria-label="閉じる" onClick={()=>setBanner(null)}>✕</button>` に。クリック全体dismissは残してもよいが、✕を明示。
- `frontend/src/features/mindmap/editor-banner.ts` の `bannerStyle` にアクセント左ボーダー（`borderLeft: '4px solid var(--accent)'`）を足すと統一感（AI提案バナーにも波及＝OK）。

### 3. オレンジベースのデザイン統一
- **基準色**: 既存のtodoノード左ボーダー `#f59e0b`（`NodeCard.module.css` .todo）。これが「メイン画面のオレンジ」。
- `frontend/src/app/globals.css` の `:root` にトークン追加（案）:
  - `--accent: #f59e0b;` / `--accent-strong: #ea580c;`（塗り＋白文字用・コントラスト確保） / `--accent-weak: #fff7ed;` / `--accent-border: #fed7aa;` / `--on-accent: #fff;` / `--border: #e5e7eb;` / `--muted: #6b7280;`
- 適用先（CSS Modulesから `var(--accent*)` 参照可）:
  - サイドバー（`ProjectSidebar.module.css`）: `.new`＝オレンジ塗り or アウトライン、`.active`＝`--accent-weak` 背景＋左に `--accent` の帯、`.settings` hover。
  - 設定（`SettingsPanel.module.css`）: `.activeTab`＝`--accent-weak`＋文字 `--accent-strong`、**`.body button { ... }` で3タブ内の全ボタンをオレンジ化**（保存/クリア/＋カテゴリ追加/子/削除/エクスポート/インポート/既定に戻す は現在すべて未装飾）、input/select の focus を `--accent` 枠に。
  - パレット（`CommandPalette.module.css`）: `.active`＝`--accent-weak`。
  - オーバーレイ（`ShortcutsOverlay.module.css`）: `.combo` チップやタイトルにアクセント。
- ダークは現状ほぼ未対応。無理に広げず、まずライトで統一。

### 4. サイドバー開閉
- `frontend/src/features/projects/ProjectSidebar.tsx` に `collapsed` state（`useState(false)`。永続化は任意＝SSR/hydration 回避のため初期false推奨）。
- 展開: ヘッダに閉じるトグル（‹）＋一覧＋＋新規＋⚙設定。折りたたみ: 幅~48pxの細帯＋開くトグル（›）＋アイコンのみの ＋/⚙。
- `.sidebar` に `.collapsed`（width 48px）バリアント追加。デフォルト展開なので `ProjectSidebar.test.tsx` は不変で通る。

### 5. 削除ボタンを Material アイコン（inline SVG）に
- CDNフォント不使用（オフライン/CSP配慮）。**inline SVG**（`fill="currentColor"`）で。リネーム✎も鉛筆SVGにすると統一。
- delete: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>`
- edit: `<path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04c.39-.39.39-1.02 0-1.41l-2.34-2.34a.9959.9959 0 00-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/>`
- 既存の onClick（window.prompt / window.confirm）と **aria-label は維持**（テスト互換）。hoverで delete=赤 / edit=accent。

### 6. 自動整列でノードが被らないように
- 原因: `NodeCard.module.css` の `.card` が `min-width:200px`・**幅/高さ上限なし**で、長文だと横に伸び・複数行で縦に伸び、`layout.ts` の想定サイズ（NODE_W=220/NODE_H=48）を超えて dagre の確保領域と実DOMがズレ→重なる。
- 対応:
  - `NodeCard.module.css`: `.card` を固定 `width: 220px`（`box-sizing:border-box` はグローバル既定なので実寸=220に一致）。ラベル `span` を2行クランプ（`display:-webkit-box; -webkit-line-clamp:2; -webkit-box-orient:vertical; overflow:hidden;`）。編集input(`.input`)は従来どおり。
  - `layout.ts`: `NODE_W=220`（据置・実寸一致）、`NODE_H`≈`58`（2行想定）、`nodesep`≈`28`、`ranksep`≈`90`。これで dagre の確保領域と実寸が一致し重ならない。レイアウトは毎レンダー適用されるので `Shift+L` 以外でも重なり解消。
  - `layout.test.ts` は座標値未検査なので安全。

### 7. ショートカット一覧に Windows/Mac 両方を表記
- `frontend/src/features/shortcuts/ShortcutsOverlay.tsx` に `combo` 整形関数を追加。`Mod` を Mac=`⌘`/Win=`Ctrl`、`Shift`=`⇧`/`Shift`、`Alt`=`⌥`/`Alt`、`ArrowUp/Down/Left/Right`=`↑↓←→`、` `=`Space`、単字は大文字化。Mac表記と Win表記が異なる場合は `⌘K / Ctrl+K` のように併記、同じ（矢印/Enter等）なら1つ。
- `keymap-data.ts` の `combo` は正準表現（`Mod+k` 等）のまま。表示だけ整形。`ShortcutsOverlay.test.tsx` は description 検査なので安全。

### 8. 矢印キー操作の再設計（新規要件）
**現状**（`keymap-data.ts` + `store.ts` navVisible + `selectors.ts`）:
- `ArrowUp/Down` = `nav-up/down` = `navVisible(∓1)`＝`visibleNodeIds`（**深さ優先の平坦順**：親→子→次兄弟…）を上下。
- `ArrowLeft` = `nav-parent`（親へ）、`ArrowRight` = `nav-child`（第一子へ/折り畳み時は展開）。
- `Alt+Arrow` = move-up/down（兄弟内並べ替え）・outdent/indent。`Space` = toggle-collapse。`Shift+Up/Down` = extend-up/down（複数選択拡張）。

**要望（あるべき挙動）**:
- **上下**: 同一階層（兄弟）を移動し、端まで行ったら**別の親ノード配下の同階層ノードへも移動**（＝同じ深さのノードを連続的に上下）。→ 深さ優先の navVisible から「同一深さ順次移動」へ変更。
  - 実装案: selector に「同じ深さのノードを可視ツリー順に並べた配列」を作る（例 `nodesAtDepth(doc, depth)` or `sameLevelOrder`）、または getNext/PrevSibling で端に来たら隣接親の子（同深さ）へ回り込む関数を追加。store の `navUp/navDown` を差し替え。**新規ユニットテスト必須**。
- **左右**: 親子間のみ（兄弟移動しない）。→ 現状の nav-parent/nav-child が既に合致＝**変更不要**（確認のこと）。
- **Shift+左右**: 選択ノード以下を折りたたみ/展開。→ `Shift+ArrowLeft`=折りたたみ、`Shift+ArrowRight`=展開（or トグル）。store に `collapse/expand`（or 既存 `toggleCollapse` を方向付き）を用意し keymap 追加。`Shift+Up/Down`（extend-selection）とは別キーなので併存可。

**要確認の曖昧点（次セッションで詰める）**:
- 上下の「別の親へ回り込む」正確な順序（同深さの可視順で良いか／視覚的な縦位置か）。
- `Shift+左右` は 折りたたみ/展開の2キー分離か 1キートグルか。
- `Space`(toggle) と `Shift+Up/Down`(extend) を残すか。
- `keymap.test.ts` に矢印再割当のテストを追加、`store.test.ts` に新 nav の振る舞いテストを追加。

---

## 完了後
- `cd frontend && npm test` 緑・`npm run format`＋`npm run lint` 緑・`npm run build` 緑・ヘッドレス実機スモークで各項目を目視相当確認。
- ユーザーに見せて、UI磨き込みを **PR #11 に fold** するか **別PR** にするか確認。
- `.superpowers/sdd/progress.md` と project-state メモリを更新。
