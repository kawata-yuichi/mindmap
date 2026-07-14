# Frontend 開発規約（Next.js / TypeScript）

## ディレクトリ規約（App Router）

- `src/app/` — ルーティング（page.tsx は薄く。データ取得と組み立てのみ）
- `src/features/<feature>/` — 機能単位のコンポーネント・hooks・ロジック
- `src/components/ui/` — 再利用可能な純粋UIパーツ（ドメイン知識を持たない）
- `src/lib/` — APIクライアント等の共通基盤
- `src/types/api/schema.d.ts` — 自動生成型（編集禁止）

## 型とAPI

- `any` 禁止。型は必ず付ける。
- **API型は `just sync-schema` で生成された型のみ使用。手書き禁止。**
- API呼び出しは `src/lib/api-client` の共通クライアント経由。
  共通クライアントは `traceparent` ヘッダを必ず付与する。

## Claude Design からの実装

- UI の正は `docs/design/`（claude.ai/design と同期。作成・同期は `/design`）。
- `docs/design/components/<name>` は `src/components/ui/` に **1対1** で実装する。
- `docs/design/wireframes/` の画面は `/new-page` で実装する。
- 分割基準:
  - 1コンポーネントファイルは **150行以内**。超えたら分割。
  - 2回以上使うパーツは即 `components/ui/` へ共通化。
  - 階層は page（組み立て）→ feature（機能）→ ui（純粋部品）の3層。

## レンダリング戦略（profile.md の宣言で選択）

- `rendering: csr` — クライアント取得中心。認証後アプリ向け。SEO不要が前提。
- `rendering: ssr` — Server Components でデータ取得。初期表示・SEO重視。
- `rendering: ssg_isr` — 静的生成+再検証。コンテンツ中心サイト向け。
- `seo: true` の場合: metadata API で title/OGP を全ページ定義。

## 品質

- ESLint + Prettier（`just lint`）。エラーを残したままのコミット禁止。
- テスト: Vitest（unit/component）+ Playwright（E2E）。詳細は `docs/rules/testing.md`。
