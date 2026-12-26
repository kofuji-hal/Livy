# Livy バックエンド

No.22：依頼を登録し、キーワード・カテゴリ・予算で検索。依頼者のみが入札前に編集できる。先生のみ入札可能。
No.24：依頼者が入札を採用すると一依頼一契約を作成し、他の入札は落選。契約金額は採用入札から取得する。模擬決済は未払い→仮払い→承認または模擬返金。

依頼の 01～05、入札の 01～04、利用者種別 01/02 はコード一覧表に準拠。契約は採用した入札 ID を保持し、別の依頼の入札は関連付けできない。決済は整数円と複数状態を使い、資料の不整合（文字列の金額、真偽値の状態、決済方法 ID の型）を本番仕様として確定しない。手数料・実決済事業者連携は未実装。

## API

- `GET /api/categories`、`GET /api/requests`：公開の募集中一覧。検索キーは `q/category_id/min_budget/max_budget/page/limit`。ログイン後は `mine=1` で自分の依頼（`status` 指定可）。
- `POST /api/requests`：`title, tag, detail, budget, deadline, category_id`。納期はタイムゾーン付き ISO 8601。 `GET/PATCH /api/requests/{id}` で詳細・編集。
- `GET/POST /api/requests/{id}/bids`：入札一覧／入札（`amount`、整数円）。`POST /api/requests/{id}/accept`：採用（`bid_id`）。`POST /api/requests/{id}/cancel`：募集取消。
- `GET /api/contracts/{id}`：契約詳細。仮払い・承認・返金は `POST /api/contracts/{id}/demo/{hold,release,refund}`（空 JSON）。模擬決済の金額をクライアントから変更することはできない。
- アカウント作成とログインはブラウザのフォーム（`/signup` と `/login`）。書き込み API はセッション Cookie に加え、ログイン後 `GET /api/session` で取得した値を `X-CSRF-Token` に指定する。

## 確認

MySQL上にテスト用データベースを作成・削除できる利用者を用意し、接続情報を設定してから実行する。

```powershell
$env:LIVY_TEST_MYSQL_HOST = "127.0.0.1"
$env:LIVY_TEST_MYSQL_PORT = "3306"
$env:LIVY_TEST_MYSQL_USER = "root"
$env:LIVY_TEST_MYSQL_PASSWORD = "MySQLのパスワード"
python -m unittest discover -v
```

各テストは `livy_test_` で始まる一時MySQLデータベースを作成し、終了時に削除する。登録・ログイン・権限・フォーム投稿・検索・入札・採用の競合と二重処理防止・仮払い、承認、返金を確認し、既存のアプリ用データベースや実際の決済には触れない。
