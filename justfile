# ルート共通コマンド。依存は frontend/ に閉じる。

default:
    @just --list

dev:
    cd frontend && npm run dev

test:
    cd frontend && npm test

lint:
    cd frontend && npm run lint

# 画面ワイヤーフレームをブラウザで開く（Claude Design ローカルソース）
wireframe name:
    open docs/design/wireframes/{{name}}.html

# コンポーネントの preview をブラウザで開く（Claude Design ローカルソース）
component name:
    open docs/design/components/{{name}}/index.html

# trace_id で Logs/ を串刺し検索（エラー調査手順: docs/rules/observability.md）
trace id:
    @grep -h "{{id}}" Logs/*.log || echo "trace_id {{id}} は Logs/ に見つかりません"
