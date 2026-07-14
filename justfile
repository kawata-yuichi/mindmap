# ルート共通コマンド。言語別の依存はルートに置かず frontend/ backend/ に閉じる。

default:
    @just --list

# frontend / backend を同時起動（各ログを Logs/ にも書き出す: docs/rules/observability.md）
dev:
    #!/usr/bin/env bash
    set -euo pipefail
    mkdir -p Logs
    trap 'kill 0' EXIT
    (cd backend && uv run python manage.py runserver) 2>&1 | tee -a Logs/backend.log &
    (cd frontend && npm run dev) 2>&1 | tee -a Logs/frontend.log &
    wait

# OpenAPI スキーマ再生成 → TS 型生成（スキーマ駆動の核）
sync-schema:
    cd backend && uv run python manage.py spectacular --file ../openapi/schema.yaml
    cd frontend && npx openapi-typescript ../openapi/schema.yaml -o src/types/api/schema.d.ts

# 全テスト
test:
    cd backend && uv run pytest
    cd frontend && npm test

# Lint / Format
lint:
    cd backend && uv run ruff check . && uv run ruff format --check .
    cd frontend && npx eslint . && npx prettier --check .

# 画面ワイヤーフレームをブラウザで開く（Claude Design ローカルソース）
wireframe name:
    open docs/design/wireframes/{{name}}.html

# コンポーネントの preview をブラウザで開く（Claude Design ローカルソース）
component name:
    open docs/design/components/{{name}}/index.html

# シードデータ投入（fixtures は backend/<app>/fixtures/ に置く: docs/rules/database.md）
seed:
    cd backend && uv run python manage.py loaddata initial

# trace_id で Logs/ を串刺し検索（エラー調査手順: docs/rules/observability.md）
trace id:
    @grep -h "{{id}}" Logs/*.log || echo "trace_id {{id}} は Logs/ に見つかりません"
