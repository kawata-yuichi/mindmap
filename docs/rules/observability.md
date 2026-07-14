# 可観測性規約（ログ + エラー切り分け）

## 相関ID（トレース）

- **W3C Trace Context（`traceparent` ヘッダ）** を採用（将来の OpenTelemetry 移行に無改修で対応）。
- フロントの共通APIクライアントが付与 → Next.js サーバで**検証または再生成**
  （クライアント生成値は偽装・重複があり得るため信頼しない）→ Django へ伝播。
- 全ログ・全エラーレスポンスに `trace_id` を必ず含める。

## 構造化ログ

- 形式: **JSON・標準出力**（backend: structlog / frontend: pino 等）。
- 必須フィールド: `timestamp` / `level` / `trace_id` / `event` / `message`。
- 個人情報・シークレットのログ出力禁止（security.md）。

## ローカル開発のログファイル（Logs/）

- `just dev` が各プロセスの標準出力を tee でルートの `Logs/` に書き出す
  （`Logs/backend.log`・`Logs/frontend.log`。gitignore 対象）。
- **アプリ側にファイルハンドラは持たせない**。本番・CI は従来どおり標準出力のみ
  （collector が収集）。この節はローカル開発の調査用途に限る。
- ブラウザ側のログはファイル化しない。エラー時に `trace_id` を画面表示し、
  サーバ側ログ（Logs/）と突合する。

## ログレベル運用

| レベル | 意味 | 例 |
|---|---|---|
| ERROR | 要対応。アラート対象 | 未捕捉例外・外部API連続失敗 |
| WARN | 劣化。傾向監視 | リトライ発生・遅延超過 |
| INFO | 業務イベント | ログイン・日報提出 |
| DEBUG | 開発時のみ | 変数ダンプ |

## エラー分類（コード起因かインフラ起因かの切り分け）

共通エラーJSONの `error_type` で機械的に分類する:

| error_type | 判定基準 | 一次対応 |
|---|---|---|
| `application` | 4xx・ビジネス例外・バリデーション | コードを疑う |
| `infrastructure` | 5xx・タイムアウト・DB接続断・OOM | 環境/リソースを疑う |
| `external` | 外部API障害・依存先エラー | 依存先のステータスを確認 |

## ヘルスチェック

- `/healthz`（liveness: プロセス生存）・`/readyz`（readiness: DB等への疎通込み）を実装。
- 障害時はまず `/readyz` を叩き「アプリは生きているか」を確定させてから調査する。

## エラー調査の手順

1. エラーレスポンスまたは画面から `trace_id` を取得。
2. `just trace <trace_id>`（= `grep -h <trace_id> Logs/*.log`）で全ログ（FE/BE）を串刺し検索。
3. `error_type` と最初に失敗したコンポーネントで原因層を特定。

## エラートラッキング

- Sentry（等）にスタックトレースを送信。`trace_id` をタグに付与しログと相互参照可能にする。
