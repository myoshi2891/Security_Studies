# Git・GitHub セキュリティ実践ガイド（初学者向けステップバイステップ）

- **情報の基準日**: 2026年12月28日
- **対象読者**: `git add`、`commit`、`push` は使ったことがあるが、セキュリティ設定はこれからの方
- **出典の表記**: 本文の `[S1]` などは、末尾の[参考文献](#参考文献)の番号です
- **注意**: GitHubの画面名、機能の提供プラン、ツールのバージョンは変わります。設定の前に公式ドキュメントも確認してください

## 目次

1. [全体像：どこを守るのか](#第1章-全体像どこを守るのか)
2. [Step 1：アカウントを守る](#第2章-step-1アカウントを守る)
3. [Step 2：認証情報を安全に扱う](#第3章-step-2認証情報を安全に扱う)
4. [Step 3：手元のGitを守る](#第4章-step-3手元のgitを守る)
5. [Step 4：秘密情報をコミットしない](#第5章-step-4秘密情報をコミットしない)
6. [Step 5：漏れたときの対応](#第6章-step-5漏れたときの対応)
7. [Step 6：コミットに署名する](#第7章-step-6コミットに署名する)
8. [Step 7：リポジトリを守る](#第8章-step-7リポジトリを守る)
9. [Step 8：GitHub Actionsを守る](#第9章-step-8github-actionsを守る)
10. [Step 9：依存関係とリリースを守る](#第10章-step-9依存関係とリリースを守る)
11. [Step 10：開発端末とAIエージェントを守る](#第11章-step-10開発端末とaiエージェントを守る)
12. [2025年から2026年の事例に学ぶ](#第12章-2025年から2026年の事例に学ぶ)
13. [総合チェックリスト](#第13章-総合チェックリスト)
14. [参考文献](#参考文献)

---

## 第1章 全体像：どこを守るのか

💡 この章では、Git・GitHubで狙われる場所を整理します。先に地図を持つと、後の各手順が何を防ぐのかが分かります。

Git（ギット＝変更履歴を記録する道具）とGitHub（ギットハブ＝その履歴を置いて共同作業するサービス）は、家にたとえると次のようになります。

| 家のたとえ | Git・GitHubでの対応 | 主な脅威 |
|---|---|---|
| 住人の身分証 | GitHubアカウント | フィッシング（偽サイトで認証情報を盗む手口） |
| 家の鍵 | SSH鍵、トークン | 端末からの盗難、貼り付けミス |
| 作業机 | 手元のPCとGit | 悪意あるリポジトリ、古いGitの脆弱性 |
| 郵便物 | コミット、プッシュ | 秘密情報の混入 |
| 玄関のルール | ブランチ保護 | レビューなしの変更、履歴の上書き |
| 全自動の工場 | GitHub Actions | 外部のコードが秘密情報付きで実行される |
| 仕入れ先 | ライブラリ、外部Action | サプライチェーン攻撃（部品に毒を混ぜる攻撃） |

次の図は、コードが手元から公開されるまでの流れと、各段階で置く守りを表します。上から下へ読んでください。

```mermaid
flowchart TD
    A["開発者のアカウント"] --> B["開発端末の鍵とトークン"]
    B --> C["ローカルリポジトリ"]
    C --> D{"秘密情報が混ざっていないか"}
    D -->|"混ざっている"| E["コミットを止めて修正"]
    E --> C
    D -->|"問題なし"| F["GitHubへプッシュ"]
    F --> G["ブランチ保護とレビュー"]
    G --> H["GitHub Actionsで検査とビルド"]
    H --> I["リリースと配布"]
```

各ノードの意味は次のとおりです。

- 「開発者のアカウント」: パスキーと2要素認証で守ります（Step 1）
- 「開発端末の鍵とトークン」: 期限と権限を絞ります（Step 2、Step 10）
- 「ローカルリポジトリ」: Gitを更新し、危険な設定を避けます（Step 3）
- ひし形の判定: コミット前とプッシュ時に秘密情報を検査します（Step 4）
- 「ブランチ保護とレビュー」: 1人の操作だけで本番に届かないようにします（Step 7）
- 「GitHub Actionsで検査とビルド」: 外部コードと秘密情報を分離します（Step 8）
- 「リリースと配布」: 依存関係と公開手順を守ります（Step 9）

### 主な原因は限られている

Go言語の暗号ライブラリなどを保守する **Filippo Valsorda** 氏は、2024年から2025年のOSS侵害事例を調査し、根本原因の中心を「フィッシング」「管理権限の引き渡し」「危険なGitHub Actionsトリガー」の3つにまとめました [S1]。全部を一度に直せなくても、この3つから始める根拠になります。

📖 このセクションで登場した用語

- リポジトリ：ファイルと変更履歴をまとめた保管場所
- コミット：変更内容を1つの記録として保存する操作
- プッシュ：手元の記録をサーバーへ送る操作
- OSS：ソースコードが公開され、誰でも利用できるソフトウェア

---

## 第2章 Step 1：アカウントを守る

💡 この章では、GitHubアカウントの乗っ取り対策を説明します。アカウントを奪われると、後の設定をすべて解除されるため、最初に行います。

### 2.1 パスキーを登録する

理由は、パスキー（指紋認証や端末のPINで使う、パスワードの代わりの鍵）が正しいサイトでしか動作せず、偽サイトに入力させる手口が通じにくいためです。Valsorda氏も、フィッシングに耐性のある認証を必須の対策に挙げています [S1]。

| 手順 | 操作 |
|---|---|
| 1 | GitHubの **Settings → Password and authentication** を開く |
| 2 | **Passkeys** でパスキーを追加する |
| 3 | 予備として、2つ目のパスキーかセキュリティキーを登録する |
| 4 | リカバリーコードを、パスワード管理ツールなどの安全な場所に保管する |

### 2.2 弱い認証手段の扱いを知る

| 認証手段 | フィッシング耐性 | 補足 |
|---|---|---|
| パスキー、セキュリティキー | 高い | 普段のログインはこれを使う |
| 認証アプリの6桁コード | 低い | 偽サイトに入力すると中継される |
| SMSの認証コード | 低い | 電話番号の乗っ取りにも弱い |

GitHubでは、フィッシング耐性のある手段と併せて、耐性の低い2要素認証も登録が必要になる場合があります [S1]。そのため「コードを入力する画面が出たら、URLを必ず確認する」という習慣も持ちましょう。

### 2.3 定期的に確認するもの

| 確認する場所 | 見るポイント |
|---|---|
| Settings → Sessions | 知らない端末がないか |
| Settings → SSH and GPG keys | 使っていない鍵がないか |
| Settings → Applications | 不要な連携アプリがないか |
| Settings → Security log | 身に覚えのない操作がないか |

📖 このセクションで登場した用語

- 2要素認証（2FA）：2種類の証拠で本人確認する方式
- リカバリーコード：認証端末を失ったときに使う非常用の文字列
- セキュリティキー：USBやNFCで使う認証専用の小型機器

---

## 第3章 Step 2：認証情報を安全に扱う

💡 この章では、Gitが使うSSH鍵とトークンの作り方を説明します。「鍵は盗まれることがある」という前提で、被害を小さくする設定にします。

### 3.1 方式を選ぶ

| 方式 | 向いている場面 | 守り方 |
|---|---|---|
| SSH鍵 | 毎日の開発 | パスフレーズを必ず設定する |
| FIDO対応SSH鍵 | 重要なリポジトリの担当者 | 秘密鍵がセキュリティキーから出ない |
| HTTPSと認証ヘルパー | 社内ネットワークでSSHが使えない場合 | OSの安全な保管庫を使う |
| 細粒度トークン | スクリプトやAPI | 対象リポジトリ、権限、期限を絞る |

### 3.2 SSH鍵を作る

パスフレーズ（鍵ファイル自体を開くための合言葉）を付ける理由は、鍵ファイルをコピーされても、すぐには使われないようにするためです。

```bash
# ed25519 は短く安全性の高い方式なので、迷ったらこれを選ぶ
# -C は「どの端末の鍵か」を後で見分けるためのメモ
ssh-keygen -t ed25519 -C "my-laptop-2026"

# セキュリティキーを持っている場合はこちら
# 秘密鍵が機器の外に出ないため、端末が感染しても鍵を持ち出せない
ssh-keygen -t ed25519-sk -C "my-security-key"

# パスフレーズを毎回入力せずに済むよう、ssh-agentに一時的に預ける
# ed25519-sk で作った場合、既定のファイル名は id_ed25519_sk なので、以降のパスも読み替える
ssh-add ~/.ssh/id_ed25519
# ssh-add ~/.ssh/id_ed25519_sk

# 公開鍵（.pub）を表示してGitHubに登録する
# 拡張子のない秘密鍵は、誰にも渡してはいけない
cat ~/.ssh/id_ed25519.pub
# cat ~/.ssh/id_ed25519_sk.pub
```

初回接続で表示されるサーバーの指紋（fingerprint）は、GitHub公式ドキュメント「GitHub's SSH key fingerprints」の値と照合してください [S2]。理由は、偽サーバーへの接続を防ぐためです。

### 3.3 HTTPSを使う場合

先に、トークンを平文で保存する `git-credential-store` が設定されていないか確認します。理由は、Gitが全スコープ（system、global、localという設定の適用範囲）のヘルパーすべてにトークンを渡すためです。`manager` を追加しても、`git-credential-store` を動かす設定が1つでも残っていれば、平文での保存が続きます。

設定の値は `store` だけとは限りません。次の形は、どれも `git-credential-store` を動かします。

| 値の形 | 例 |
|---|---|
| 短い名前 | `store`、`store --file=保存先` |
| 絶対パス | `/usr/lib/git-core/git-credential-store` |
| `!` で始まるコマンド | `!git credential-store` |

```bash
# 設定済みのヘルパーを、適用範囲と設定ファイルの場所付きで表示する。対象のリポジトリの一番上のフォルダで実行する
git config --show-scope --show-origin --get-all credential.helper

# 特定のURLだけに設定されたヘルパーは上のコマンドに出ないため、こちらも確認する
git config --show-scope --show-origin --get-regexp '^credential\..*\.helper$'

# 上の表の形に当てはまる値が表示された場合だけ、1行ずつ取り除く。適用範囲がsystem、global、localのどれでも、方法は同じ
# --file には「file:」の後ろに表示された場所を、最後の引用符の中には表示された値を、そのまま書く。systemのファイルの変更には管理者権限が必要
# --fixed-value は、値を正規表現ではなく文字どおりに比べる指定。「.」や「+」などの記号をエスケープせずに済み、別のヘルパーを巻き込まない
git config --file ~/.gitconfig --fixed-value --unset-all credential.helper 'store'

# URL別の設定は、credential.helper の部分も、表示された名前に替える
# git config --file ~/.gitconfig --fixed-value --unset-all credential.https://github.com.helper '/usr/lib/git-core/git-credential-store'

# 最初の2つのコマンドをもう一度実行し、表の形に当てはまる値が残っていないことを確認する

# Git Credential Manager を別途導入しておくと、OSの保管庫にトークンを保存できる（Windows/macOSは既定でOSの保管庫を使うが、Linuxには既定の保存先がないため下の追加設定が必要）
# 今のヘルパーを調べ、manager がない場合だけ追加する。--add は、cache などの既存のヘルパーを残すために付ける
git config --get-all credential.helper | grep -q manager || git config --global --add credential.helper manager

# 値が空のヘルパーは、それより前に読まれたヘルパーをすべて取り消す。リポジトリの設定に空の値があると、global の manager は使われない
# 最後の空の値より後ろに manager がない場合だけ、このリポジトリの設定にも追加する
git config --get-all credential.helper | awk '/^$/ {ok=0} /manager/ {ok=1} END {exit !ok}' || git config --local --add credential.helper manager

# URL別の設定に空の値がある場合も、そのURLでは、それより前に読まれた manager が取り消される。上の2つのコマンドは credential.helper しか調べないため、これを見つけられない
# github.com で使われるヘルパーを読み込み順に調べ、最後の空の値より後ろに1つもない場合だけ、同じURLに manager を追加する
# gh auth setup-git は、空の値のすぐ後ろに gh のヘルパーを設定する。この場合は gh が使われるため、何も追加されない
# 最初の確認で、ほかのURLにも空の値が表示された場合は、2か所のURLをそのURLに替えて、もう一度実行する
git config --get-regexp '^credential\.(https://github\.com\.)?helper$' | awk 'NF==1 {ok=0; next} {ok=1} END {exit !ok}' || git config --local --add credential.https://github.com.helper manager

# Linuxの場合のみ：GCMには既定の保存先がないため、安全な保存先を明示的に設定する（例：Secret Service）
# git config --global credential.credentialStore secretservice

# 次の設定は使わない。トークンが平文のファイルに残るため
# git config --global credential.helper store

# 次の書き方も使わない。URLに入れたトークンは設定ファイルや履歴に残るため
# git clone https://TOKEN@github.com/owner/repo.git

# 現在の接続先URLにトークンが混ざっていないか確認する
git remote -v
```

**Linuxで Git Credential Manager（GCM）を使う場合の追加設定**：Linuxでは `credential.helper` に `manager` を指定しただけでは既定の保存先が決まりません。GCM公式の `credstores.md` の制約に従い、`credential.credentialStore`（または環境変数 `GCM_CREDENTIAL_STORE`）で安全な保存先を明示的に設定してください。

- **Secret Service（`secretservice`）**：デスクトップ環境向けの推奨設定です。`libsecret`、稼働中の D-Bus セッションバス、および freedesktop.org Secret Service API のプロバイダー（GNOME Keyring や KWallet など）が必要です。キーリングの作成やロック解除には原則 GUI が必要なため、GUI のない SSH やヘッドレス環境では、ログイン時に解除済みのキーリングとセッションバスに接続できない限り使えません。
- **GUI がない環境での代替**：`gpg`（`gpg`・`pass`・GPG鍵ペアが必要。ファイルを暗号化して保存）や `cache`（メモリ上に一時保持）を使います。`plaintext` は平文ファイルに保存するため使いません。

最後に、偽の認証情報を保存させて、平文のファイルに書かれないことを確かめます。

```bash
# 対象のリポジトリ内で実行する。実在しないユーザー名を使い、本物の認証情報を上書きしないようにする
# URL別の設定があった場合は、URLごとに、host をそのホスト名（ポート番号があれば、それも含む）に替えて、もう一度確かめる
# URLにパスも含まれる場合は、host の後ろに path も足す。足さないと、そのURLのヘルパーが呼ばれず、確認にならない。最後の reject の行も同じように替える
# 例：https://github.com/OWNER/REPO.git の設定なら、host=github.com path=OWNER/REPO.git
printf '%s\n' protocol=https host=github.com username=plaintext-check password=dummy | git credential approve

# 1. Git側の平文ファイルを確認する。値に --file があった場合は、その保存先も後ろに書き足す
#    ファイル名が表示されたら、取り除けていない設定が残っている
#    ここで何も表示されなくても、Git Credential Manager（GCM）による平文保存がないとは限らないため、次の確認も行う
grep -ls plaintext-check ~/.git-credentials ~/.config/git/credentials

# 2. GCMで plaintext 保存先が有効になっていないか確認する（URL別の credential.<url>.credentialStore を含む）
#    有効な場合は GCM_PLAINTEXT_STORE_PATH または credential.plaintextStorePath（未設定なら ~/.gcm/store）も検索する
if [ "${GCM_CREDENTIAL_STORE:-}" = "plaintext" ] \
  || [ "$(git config --get credential.credentialStore 2>/dev/null)" = "plaintext" ] \
  || git config --get-regexp '^credential\..*\.credentialStore$' 2>/dev/null | grep -q '[[:space:]]plaintext$'; then
  gcm_store_path="${GCM_PLAINTEXT_STORE_PATH:-$(git config --path --get credential.plaintextStorePath 2>/dev/null)}"
  gcm_store_path="${gcm_store_path:-$HOME/.gcm/store}"
  echo "警告：GCMの平文保存（plaintext）が設定されています（保存先：$gcm_store_path）。安全な保存先へ切り替えてください"
  [ -e "$gcm_store_path" ] && grep -rls plaintext-check "$gcm_store_path"
fi

# 確認に使った偽の認証情報を、保管庫から消す
printf '%s\n' protocol=https host=github.com username=plaintext-check password=dummy | git credential reject
```

この確認で分かるのは、`grep` で調べたGit側の認証情報ファイルと、GCMの `plaintext` 保存先（設定されている場合）への保存だけです。Git側のファイル（`~/.git-credentials` など）を検索しただけでは、GCMによる平文保存は除外できません。また、`!f() { …; }; f` のような独自の関数や、自作のスクリプトがヘルパーに設定されている場合は、上の表の形に当てはまらなくても、中身を1つずつ読んでください。トークンをファイルに書き込む処理や、直接書かれたトークンがあれば、設定ファイルを開いて、そのヘルパーの行を取り除きます。

設定を取り除いても、保存済みのトークンは消えません。GitHubでそのトークンを失効させてから、`~/.git-credentials` などの保存ファイル（GCMの `plaintext` を使っていた場合は `~/.gcm/store` などの保存先）に残った行やファイルを削除してください。

### 3.4 トークンは細粒度と期限付きにする

GitHubは、可能な場合は従来型（classic）ではなく、細粒度の個人アクセストークン（fine-grained PAT）の利用を推奨しています [S3]。

| 項目 | 推奨する設定 |
|---|---|
| Repository access | 必要なリポジトリだけを選ぶ |
| Permissions | 読み取りで足りるなら読み取りだけ |
| Expiration | 短い期限を設定する |
| 保管場所 | パスワード管理ツール。コードやチャットに貼らない |

GitHub CLI（`gh`）は2.108.0で、ブラウザ経由の新規ログインが期限付きトークンになりました [S4]。以前からログインしている場合は、入り直さないと切り替わりません。

入り直す前に、`gh` を更新してください。`gh auth logout` がGitHub上のトークンも失効させるのは、2.106.0以降だけです [S38] [S39]。それより古い版は端末の認証情報を消すだけなので、トークンはGitHub上で有効なまま残ります。

```bash
# 2.108.0以上であることを確認する。古い場合は、ログアウトより先に更新する（例：brew upgrade gh）
gh --version

# 古い非期限トークンを失効させ、端末からも消す。警告もエラーも出ずに終われば、失効している
gh auth logout

# 新しく期限付きトークンでログインする
gh auth login
```

`gh auth logout` で失効するのは、`gh` がブラウザ経由のログインで受け取ったトークンだけです。ほかの種類のトークンは、「失効していない」という警告が出て、端末から消えるだけです [S38]。次の場合は、新しくログインする前に、GitHubの画面で失効させ、一覧から消えたことを確認してください。

| 場合 | 失効させる場所 |
|---|---|
| 古い版の `gh` でログアウトした | **Settings → Applications → Authorized OAuth Apps** で、GitHub CLI を **Revoke** する [S40]。ほかの端末の `gh` も、入り直しが必要になることがある |
| 個人アクセストークンを貼り付けてログインしていた | **Settings → Developer settings → Personal access tokens** で、そのトークンを削除する |

スクリプトでトークンが必要な場合は、値を保存せず、使うたびに `gh auth token` を呼びます。自動更新されるのは `gh` が管理する側のトークンだけだからです [S4]。

📖 このセクションで登場した用語

- SSH：通信を暗号化し、鍵で本人確認する仕組み
- 公開鍵と秘密鍵：相手に渡す鍵と、自分だけが持つ鍵の組
- トークン：パスワードの代わりに使う、権限を持った文字列
- ssh-agent：復号した鍵を一時的に預かるプログラム

---

## 第4章 Step 3：手元のGitを守る

💡 この章では、PC上のGitを守る方法を説明します。信頼できないリポジトリを扱う前に読んでください。

### 4.1 Gitを更新する

理由は、`clone`（複製）するだけで被害につながる脆弱性が実際に見つかっているためです。2026年11月10日のセキュリティ更新では6件が修正され、そのうち CVE-2026-111760 は、再帰的クローンで攻撃者のコードが実行される恐れがありました [S5]。

| 項目 | 内容 |
|---|---|
| 修正版 | 2.56.1、および 2.55.1、2.54.1、2.53.1、2.52.1、2.51.3、2.50.2 |
| 最新の機能版 | 2.98.0（2026年12月） [S6] |
| 注意 | GitHub Desktopや開発ツールに同梱されたGitも更新する |
| 注意 | Linuxの配布元は、古い番号のまま修正を取り込むことがあるので、配布元の情報も確認する |

```bash
# 自分のGitの版を確認する。同梱版は別の場所にある可能性もある
git --version

# GitHub CLIにも修正が出るため、併せて確認する
gh --version
```

### 4.2 信頼できないリポジトリの扱い

Git 2.98.0で追加された公式文書 `gitsecurityboundary` は、Gitが何を守り、何を守らないかを定めています [S7]。

| 状況 | 扱い |
|---|---|
| リモートから `git clone` して `git log` で読む | 安全とされる範囲 |
| ZIPやtarで受け取った、`.git` を含むフォルダ | 設定やフックで任意のコマンドが動く恐れがある |
| クローン後に、中のビルドや `npm install` を実行する | 別の危険。Gitの保証の対象外 |

フック（commitなどの操作時に自動実行されるスクリプト）や設定が危険なため、受け取ったフォルダは次のように「きれいな複製」を作ってから操作します [S7]。

```bash
# --no-local が重要。省くとローカル複製の近道が使われ、浄化にならない
# 受け取ったフォルダの中では git status なども実行しないこと
git clone --no-local ./received-repo ./clean-copy
```

サブモジュール（リポジトリの中に入れ子にした別のリポジトリ）を含む未知のコードは、`--recurse-submodules` を付けずに取得し、中身を確認してから進みます。

### 4.3 推奨設定

```bash
# リポジトリ内に紛れ込んだ「隠れたbareリポジトリ」を自動認識させない
# Git 3.0では既定値になる予定
git config --global safe.bareRepository explicit

# 受信するオブジェクトの整合性を検査し、壊れた・細工されたデータを早く拒否する
git config --global transfer.fsckObjects true
```

`safe.directory` の設定に `*` を指定してはいけません。所有者が違うリポジトリを拒否する保護が無効になるためです。`safe.bareRepository` は前述の文書でも扱われています [S7][S8]。古い履歴を持つリポジトリでは `fsckObjects` がエラーにする場合があるので、そのときは原因を確認してください。

### 4.4 近づくGit 3.0

2.98.0という番号は、3.0が近いことを示すものです。3.0では新規リポジトリの既定がSHA-256とreftableになり、ソースからのビルドにRustが必要になる予定です [S6]。ハッシュ方式が違うリポジトリ同士ではプッシュやプルができないため、移行は利用サービスの対応を確認してから行います [S6]。

📖 このセクションで登場した用語

- 脆弱性（CVE）：攻撃に悪用できる欠陥と、その識別番号
- bareリポジトリ：作業用ファイルを持たない、履歴だけのリポジトリ
- ハッシュ：データから作る指紋のような値

---

## 第5章 Step 4：秘密情報をコミットしない

💡 この章では、パスワードやAPIキーの混入を防ぐ方法を説明します。一度プッシュした秘密は「漏れた」と考える必要があるため、手前で止めます。

次の図は、コミットからプッシュまでの3段階の検査を表します。

```mermaid
flowchart TD
    A["ファイルを編集"] --> B["gitignoreで対象外を指定"]
    B --> C["git diff --staged で目視確認"]
    C --> D{"コミット前フックの検査"}
    D -->|"検出"| E["秘密を削除して環境変数へ移す"]
    E --> C
    D -->|"通過"| F["コミット"]
    F --> G{"GitHubのPush Protection"}
    G -->|"ブロック"| I["秘密を含むコミットを作り直す"]
    I -->|"再プッシュ"| G
    G -->|"通過"| H["リモートに反映"]
```

各ノードの意味は次のとおりです。

- 「gitignore」: そもそも追跡しないファイルを決めます
- 「目視確認」: 人の目で差分を読みます
- 「コミット前フック」: 手元で自動検査します
- 「Push Protection」: サーバー側で、対応する形式の秘密を含むプッシュを止めます
- 「秘密を含むコミットを作り直す」: 秘密を消すコミットを上に重ねても、前のコミットに秘密が残るため、再びブロックされます。直前のコミットだけに含まれる場合は、秘密を削除して環境変数へ移し、`git add` と `git commit --amend` で作り直します。それより前のコミットにも含まれる場合は、`git rebase -i` などで該当するコミットをすべて書き換えます。その後、もう一度プッシュします

### 5.1 `.gitignore` を用意する

```gitignore
# 環境変数ファイルには接続情報が入りやすいので除外する
.env
.env.*
# 値を空にした見本だけは、必要な項目を共有するために追跡する
!.env.example

# 秘密鍵や証明書は、漏れると本人になりすまされる
*.pem
*.key
id_rsa
id_ed25519

# クラウドの認証情報ファイルは強い権限を持つことが多い
credentials.json
service-account*.json
```

`.gitignore` は、すでに追跡しているファイルには効きません。

### 5.2 ステージングは差分を見ながら行う

```bash
# 新規ファイル（未追跡）は git add -p に表示されないため、先に一覧で確認する。?? の行が未追跡のファイル
# -uall は、新しいフォルダの中のファイルも1つずつ表示するために付ける
git status --short -uall

# コミットしたい新規ファイルだけを「追加予定」にする。中身はまだステージされず、次の git add -p で確認できる
git add -N path/to/new-file

# 変更をかたまりごとに確認して追加する。git add . は意図しないファイルも入る
git add -p

# コミットされる内容そのものを最後に読む
git diff --staged
```

### 5.3 コミット前フックで自動検査する

例として、秘密検出ツールのgitleaksを使います。事前にgitleaks本体をインストールしてください。

まず、フックの置き場所を調べます。`core.hooksPath` の設定やworktree（1つのリポジトリに追加した別の作業フォルダ）を使っていると、`.git/hooks` とは限らないためです。

```bash
# 対象のリポジトリ内で実行する。表示されたフォルダが、現在のフックの置き場所になる
hooks_dir="$(git rev-parse --git-path hooks)"
echo "$hooks_dir"
```

Husky、pre-commit、Lefthookなどの管理ツールを使っている場合は、次の方法でフックを置き換えず、そのツールの設定に `gitleaks` を追加してください。ツールが作ったフックは、名前を変えると動かなくなったり、再インストールで上書きされたりするためです。

すでに `pre-commit` がある場合や、複数のworktreeで同じリポジトリを共有している場合は、共有のフック置き場へ直接 `pre-commit` を置いたり元のファイルを移動・変更したりしません。新しいフォルダ（`hooks-gitleaks`）に `gitleaks` 用の `pre-commit` を置き、元のフックがあれば元の場所のまま呼び出します（複数のworktreeがある場合は、`pre-commit` がまだなくても共有のフック置き場を変更せず、対象worktree専用の設定として切り替えます）。フックには、自分のファイル名で動きを切り替えるものや、`$(dirname "$0")` を使って同じフォルダの別のファイルを読むものがあり、名前や場所を変えると動かなくなるためです。末尾に `gitleaks` の行を追記する方法は使いません。元のフックが途中の `exit 0` で終わると `gitleaks` が動かず、逆に元の検査が失敗しても、最後の `gitleaks` が成功するとコミットできてしまうためです。

```bash
# 場所を調べたときと同じターミナルで、同じフォルダから実行する
# pre-commit がある場合だけでなく、複数のworktreeがある場合も共有フォルダへ直接置かず、対象worktree専用のフォルダへ切り替える
original_dir=""
config_scope=""
switched_dir=""
wt_count="$(git worktree list --porcelain | grep -c '^worktree ')"
# 対象worktreeで実際に効いている core.hooksPath のスコープを、ほかの判定より先に確認する。一時的な上書きがあると、$hooks_dir が本来の置き場所ではなく、一時的な場所を指すため
hooks_scope="$(git config --show-scope --get core.hooksPath 2>/dev/null | cut -f1)"
if [ "$hooks_scope" = "command" ]; then
  echo "中止：core.hooksPath がコマンド引数または環境変数（GIT_CONFIG_* など）で一時的に上書きされています。設定は変更していません。この先の手順へ進まず、上書きを外してから、フックの置き場所を調べる手順からやり直してください" >&2
elif [ -f "$hooks_dir/pre-commit" ] \
  && grep -Fq 'gitleaks.originalHooksDir' "$hooks_dir/pre-commit" 2>/dev/null \
  && grep -Fq 'gitleaks git --pre-commit' "$hooks_dir/pre-commit" 2>/dev/null; then
  # すでにこのガイドのフックとして設定済みなら、設定を変更せず終了する（既定のフック置き場を元のフックとして登録し、自己呼び出しになるのを防ぐ）
  echo "中止：既存の pre-commit はすでにこのガイドのフックとして設定済みです。設定は変更していません。この先の手順へ進まないでください" >&2
elif [ -e "$hooks_dir/pre-commit" ] || [ "$wt_count" -gt 1 ]; then
  # worktree単位の設定が使えるかを確認する
  worktree_cfg="$(git config --type=bool --get extensions.worktreeConfig 2>/dev/null)"
  if [ "$worktree_cfg" = "true" ] || [ "$hooks_scope" = "worktree" ]; then
    # worktree単位の設定が使える場合は --worktree を使い、共有の --local 設定や他のworktreeを変更しない
    config_scope="--worktree"
    new_dir="$(cd "$(git rev-parse --git-dir)" && pwd)/hooks-gitleaks"
  elif [ "$wt_count" -gt 1 ]; then
    echo "中止：複数のworktreeがあり、worktree単位の設定が無効です。他のworktreeへ影響させずに設定するには、先に共有設定に core.worktree や core.bare=true がないか確認し、あればメインworktreeの設定（config.worktree）へ移してから git config extensions.worktreeConfig true を有効にし（bareリポジトリの手順は、このコードの下にあります）、各worktreeのパス（git worktree list など）を確認したうえでやり直してください" >&2
  else
    config_scope="--local"
    new_dir="$(cd "$(git rev-parse --git-common-dir)" && pwd)/hooks-gitleaks"
  fi
  if [ -n "$config_scope" ]; then
    if mkdir "$new_dir"; then
      has_original_hook=0
      if [ -d "$hooks_dir" ]; then
        original_dir="$(cd "$hooks_dir" && pwd -P)"
        [ -e "$original_dir/pre-commit" ] && has_original_hook=1
        # Gitが使うフックの置き場所は1つだけ。commit-msg などの他のフックも、元の場所と hooksPath（元のリポジトリで git rev-parse --git-path hooks が返す場所）を保ったまま呼び出す中継ファイルを作る
        # 注意：GIT_CONFIG_* による core.hooksPath 上書きは子プロセスの git にも引き継がれる。中継先フックから別リポジトリで git を実行する場合は、そのリポジトリの pre-commit などがスキップされる恐れがあるため、下の例のように GIT_CONFIG_* を外してから実行する
        for hook in "$original_dir"/*; do
          name="$(basename "$hook")"
          case "$name" in pre-commit|*.sample) continue ;; esac
          if [ -f "$hook" ] && [ -x "$hook" ]; then
            has_original_hook=1
            printf '%s\n' '#!/bin/sh' \
              'orig_dir="$(git config --get gitleaks.originalHooksDir)"' \
              'n="${GIT_CONFIG_COUNT:-0}"' \
              'exec env "GIT_CONFIG_COUNT=$((n + 1))" "GIT_CONFIG_KEY_${n}=core.hooksPath" "GIT_CONFIG_VALUE_${n}=$orig_dir" "$orig_dir/$(basename "$0")" "$@"' > "$new_dir/$name"
            chmod +x "$new_dir/$name"
          fi
        done
      fi
      if [ "$has_original_hook" -eq 1 ]; then
        orig_cfg_value="$original_dir"
      else
        orig_cfg_value=""
      fi
      if git config "$config_scope" gitleaks.originalHooksDir "$orig_cfg_value"; then
        switched_dir="$new_dir"
        hooks_dir="$new_dir"
        echo "$hooks_dir"
      else
        echo "中止：gitleaks.originalHooksDir を保存できません。core.hooksPath は変更せず、この先の手順へ進まないでください" >&2
      fi
    else
      echo "中止：hooks-gitleaks を作れません。この先の手順へ進まないでください" >&2
    fi
  fi
else
  mkdir -p "$hooks_dir"
fi
```

「中止」と表示された場合は、**ここで手順を止めます**（`core.hooksPath` も変更しません）。既存のフックや設定は変更されていませんが、このまま進むと、今動いている `pre-commit` を上書きしたり、共有のフック置き場へ書き込んで他のworktreeへ影響させたりしてしまいます。`hooks-gitleaks` がすでにある場合は、先に、最初に調べた置き場所の `pre-commit` の中身を確認してください。

- 次の内容と同じなら、設定は済んでいます。何もする必要はありません。
- 違っていて、置き場所が `hooks-gitleaks` でない場合は、前回の設定が途中で止まっています。`hooks-gitleaks` を別の名前に変えてから、上のコマンドをもう一度実行します。
- 違っていて、置き場所が `hooks-gitleaks` の場合は、設定後に中身が変更されています。控えを取ってから、必要な検査をその `pre-commit` にまとめます。

**bareリポジトリ**（作業フォルダを持たないリポジトリ）にworktreeを追加して使っている場合は、`extensions.worktreeConfig` を有効にするだけでは足りません。共有設定に残った `core.bare=true` が全worktreeに効き、`git status` などが `this operation must be run in a work tree` というエラーで止まるためです。次のように、`core.bare` をリポジトリ本体専用の設定へ移します [S41]。

```bash
# どのworktreeから実行してもよい。共有設定があるフォルダ（bareリポジトリでは、リポジトリ本体）を調べる
common_dir="$(cd "$(git rev-parse --git-common-dir)" && pwd)"

# 共有設定に core.bare=true がある場合だけ、本体専用の設定へ移す。本体は bare のままで、今後追加するworktreeにも影響しない
# --unset は同じ設定が重複していると失敗するため、--unset-all ですべて消す
if [ "$(git config --file "$common_dir/config" --type=bool --get core.bare)" = "true" ]; then
  git config --file "$common_dir/config.worktree" core.bare true &&
    git config --file "$common_dir/config" extensions.worktreeConfig true &&
    git config --file "$common_dir/config" --unset-all core.bare
fi

# 本体が false になることを確かめる。4.3節の safe.bareRepository=explicit では、bareリポジトリの自動認識が拒否されるため、--git-dir で場所を明示する
echo "$(git --git-dir="$common_dir" rev-parse --is-inside-work-tree)  $common_dir"

# 一覧の先頭（本体）を除いた、ほかのworktreeがすべて true になることを確かめる
# フォルダ名に改行があっても途中で切れないよう、NUL区切り（-z）で受け取る。Git 2.36以降と、read -d を使えるシェル（bash、zshなど）が必要
git worktree list --porcelain -z | {
  is_main=1
  while IFS= read -r -d '' line; do
    case "$line" in "worktree "*) ;; *) continue ;; esac
    if [ "$is_main" = 1 ]; then is_main=0; continue; fi
    wt="${line#worktree }"
    printf '%s  %s\n' "$(git -C "$wt" rev-parse --is-inside-work-tree)" "$wt"
  done
}
```

表示が期待どおりになったら、次へは進まず、フックを設定したいworktreeのフォルダで、フックの置き場所を調べる手順からやり直します。中止されたときに表示されたフォルダは全worktreeの共有の置き場なので、そこには保存しないでください。

次の内容を、最後に表示されたフォルダに `pre-commit` という名前で保存します。元のフックと `gitleaks` の両方が成功した場合だけ、コミットできます。

```bash
#!/bin/sh
# 1行目の #! は先頭に置く必要がある
# 元のフックがあれば、元の場所と core.hooksPath（元のリポジトリで git rev-parse --git-path hooks が返す場所）を保ったまま別プログラムとして先に動かし、失敗したらここで止める。中に exit 0 があっても、次の gitleaks は動く
# 注意：GIT_CONFIG_* で上書きした core.hooksPath は子プロセスの git にも引き継がれる。元のフックから別リポジトリで git を実行すると、そのリポジトリの pre-commit などがスキップされる恐れがあるため、下の例のように GIT_CONFIG_* を外してから実行する
orig_dir="$(git config --get gitleaks.originalHooksDir)"
existing="$orig_dir/pre-commit"
# 実行権限がないフックは、もともとGitも実行しない（無効になっている）ため、飛ばす。自己呼び出しも防ぐ
if [ -n "$orig_dir" ] && [ -f "$existing" ] && [ -x "$existing" ]; then
  orig_real="$(cd "$orig_dir" 2>/dev/null && pwd -P)"
  self_dir="$(cd "$(dirname "$0")" && pwd -P)"
  if [ "$orig_real" != "$self_dir" ]; then
    n="${GIT_CONFIG_COUNT:-0}"
    env "GIT_CONFIG_COUNT=$((n + 1))" \
      "GIT_CONFIG_KEY_${n}=core.hooksPath" \
      "GIT_CONFIG_VALUE_${n}=$orig_dir" \
      "$existing" "$@" || exit 1
  fi
fi

# ステージ済みの変更だけを検査する。--redact は検出した値を画面に残さないため
# 元のフックがファイルを整形してステージし直す場合があるので、最後に検査する
gitleaks git --pre-commit --staged --redact
```

```bash
# 実行権限がないとフックは動かない。場所を調べたときと同じターミナルで、同じフォルダから実行する
chmod +x "$hooks_dir/pre-commit"

# 新しいフォルダ（hooks-gitleaks）へ切り替えた場合だけ、判定したスコープ（--worktree または --local）で置き場所を切り替える。検査が途切れないよう、保存が済んでから行う
if [ -n "$switched_dir" ]; then
  if git config "$config_scope" core.hooksPath "$switched_dir"; then
    git config --show-scope --get core.hooksPath
  else
    echo "中止：core.hooksPath を切り替えられません。対象スコープ（$config_scope）の既存の core.hooksPath 設定（git config $config_scope --get-all core.hooksPath）を確認して競合を解消し、この切り替えをやり直してから先へ進んでください" >&2
  fi
fi
```

- 単独のworktreeで `core.hooksPath` をglobalに設定していて、元の `pre-commit` がなかった場合、このフックは他のリポジトリでも動きます。新しいフォルダに切り替えた場合は、worktree単位の設定が有効ならこのworktreeだけ、無効ならこのリポジトリだけで動きます。
- 切り替えた後に追加するフックは、元のフォルダではなく `hooks-gitleaks` に置きます。
- 切り替えた後にリポジトリやworktreeのフォルダを移動・改名すると、元のフックも `gitleaks` も動かなくなります。設定したスコープ（`git config --worktree` または `git config --local`）で、`core.hooksPath` と `gitleaks.originalHooksDir` を新しい場所に直してください。
- 中継ファイルや `pre-commit` ラッパーは、元のリポジトリ内で `git rev-parse --git-path hooks` が元のフック置き場を返すように `GIT_CONFIG_COUNT`・`GIT_CONFIG_KEY_*`・`GIT_CONFIG_VALUE_*` で `core.hooksPath` を一時上書きします。この環境変数は子プロセスの `git` にも引き継がれるため、フック内から**別のリポジトリ**を対象に `git` を実行すると、その別リポジトリの `pre-commit` などのフックがスキップされる場合があります。フック作成者が別リポジトリで `git` を実行するときは、次のようにサブシェル内で `GIT_CONFIG_COUNT`・`GIT_CONFIG_KEY_*`・`GIT_CONFIG_VALUE_*` を解除してから実行してください（なお、この解除により利用者が事前に設定していた `GIT_CONFIG_*` の値も一緒に外れます）。

```sh
# フック内から別リポジトリで git を実行する前に GIT_CONFIG_* を解除する例
# サブシェル内で実行するため、元のリポジトリ側の git rev-parse --git-path hooks の挙動は保たれる
(
  i=0
  while [ "$i" -lt "${GIT_CONFIG_COUNT:-0}" ]; do
    unset "GIT_CONFIG_KEY_$i" "GIT_CONFIG_VALUE_$i"
    i=$((i + 1))
  done
  unset GIT_CONFIG_COUNT
  git -C /path/to/other-repo ...
)
```

注意点は、フックが `git commit --no-verify` で飛ばせることと、既定の `.git/hooks` はクローンしても共有されないことです。手元の検査は補助であり、サーバー側の保護と併用します。

### 5.4 GitHubの保護を有効にする

| 機能 | 役割 |
|---|---|
| Secret scanning | 履歴の中の秘密を検出して知らせる |
| Push protection | 秘密を含むプッシュを、反映前に止める |

公開リポジトリでは無料で利用できます。組織の非公開・内部リポジトリでは、GitHub Secret Protectionの契約が必要です [S9]。検出できる形式は限られるため、「通過した＝秘密がない」とは判断しないでください。

📖 このセクションで登場した用語

- ステージング：次のコミットに含める変更を選ぶ操作
- 環境変数：プログラムの外から渡す設定値
- APIキー：サービスを使うための認証用の文字列

---

## 第6章 Step 5：漏れたときの対応

💡 この章では、秘密をコミットしてしまった場合の手順を説明します。慌てて履歴を消す前に、順番を確認してください。

最優先は **失効と再発行** です。理由は、履歴を消しても、すでに読まれた秘密は使えるままだからです [S10]。次の図は判断の流れです。

```mermaid
flowchart TD
    A["漏えいに気づく"] --> B{"失効できる秘密か"}
    B -->|"はい"| C["すぐに失効して再発行"]
    B -->|"いいえ"| D["個人情報などは履歴の削除を検討"]
    C --> E["利用ログで悪用の有無を確認"]
    E --> F["再発防止の設定を追加"]
    D --> G["git-filter-repoで書き換え"]
    G --> H["強制プッシュと関係者への連絡"]
    H --> I["GitHubサポートへキャッシュ削除を依頼"]
    I --> F
```

各ノードの意味は次のとおりです。

- ひし形の判定: パスワードやトークンは失効できます。氏名や住所は失効できません
- 「利用ログで確認」: クラウドやサービス側の記録を調べます
- 「履歴を書き換え」: 影響が大きいため、失効できない情報の場合に行います
- 「サポートへ依頼」: 書き換え後も、コミットIDを知る人が参照できる場合があるためです

### 6.1 動作トレース（代表例）

「クラウドのAPIキーを公開リポジトリへプッシュした」場合の例です。

| 順番 | やること | この時点の状態 |
|---|---|---|
| 1 | クラウドの管理画面でキーを無効化 | 漏れたキーは使えない |
| 2 | 新しいキーを発行し、秘密の保管庫に登録 | 新しいキーはあるが、サービスはまだ使っていない |
| 3 | サービスの設定を更新するか再読み込みし、新しいキーを読み込ませる | サービスが新しいキーを使う |
| 4 | サービスからクラウドに接続できることを確認 | サービスの復旧を確認できた |
| 5 | 利用ログと課金を確認 | 悪用の有無が分かる |
| 6 | コードから直書きを削除してコミット | 再混入を防ぐ |
| 7 | Push protectionとフックを設定 | 次回は手前で止まる |

### 6.2 履歴の書き換えが必要な場合

書き換えには、コミットIDの変化、署名の消失、他の人のクローンからの再混入といった副作用があります [S10]。

**始める前に、ほかの人と自動処理のプッシュを止めます。** 最後の強制プッシュは、作業中に追加された他の人の変更も上書きして消すためです。

1. 関係者全員に、プッシュとPRの取り込みを止めるよう伝えます
2. **Settings → Rules → Rulesets** で、全ブランチ用と全タグ用のルールセットを作り、「Restrict creations」「Restrict updates」「Restrict deletions」を有効にします。バイパスに登録した人だけが変更できるようになります [S36]。バイパスは役割やチームの単位で登録するため、作業者と同じ役割の人には、手順1の連絡で止めてもらいます
3. ルールセットを使えないプランでは、作業者以外の書き込み権限を一時的に外します

この停止は、**強制プッシュが終わり、関係者が古いクローンを捨てて取得し直すまで**解除しません。途中で中止してやり直す間も続けます。

```bash
# 作業は新しく取得した複製で行う。失敗しても元に戻れるようにするため
git clone https://github.com/OWNER/REPO.git
cd REPO

# 書き換え前の、サーバーの全参照とコミットIDを控える。プッシュの前に、変わっていないかを比べるため
# git-filter-repo の記録（ref-map）だけでは比べられない。プルリクエストの参照（refs/pull/）など、clone の後に取得された参照が載らないため
git ls-remote --refs origin > ../refs-before.txt

# git-filter-repo 2.47以降が必要
# 指定したファイルを全履歴から取り除く。書き換えの前に、サーバーの全参照が自動で取得される
# 取得に失敗しても警告が出るだけで書き換えは続くため、出力を保存して次の手順で調べる
git filter-repo --sensitive-data-removal --invert-paths --path path/to/secret-file 2>&1 | tee ../filter-repo.log
```

プッシュの前に、全参照を取得できたことと、書き換えの間にサーバーの参照が変わっていないことを確かめます。`--mirror` は、手元にない参照をサーバーから削除し、ある参照は手元の内容で上書きするためです。取得に失敗した場合も、`git filter-repo` は最後に強制プッシュのコマンドを案内するので、案内だけで判断しないでください。

```bash
(
  if ! grep -q 'Completely finished' ../filter-repo.log ||
     grep -q 'Fetching all refs from origin failed' ../filter-repo.log; then
    echo "中止：全参照の取得か書き換えに失敗しています"; exit 1
  fi
  server="$(git ls-remote --refs origin)" || { echo "中止：サーバーの参照を確認できません"; exit 1; }
  # サーバーにあるのに、手元にも書き換えの記録（ref-map）にもない参照を探す
  missing="$(printf '%s\n' "$server" | cut -f2 | grep -vxF -f <(
    git for-each-ref --format='%(refname)'
    awk 'NR > 1 { print $3 }' .git/filter-repo/ref-map
  ))"
  if [ -n "$missing" ]; then
    printf '中止：取得できていない参照があります\n%s\n' "$missing"; exit 1
  fi
  # 名前が同じでも中身が新しくなっている場合があるため、コミットIDまで比べる。追加と削除も見つかる
  if ! changed="$(printf '%s\n' "$server" | diff ../refs-before.txt -)"; then
    printf '中止：書き換え前からサーバーの参照が変わっています（< は書き換え前、> は今）\n%s\n' "$changed"; exit 1
  fi
  echo "OK：全参照を取得できていて、書き換え前から変わっていません"
)
```

「OK」と表示されない場合は、**プッシュせずに止めます**。この複製は使わず、別のフォルダーに新しく `git clone` するところからやり直してください。`refs/pull/` だけが変わっていた場合も同じです。フォークからのPRの更新はルールセットでは止められず、新しいコミットにも秘密が含まれている可能性があるためです。「OK」と表示された場合だけ、プッシュの停止を続けたまま、すぐに次へ進みます。時間が空いた場合は、確認をもう一度実行します。

```bash
# 影響範囲を確認してから、全参照を上書きする
# refs/pull/ への反映は拒否されるが、これは想定された動作
git push --force --mirror origin
```

フォーク（他の人が作った複製）に残ったデータは自分では消せないため、所有者への依頼が必要です [S10]。手順の詳細は、実行前に必ず公式文書を読んでください [S10]。

📖 このセクションで登場した用語

- 失効（revoke）：認証情報を使えなくすること
- ローテーション：古い鍵を新しい鍵に入れ替えること
- 強制プッシュ：サーバー側の履歴を手元の内容で上書きする操作

---

## 第7章 Step 6：コミットに署名する

💡 この章では、「本人が作ったコミットか」を確認できるようにする方法を説明します。

理由は、Gitの `user.name` と `user.email` は誰でも自由に設定できるためです。署名を使うと、登録した鍵の持ち主が作ったことを検証できます。SSH鍵での署名はGit 2.34以降で利用できます [S11]。

```bash
# GPGより準備が少ないSSH形式を使う
git config --global gpg.format ssh

# 署名に使う公開鍵の場所を指定する。3.2で作った鍵に合わせて、どちらか一方を実行する
git config --global user.signingkey ~/.ssh/id_ed25519.pub
# ed25519-sk の場合
# git config --global user.signingkey ~/.ssh/id_ed25519_sk.pub

# 付け忘れを防ぐため、コミットとタグを常に署名する
git config --global commit.gpgsign true
git config --global tag.gpgsign true
```

次に、GitHubの **Settings → SSH and GPG keys** で、同じ公開鍵を **Signing Key** として登録します。認証用とは別に登録が必要です [S12]。

| 表示 | 意味 |
|---|---|
| Verified | 署名が検証できた |
| Unverified | 署名はあるが検証できない |
| 表示なし | 署名がない（警戒モードが無効の場合） |

警戒モード（vigilant mode）を有効にすると、自分名義の未署名コミットにも状態が表示され、なりすましに気づきやすくなります [S11]。

**限界も理解してください。**

- 署名は「コードが安全」という意味ではありません。端末が乗っ取られると、正しい署名が付きます
- GitHubの「Rebase and merge」で取り込んだコミットは、署名検証なしで追加されます [S12]

📖 このセクションで登場した用語

- 署名：秘密鍵で作り、公開鍵で確認する本人の印
- タグ：リリースなどの特定の時点に付ける名前

---

## 第8章 Step 7：リポジトリを守る

💡 この章では、1人のミスや1つの盗まれたアカウントが、すぐに本番へ影響しないようにする設定を説明します。

### 8.1 ルールセットで既定ブランチを保護する

**Settings → Rules → Rulesets** で、`main` などに次の設定をします。

| 設定 | 防げること |
|---|---|
| プルリクエストを必須にする | 直接プッシュによる無審査の変更 |
| 承認レビューを必須にする | 1人だけでの取り込み |
| 新しいプッシュで古い承認を取り消す | 承認後のすり替え |
| 状態チェックの成功を必須にする | テストや検査の未通過 |
| 強制プッシュと削除を禁止する | 履歴の破壊 |
| 署名付きコミットを必須にする | 未署名の変更の混入 |

自分の作業ブランチを上書きする場合も、確認済みのコミットIDを指定して、次の形で行います。`BRANCH` は自分の作業ブランチ名に置き換えます。

```bash
# 履歴を書き換える前に、リモートの今のコミットIDを控え、そのコミットまでの内容を確認する
git fetch origin
reviewed="$(git rev-parse origin/BRANCH)"
git log --oneline -n 20 "$reviewed"

# 履歴を書き換えた後、同じターミナルで実行する。リモートが控えたコミットIDから変わっていれば、上書きせずに中止する
git push --force-with-lease="BRANCH:$reviewed" origin BRANCH
```

コミットIDを付けない `git push --force-with-lease` だけに頼らないでください。この形は、手元に記録された `origin/BRANCH` とリモートを比べます。エディタなどが裏で `git fetch` を実行すると、その記録が新しくなり、自分がまだ見ていない他人の更新も上書きしてしまいます。中止された場合は、控えたIDをそのまま更新せず、増えたコミットの内容を先に確認します。

### 8.2 CODEOWNERSで重要ファイルを指定する

次の内容を、既定ブランチ（`main` など）の `.github/CODEOWNERS` に保存します。レビューの依頼に使われるのは、PRの取り込み先のブランチにあるCODEOWNERSだけで、作業ブランチに置いただけでは効かないためです。

```text
# ワークフローは秘密情報を扱えるため、担当者の確認を必須にする
/.github/          @your-org/security-team
# 依存関係の定義は、供給元の追加や差し替えに直結する
package.json       @your-org/maintainers
package-lock.json  @your-org/maintainers
```

ファイルを置くだけでは強制されません。ルールセット側で「コードオーナーのレビューを必須」にしてください。

### 8.3 `gh secure` でまとめて確認する

2026年12月8日、GitHub Security Labは公開リポジトリ向けの無料拡張 `gh secure` を発表しました。ブランチ保護、非公開の脆弱性報告、秘密検査とPush protection、Dependabot、CodeQLの5つを設定できます [S13][S14]。

```bash
# 拡張は自分の権限で動くため、発行元が GitHubSecurityLab であることを確認して導入する
gh extension install GitHubSecurityLab/gh-secure

# 現状を確認するだけなので、最初はこれから始める
gh secure status --repo OWNER/REPO

# 何が変わるかを事前に確認する。設定は変更されない
gh secure --repo OWNER/REPO --dry-run

# 内容に納得してから対話形式で適用する
gh secure --repo OWNER/REPO
```

Security Labの責任者は、これを出発点であり完全な対策ではないと位置付けています [S13]。Dependabotの修正提案を確認して取り込む作業などは、引き続き人が行います。

### 8.4 脆弱性の報告窓口を作る

`SECURITY.md` に報告方法と対応の目安を書き、Private vulnerability reportingを有効にします。理由は、欠陥が公開のIssueに投稿されるのを避けるためです。

📖 このセクションで登場した用語

- プルリクエスト（PR）：変更の取り込みを依頼し、レビューする仕組み
- ルールセット：ブランチやタグに適用する規則のまとまり
- CodeQL：コードを解析して欠陥を探す仕組み
- Dependabot：依存ライブラリの更新を提案する仕組み

---

## 第9章 Step 8：GitHub Actionsを守る

💡 この章では、自動化の仕組みを守る方法を説明します。2026年の被害で特に目立った場所なので、時間をかけて確認してください。

GitHub Actionsは「指示書どおりに動く自動工場」です。工場には鍵（シークレット）が置かれるため、**外部の人が持ち込んだコードと鍵を同じ部屋に入れない** ことが原則です。

パッケージ管理の調査で知られる **Andrew Nesbitt** 氏は、2026年4月の記事で、過去18か月の多くの供給網侵害がワークフロー定義にたどり着くと指摘し、危険なトリガー、可変な依存、過剰な権限などを問題に挙げました [S15]。

### 9.1 権限を最小にする

組織やリポジトリの **Settings → Actions → General** で、`GITHUB_TOKEN` の既定を読み取り専用にします [S16]。

```yaml
name: ci

# 秘密情報を渡さない pull_request を使う。外部フォークのPRでも安全側に倒れる
on:
  pull_request:
  push:
    branches: [main]

# 全ジョブの既定を読み取りだけにし、必要なジョブだけで追加する
permissions:
  contents: read

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      # 版の固定は 9.4 のロックファイルで行う
      - uses: actions/checkout@v7
        with:
          # 後続の処理がトークンを読めないよう、認証情報を残さない
          persist-credentials: false

      # ロックファイルどおりに導入し、勝手な版の更新を防ぐ
      # --ignore-scripts は導入時の自動スクリプト実行を止めるため
      # 設定に dry-run や package-lock-only の true が残っていると、何も導入しないまま成功扱いになるため上書きする
      - run: npm ci --ignore-scripts --dry-run=false --package-lock-only=false

      - run: npm test
```

`npm test` はPRのコードを実行します。だからこそ、このジョブにはシークレットを渡しません。`--ignore-scripts` で動かなくなるライブラリがある場合は、必要なものを確認して個別に対応します。

### 9.2 スクリプトインジェクションを防ぐ

理由は、`${{ }}` が実行前に単純な文字列の置き換えをするため、PRのタイトルがシェルの命令になり得るからです [S16]。

```yaml
# 危険：タイトルがそのままスクリプトの一部になる
- run: echo "${{ github.event.pull_request.title }}"
```

```yaml
# 安全：いったん環境変数に入れると、値はデータとして扱われる
- env:
    TITLE: ${{ github.event.pull_request.title }}
  # 二重引用符で囲み、空白などで分割されるのを防ぐ
  run: echo "$TITLE"
```

動作トレースは次のとおりです。攻撃者がタイトルを `a"; ls; echo "` にした場合を考えます。

| 書き方 | シェルが受け取るもの | 結果 |
|---|---|---|
| 直接埋め込み | `echo "a"; ls; echo ""` | `ls` が命令として実行される |
| 環境変数経由 | `echo "$TITLE"` | タイトルが文字列として表示される |

PRのタイトルだけでなく、ブランチ名、Issue本文、コメントも外部入力です。

### 9.3 危険なトリガーを理解する

| トリガー | 秘密情報 | 注意点 |
|---|---|---|
| `pull_request`（フォークから） | 原則渡らない。非公開リポジトリで「Send secrets to workflows from pull requests」を有効にすると渡る [S37] | 外部コードの検査はこれを使う。左の設定が有効だと、フォークのコードが秘密を読めるため、無効のままにする |
| `pull_request_target` | 渡る | 外部コードを取得して実行してはいけない |
| `workflow_run` | 渡る | 前段の成果物やコミットIDは信用しない |
| `issue_comment` | 渡る | 誰のコメントかを確認する |

2026年には、GitHub側の防御が2つ強化されました。

| 時期 | 変更 | 対象外になるもの |
|---|---|---|
| 6月18日 | `actions/checkout` v7が、危険なフォークPRの取得を既定で拒否。7月20日に対応中の旧系列へも反映 [S17] | `run` 内の `git` や `gh` による取得、`issue_comment` |
| 12月2日 | 該当する公開リポジトリで `pull_request_target` を既定でブロック [S18] | ポリシーで許可した場合、`workflow_run` など |

`actions/checkout` をコミットIDで固定している場合は、固定先を更新しないと修正が反映されません。`allow-unsafe-pr-checkout` は保護を外す指定なので、安易に追加しないでください [S17]。

#### 2026年12月18日から20日の事例

既定ブロックの開始後にも、フォークからのPRを使った攻撃が観測されました。PRはマージされず、多くはすぐ閉じられましたが、各プロジェクトの自動処理が攻撃者のコードを実行しました [S19][S20]。

| 経路 | 何が起きたか |
|---|---|
| `workflow_run` の後段ジョブ | フォークのコミットを取得し、APIキーがある環境で実行した |
| Pythonのビルド設定 | パッケージ導入時に、攻撃者指定の処理が動いた |
| VercelやNetlifyのプレビュー | PR側で変更されたビルド命令が実行された |

調査時点で、持ち出されたデータは攻撃者の鍵で暗号化されており、秘密の悪用は確認されていません。それでも、読める状態にあった秘密は漏えいとして扱い、入れ替えるべきです [S19]。

次の図は、外部PRを扱うときの判断の流れです。

```mermaid
flowchart TD
    A["外部からPRが届く"] --> B{"PRのコードを実行するか"}
    B -->|"実行しない"| C["ラベル付けなどの信頼済み処理だけ行う"]
    B -->|"実行する"| D{"そのジョブに秘密や書き込み権限があるか"}
    D -->|"ない"| E["pull_requestで実行"]
    D -->|"ある"| F["設計を変えて分離する"]
    F --> G["どうしても必要なら環境の承認を必須にする"]
    G --> H["承認対象のコミットを読んでから許可"]
```

各ノードの意味は次のとおりです。

- 「実行するか」: テスト、ビルド、パッケージ導入はすべて実行にあたります
- 「秘密や書き込み権限があるか」: 環境変数、キャッシュ、クラウド権限も含めて確認します
- 「環境の承認」: Environmentのrequired reviewersを使い、人が許可するまで秘密を渡しません [S16]

### 9.4 外部Actionを固定する

理由は、`@v1` のようなタグは後から別の内容に付け替えられるためです。

| 方法 | 固定できる範囲 | 補足 |
|---|---|---|
| タグ指定 | 固定されない | 信頼できる作者に限る |
| コミットSHAで固定 | 指定したAction | 中で呼ばれる依存までは固定できない場合がある |
| ロックファイル | 間接的な依存も含む。ただし、再利用可能ワークフローの呼び出しは対象外 [S23] | 2026年10月28日に一般提供 [S21] |

```bash
# GitHub公式の拡張を導入する
gh extension install github/gh-actions-lock

# .github/workflows/actions.lock を生成する。内容を確認してコミットする
gh actions-lock

# CIで、ロックファイルとワークフローのずれを検出する
gh actions-lock --verify
```

重要な注意点は次の4つです。

- 再利用可能ワークフロー（別のワークフローを部品として呼び出す仕組み）の呼び出し（`jobs.<job_id>.uses`）は、ロックファイルでは固定されません。タグではなく、完全なコミットSHAで指定してください。呼び出し先が使うActionは、呼び出し先のリポジトリのロックファイルで固定されるため、そちらに導入されているかも確認します [S23]
- ロックは「中身が変わらないこと」を保証し、「安全であること」は判断しません [S22]
- ロックファイルは手で編集しないでください [S23]
- 「ロックファイル必須」の強制は、プランと公開状態で適用範囲が異なります。実地検証の記事では、Freeの非公開リポジトリは強制されないと報告されています [S24]

公式の解説ページには、基準日時点でプレビューと読める記述が残っていました [S23]。提供状況は変更履歴の告知 [S21] を基準にしています。

### 9.5 長期の鍵をなくす

クラウドへのデプロイには、OIDC（実行のたびに短命な認証情報を受け取る仕組み）を使います。信頼条件は、リポジトリだけでなく、ブランチや環境まで絞ってください。

2026年12月には、信頼されたワークフローがアプリの秘密鍵を保存せずにGitHub Appとして認証できる「workload federation」がパブリックプレビューになりました [S25]。プレビュー機能は仕様が変わる可能性があります。

### 9.6 ワークフローを自動検査する

**William Woodruff** 氏が開発する静的解析ツール **zizmor** は、危険なトリガー、過剰な権限、固定されていないActionなどを検出します [S26]。

```bash
# uvがあれば、インストールせずに現在のリポジトリを検査できる
uvx zizmor .
```

公開リポジトリでは、セルフホストランナー（自分で用意する実行マシン）の利用を避けてください。外部コードが自分のマシンに残る恐れがあるためです [S16]。

📖 このセクションで登場した用語

- ワークフロー：自動処理の手順を書いたYAMLファイル
- ランナー：ワークフローを実行するコンピュータ
- シークレット：暗号化して保存し、実行時に渡す秘密の値
- トリガー：ワークフローを開始する出来事
- 静的解析：プログラムを実行せずに問題を探す検査

---

## 第10章 Step 9：依存関係とリリースを守る

💡 この章では、利用するライブラリと、自分が配布する成果物の両方を守ります。

### 10.1 新しい版はすぐに取り込まない

依存クールダウン（公開直後の版を一定期間使わない設定）は、悪意ある版が発見され取り下げられるまでの時間を稼ぐ方法です。Woodruff氏が2025年の記事で導入を強く勧めました [S27]。Dependabotは2026年7月14日から、版の更新に既定で3日のクールダウンを適用しています。セキュリティ更新は対象外です [S28]。

```yaml
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    # 既定の3日より長く待ち、問題のある版が取り下げられる余裕を持つ
    cooldown:
      default-days: 7

  # 外部Actionも依存関係なので、同じように更新を管理する
  - package-ecosystem: "github-actions"
    directory: "/"
    schedule:
      interval: "weekly"
    cooldown:
      default-days: 7
```

### 10.2 npmへ公開している場合

| 対策 | 効果 | 限界 |
|---|---|---|
| Trusted publishing | 長期トークンを保存せず公開できる | CI自体が乗っ取られると悪用される |
| Staged publishing | 人が2FAで承認するまで公開されない | 承認者が中身を確認する必要がある |
| トークンによる公開の禁止 | 盗まれたトークンの悪用を防ぐ | 移行作業が必要 |

来歴証明（provenance）は「どのパイプラインで作られたか」を示すもので、そのパイプラインが無事だったことは保証しません [S29]。2FAを回避できる粒度指定トークンでの直接公開は、**2027年2月28日** の終了が目標とされています [S30]。該当する場合は早めに移行してください。

### 10.3 利用者が検証できるようにする

GitHubの成果物の証明（artifact attestations）を使うと、利用者は配布物の作成元を確認できます。

```bash
# ダウンロードしたファイルが、想定したリポジトリで作られたかを確認する
gh attestation verify ./app.tar.gz --repo OWNER/REPO
```

📖 このセクションで登場した用語

- 依存関係：自分のソフトウェアが利用する外部の部品
- CI：変更のたびに自動でテストやビルドをする仕組み
- 来歴証明：成果物がいつ、どこで作られたかを示す署名付き情報

---

## 第11章 Step 10：開発端末とAIエージェントを守る

💡 この章では、鍵やトークンが置かれる開発端末の守り方を説明します。

理由は、GitHub側の設定が正しくても、端末の認証情報が盗まれると正規の利用者として操作されるためです。2026年5月には、GitHub社の従業員端末が悪意あるVS Code拡張に侵害され、約3,800の社内リポジトリが持ち出されました [S31][S32]。

| 対策 | 理由 |
|---|---|
| エディタ拡張を必要なものに絞る | 拡張は自分の権限で動く |
| 拡張の自動更新に待ち時間を設ける | 改ざん版がすぐ入るのを防ぐ |
| 未知のプロジェクトは制限モードで開く | 開くだけで処理が動くことを防ぐ |
| トークンを短命にする | 盗まれても使える期間が短い |
| 本番用の秘密を端末に置かない | 被害の範囲を小さくする |
| OS、Git、gh、拡張を更新する | 既知の欠陥をふさぐ |

### AIコーディングエージェントを使う場合

- 外部PRに含まれる `CLAUDE.md`、`.claude/settings.json` などの設定は、**実行可能なコード** と同じように扱います。フックで命令を実行できる場合があるためです [S19]
- Issue本文やコメントには、AIへの不正な指示が混ざる可能性があります（プロンプトインジェクション）
- エージェントには、本番の秘密や、既定ブランチへの直接プッシュ権限を渡さないでください
- 信頼していないディレクトリで、エージェントにGit操作をさせないでください。隠れたGit設定が実行される恐れがあります [S8]

📖 このセクションで登場した用語

- AIコーディングエージェント：指示を受けてコード編集やコマンド実行をするAI
- プロンプトインジェクション：文章に命令を紛れ込ませてAIを誘導する攻撃

---

## 第12章 2025年から2026年の事例に学ぶ

💡 この章では、実際の事例と、本ガイドの対策との対応を確認します。

| 時期 | 事例 | 要点 | 対応する章 |
|---|---|---|---|
| 2025年3月 | tj-actions/changed-files | 広く使われるActionが改ざんされた [S15] | 第9章 |
| 2026年5月 | TanStack | 危険なトリガーとキャッシュ汚染が公開経路につながった [S33] | 第9章、第10章 |
| 2026年5月 | GitHub社内リポジトリ | 悪意ある拡張で端末の認証情報が盗まれた [S31] | 第11章 |
| 2026年12月14日 | Redis | 侵害されたGitHubトークンで悪意あるワークフローが追加された [S34] | 第3章、第9章 |
| 2026年12月18日から20日 | フォークPR攻撃 | `workflow_run` やプレビュー環境でコードが実行された [S19] | 第9章 |

Redisの事例では、公開リポジトリ側の悪意あるワークフローは承認待ちとなり、承認されませんでした。一方、内部リポジトリでは実行され、認証情報が露出しました [S34]。外部からの実行に人の承認を挟むことと、トークンの保護の両方が必要だと分かります。

📖 このセクションで登場した用語

- キャッシュ汚染：再利用される一時データに不正な内容を混ぜる攻撃
- 認証情報の露出：鍵やトークンが第三者に読める状態になること

---

## 第13章 総合チェックリスト

💡 この章では、優先順に作業を並べます。上から順に進めてください。

### 今日やること

| 確認 | 項目 | 章 |
|---|---|---|
| ☐ | パスキーを2つ登録し、リカバリーコードを保管した | 2 |
| ☐ | Gitとghを更新した | 4 |
| ☐ | 不要な鍵、トークン、連携アプリを削除した | 2、3 |
| ☐ | Push protectionが有効であることを確認した | 5 |
| ☐ | 漏れたときの手順を読んだ | 6 |

### 今週やること

| 確認 | 項目 | 章 |
|---|---|---|
| ☐ | SSH鍵にパスフレーズがある | 3 |
| ☐ | 細粒度で期限付きのトークンに移行した | 3 |
| ☐ | コミット署名を設定した | 7 |
| ☐ | 既定ブランチをルールセットで保護した | 8 |
| ☐ | `GITHUB_TOKEN` の既定を読み取り専用にした | 9 |
| ☐ | `pull_request_target` と `workflow_run` を点検した | 9 |

### 今月やること

| 確認 | 項目 | 章 |
|---|---|---|
| ☐ | Actionのロックファイルを導入した | 9 |
| ☐ | zizmorで検査した | 9 |
| ☐ | クラウド認証をOIDCに移行した | 9 |
| ☐ | プレビュー環境のフォークPR承認を有効にした | 9 |
| ☐ | 依存クールダウンを設定した | 10 |
| ☐ | エディタ拡張とAIエージェントの権限を棚卸しした | 11 |

プレビュー環境について、VercelにはフォークのPRに承認を求める「Git Fork Protection」があります [S35]。Netlifyは既定値が変わった後も、以前の緩い設定が残る場合があると報じられているため、設定を確認してください [S19]。

📖 このセクションで登場した用語

- 棚卸し：今ある権限や鍵を一覧にして、不要なものを見直す作業
- プレビュー環境：PRの内容を試しに公開して確認する一時的な環境

---

## 参考文献

本文の事実は、次の資料に基づきます（確認日：2026年12月28日）。コマンドや設定例の一部は、一般的な知識に基づく補足です。自分の環境で試してから本番に適用してください。

### 開発者・研究者の投稿

| 番号 | 著者と内容 | URL |
|---|---|---|
| S1 | Filippo Valsorda：OSS供給網侵害の振り返り調査 | https://words.filippo.io/compromise-survey/ |
| S6 | Andrew Nesbitt：Git 2.98.0を含む週次まとめ | https://nesbitt.io/2026/12/23/this-week-in-source-control.html |
| S8 | iter.ca：AIエージェントとGitの安全性 | https://iter.ca/post/llm-agent-git/ |
| S15 | Andrew Nesbitt：GitHub Actions is the weakest link | https://nesbitt.io/2026/04/28/github-actions-is-the-weakest-link |
| S26 | William Woodruff：zizmor開発リポジトリ | https://github.com/zizmorcore/zizmor/issues/2477 |
| S27 | William Woodruff：依存クールダウンの提言 | https://blog.yossarian.net/2025/11/21/We-should-all-be-using-dependency-cooldowns |

### 公式ドキュメント・公式告知

| 番号 | 内容 | URL |
|---|---|---|
| S2 | GitHub認証ドキュメント一覧 | https://docs.github.com/en/authentication |
| S3 | GitHubへの認証について | https://docs.github.com/en/enterprise-server@3.23/authentication/keeping-your-account-and-data-secure/about-authentication-to-github |
| S4 | GitHub CLIの期限付きトークン | https://blog.github.com/changelog/2026-12-16-github-cli-expiring-tokens-by-default-for-new-logins-ga/ |
| S7 | Git公式：gitsecurityboundary | https://git-scm.com/docs/gitsecurityboundary |
| S9 | 秘密検査とPush protectionの提供範囲 | https://blog.github.com/changelog/2026-12-22-secret-scanning-adds-a-detector-for-confluent/ |
| S10 | 機密データの削除手順 | https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/removing-sensitive-data-from-a-repository |
| S11 | コミット署名の検証 | https://docs.github.com/en/authentication/managing-commit-signature-verification/about-commit-signature-verification |
| S12 | 署名形式と検証状態 | https://docs.github.com/articles/about-gpg |
| S14 | gh secureのリポジトリ | https://github.com/GitHubSecurityLab/gh-secure |
| S16 | GitHub Actions安全利用リファレンス | https://docs.github.com/en/actions/reference/security/secure-use |
| S17 | actions/checkout v7の安全な既定値 | https://github.blog/changelog/2026-06-18-safer-pull_request_target-defaults-for-GitHub-actions-checkout/ |
| S18 | pull_request_targetの既定ブロック | https://github.blog/changelog/2026-11-02-pull_request_target-blocked-by-default-december-2 |
| S21 | ロックファイル一般提供 | https://github.blog/changelog/2026-10-28-github-actions-workflow-lockfiles-are-generally-available/ |
| S22 | ロックファイル公開プレビュー時の説明 | https://github.blog/changelog/2026-10-14-github-actions-workflow-lockfiles-in-public-preview/ |
| S23 | ロックファイルの解説 | https://docs.github.com/en/actions/concepts/security/workflow-dependency-lockfiles |
| S28 | Dependabotの既定クールダウン告知 | https://github.com/dependabot/dependabot-core/discussions/15582 |
| S30 | npmの公開方式に関する告知 | https://github.com/orgs/community/discussions/215216 |
| S35 | Vercelのセキュリティ設定 | https://vercel.com/docs/project-configuration/security-settings |
| S36 | ルールセットで使える規則（2026年12月31日閲覧） | https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets |
| S37 | リポジトリのGitHub Actions設定：非公開リポジトリのフォーク（2026年12月31日閲覧） | https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository |
| S38 | GitHub CLI：`gh auth logout`（2027年1月1日閲覧） | https://cli.github.com/manual/gh_auth_logout |
| S39 | GitHub CLI 2.106.0の変更点（2027年1月1日閲覧） | https://github.com/cli/cli/releases/tag/v2.106.0 |
| S40 | 許可したOAuthアプリの確認と取り消し（2027年1月1日閲覧） | https://docs.github.com/en/apps/oauth-apps/using-oauth-apps/reviewing-your-authorized-applications-oauth |
| S41 | Git公式：git-worktree の CONFIGURATION FILE（2027年1月1日閲覧） | https://git-scm.com/docs/git-worktree |

### 調査機関・報道・事例報告

| 番号 | 内容 | URL |
|---|---|---|
| S5 | Git 2.56.1の脆弱性修正 | https://vinish.dev/git-2-56-1-security-release-six-vulnerabilities |
| S13 | gh secureの発表を伝える記事 | https://www.helpnetsecurity.com/2026/12/09/gh-secure-github-repository-security/ |
| S19 | CSA：マージされないPRによるCI実行 | https://labs.cloudsecurityalliance.org/research/csa-research-note-unmerged-pull-request-ci-execution-gemini/ |
| S20 | StepSecurity：2026年12月の攻撃分析 | https://www.stepsecurity.io/blog/massimotest2028-pull-request-ci-attack |
| S24 | DevelopersIO：ロックファイル運用の実地検証 | https://dev.classmethod.jp/en/articles/github-actions-lockfile-ga-operations/ |
| S25 | GitHub新機能の週次まとめ（非公式） | https://github.com/meetmercedes/github-news/issues/7 |
| S29 | Databricks：悪意あるnpmパッケージ約5,400件の分析 | https://www.databricks.com/blog/what-5400-malicious-npm-packages-reveal-about-software-supply-chain-risk-2026 |
| S31 | Sophos：GitHub社内リポジトリ侵害 | https://sophos.com/blog/github-internal-repositories-breached |
| S32 | The Next Web：同事例の報道 | https://thenextweb.com/news/github-confirms-hackers-stole-thousands-of-internal-code-repositories-after-employee-installed-a-poisoned-vs-code-extension |
| S33 | npm供給網攻撃の解説：TanStack | https://ansaribilal.com/blog/npm-supply-chain-trusted-publishing-2026/ |
| S34 | Redis公式：セキュリティ事故の報告 | https://redis.io/blog/security-incident-redis-development-systems-122026/ |

### さらに学ぶための資料

| 内容 | URL |
|---|---|
| GitHub Security Lab：pwn requestの防ぎ方 | https://securitylab.github.com/resources/github-actions-preventing-pwn-requests/ |
| GitHub公式：pull_request_targetの安全な使い方 | https://docs.github.com/en/actions/reference/security/securely-using-pull_request_target |
| SafeDep：2026年12月の攻撃分析 | https://safedep.io/blog/fork-pull-request-secret-theft-gemini-cli-supabase |
