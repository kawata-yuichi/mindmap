# ADR 0005: Issue の3階層管理（Phase 親 → タスク → 実行）

- ステータス: 承認済み（ADR 0003 を拡張）
- 日付: 2026-07-12

## 文脈

ADR 0003 でボード管理を導入したが、Issue が平坦だと「フェーズ全体がどこまで進んだか」
「タスクの中のどのステップまで終わったか」が GitHub 側から見えない。
別プロジェクトのボード運用（Phase 親 → sub-issues）を参考に、階層化して進捗を可視化する。

## 決定

GitHub の **sub-issues** 機能で Issue を3階層にする。

| 階層 | label | 対応するもの | close 条件 |
|---|---|---|---|
| Phase 親Issue | `phase` | ROADMAP の Phase | 配下のタスクがすべて closed |
| タスク sub-issue | `task` | Phase 内の1項目 | 配下の実行 sub-issue がすべて closed（PR マージ） |
| 実行 sub-issue | `todo` | タスクの実装ステップ | 該当ステップの完了 |

- **ボードに載せるのは Phase 親とタスク**。実行 sub-issue は親タスクの進捗バー（n/m）で見る。
- `CURRENT_TASK.md` は**タスク単位**で転記し、**実装ステップ＝実行 sub-issue（1対1）**。
  ステップの `[x]` と実行 sub-issue の close を対応させる。
- **ブランチ / PR はタスク単位**（`feat/<タスクissue番号>-<説明>`）。
- Phase 親 Issue の番号は ROADMAP.md の Phase 見出しに記録する。
- 初期作成（Phase 0/1 の親 + タスク）は `/kickoff` が行い、実行 sub-issue への分解は
  各タスク着手時に `/todo` が行う。
- sub-issues API が使えない環境では、親 Issue 本文のタスクリスト（`- [ ] #N`）で代替する。

## 結果

- Phase 親の進捗バーでフェーズ進捗、タスクの進捗バーでステップ進捗が GitHub 上で見える。
- close の伝播規則（下から上へ）で進捗が自動的に集約される。
- 既存ワークフロー（CURRENT_TASK・ブランチ命名・/todo）は粒度の対応関係を明確化しただけで不変。
