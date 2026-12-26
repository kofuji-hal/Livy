# Livy

## （No.22 / No.23 / No.24）

Python 3.10 以上と MySQL が必要です。最初に MySQL でアプリ用データベースと利用者を作成します。

```sql
CREATE DATABASE livy CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER 'livy'@'localhost' IDENTIFIED BY '開発用パスワード';
GRANT ALL PRIVILEGES ON livy.* TO 'livy'@'localhost';
```

Windows の PowerShell では接続情報を環境変数に設定して起動します。

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
$env:LIVY_MYSQL_HOST = "127.0.0.1"
$env:LIVY_MYSQL_PORT = "3306"
$env:LIVY_MYSQL_USER = "livy"
$env:LIVY_MYSQL_PASSWORD = "開発用パスワード"
$env:LIVY_MYSQL_DATABASE = "livy"
.\.venv\Scripts\python.exe run_livy.py
```

ブラウザで http://127.0.0.1:8000/ を開きます。生徒と先生を別々に登録し、別ブラウザプロファイルでログインすると、**SOS投稿 → 案件検索 → 先生が入札 → 締切で自動落札 → 仮払い → 承認または返金**を試せます。契約を作っただけでは支払いません。全て模擬で、Stripe・クレジットカード情報・実際の資金移動はありません。

- 学校課題用のローカル構成です。データはMySQLの `livy` データベースに保存されます。業務データを入れたり、開発サーバーを公開したりしないでください。
- パスワードはハッシュ化します。起動ごとにログインセッションを無効にする設計です。継続が必要な開発環境では `LIVY_SECRET_KEY` を環境変数で設定します。リポジトリには秘密鍵・実データを入れません。
- トップの検索・アカウント等から動く画面に接続します。既存画面の試作表示、通知・通話・納品、アカウント認証メール、本番決済は対象外です。
- DB・決済の仕様と試験コマンドは [backend/README.md](backend/README.md) を参照してください。

### 投稿本文と期限付きの入札

- 投稿・編集の本文に、100文字などの文字数上限はありません。本文は必須です。サーバー保護のため投稿・編集リクエスト全体に 2 MiB のサイズ上限があります。
- 新しいSOS投稿では、納期とは別に入札締切（日本時間）を指定します。受付中は入札一覧が約1秒間隔で更新されます。最安値を優先し、同額なら先着順です。
- 締切後は自動で契約を1件作ります。入札がなければ契約を作らず募集終了になります。サーバー停止中に締切を過ぎた場合は再起動後に処理します。
- 既存の入札締切がない依頼は、従来どおり手動採用です。締切を付けない既存APIのクライアントも従来どおりです。契約と決済の模擬動作は維持しています。
