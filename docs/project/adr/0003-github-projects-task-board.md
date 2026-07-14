# ADR 0003: タスク管理に GitHub Projects を使う

- ステータス: 承認済み
- 日付: 2026-07-09

## 文脈

タスクの進捗が Issue のオープン/クローズだけだと「今どの段階か」が見えない。
プロジェクト開始の最初期から、可視化されたボードで状態管理したい。

## 決定

タスク管理を**3層**にする。

- **ROADMAP.md** — フェーズ地図（人間管理・git）。
- **GitHub Projects（v2）** — Issue の作業ボード。全 Issue を作成時にボードへ追加し、
  Status（Todo / In Progress / Done）で進捗管理する。
- **CURRENT_TASK.md** — AI が今見ている1タスク（gitignore・使い捨て）。

ボードは**既存の org プロジェクトを登録して使う**（`ROADMAP.md` の「プロジェクトボード」節に
`owner/repo`・`project_owner`・`project_number`・`project_url` を記録）。`/kickoff` で登録し、
`/todo` が Issue 作成 → ボード追加 → Status 遷移 → クローズを担う。

## 結果

- 開始初日から進捗が可視化される。
- 前提: `gh` CLI の Projects スコープ（`gh auth refresh -s project`）。
- Projects の組み込みワークフロー（Auto-add / Item closed → Done）を有効化すると手数が減る。
- 各層の役割が異なるため併存させる（ボード＝ポートフォリオ可視化、CURRENT_TASK＝AIの集中）。
