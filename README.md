# Livy
## 授業用バックエンド（No.22 / No.24）

Python 3.10 以上。Windows の PowerShell では次で起動できます。

```powershell
py -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe run_livy.py
```

ブラウザで http://127.0.0.1:8000/ を開きます。生徒と先生を別々に登録し、別ブラウザプロファイルでログインすると、**SOS投稿 → 案件検索 → 先生が入札 → 生徒が採用 → 仮払い → 承認または返金**を試せます。契約を作っただけでは支払いません。全て模擬で、Stripe・クレジットカード情報・実際の資金移動はありません。

- 学校課題用のローカル構成です。データは `instance/livy.sqlite3` に保存されます。業務データを入れたり、開発サーバーを公開したりしないでください。
- パスワードはハッシュ化します。起動ごとにログインセッションを無効にする設計です。継続が必要な開発環境では `LIVY_SECRET_KEY` を環境変数で設定します。リポジトリには秘密鍵・実データを入れません。
- トップの検索・アカウント等から動く画面に接続します。既存画面の試作表示、通知・通話・納品、アカウント認証メール、本番決済は対象外です。
- DB・決済の仕様と試験コマンドは [backend/README.md](backend/README.md) を参照してください。
