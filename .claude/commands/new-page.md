# /new-page — 新規フロント画面追加

引数: $ARGUMENTS（例: 「日報一覧画面」）

## 前提（必読）

- `docs/rules/frontend.md`（3層構造・150行ルール・レンダリング戦略）
- `docs/project/profile.md`（rendering / seo の宣言）

## 手順

1. `docs/design/wireframes/` に対応するワイヤーフレームがあるか確認。
   無ければ先に `/diagram` でワイヤーフレームを作成し、ユーザーの承認を得る。
2. ルーティング: `src/app/<path>/page.tsx` を作成（薄く保つ）。
3. 機能実装: `src/features/<feature>/` にコンポーネント・hooks を実装。
   API アクセスは生成型 + 共通クライアントのみ。
4. 再利用パーツが出たら即 `src/components/ui/` へ切り出す（150行ルール）。
5. `seo: true` の場合は metadata（title/OGP）を定義する。
6. テスト（component + 必要なら E2E）を書き、`just test` を通す。
