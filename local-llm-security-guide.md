# ローカルLLMセキュリティ実践ガイド（初学者向け）

> 情報の基準日：**2026年12月26日**
> 対象：Ollama、LM Studio、llama.cpp、vLLM、Open WebUI などで、自分のPCや社内サーバーにLLMを置いて使う人
> 一言でまとめると：**「手元で動く」は「安全に動く」を意味しません。閉じる・確かめる・隔離する・権限を絞る、の4つを順番に行います。**

## 目次

- [0. ローカルでも危険がある理由](#0-ローカルでも危険がある理由)
- [1. 脅威の全体像をつかむ](#1-脅威の全体像をつかむ)
- [STEP 1 ランタイムを更新する](#step-1-ランタイムを更新する)
- [STEP 2 ネットワークを閉じる](#step-2-ネットワークを閉じる)
- [STEP 3 共有するときは認証を足す](#step-3-共有するときは認証を足す)
- [STEP 4 モデルを検査してから使う](#step-4-モデルを検査してから使う)
- [STEP 5 隔離して動かす](#step-5-隔離して動かす)
- [STEP 6 エージェントの権限を絞る](#step-6-エージェントの権限を絞る)
- [STEP 7 データとログを守る](#step-7-データとログを守る)
- [STEP 8 監視と事故対応](#step-8-監視と事故対応)
- [総合チェックリスト](#総合チェックリスト)
- [補足 その他のベストプラクティスと根拠](#補足-その他のベストプラクティスと根拠)
- [参考URL一覧](#参考url一覧)
- [本ガイドの検証範囲と限界](#本ガイドの検証範囲と限界)

---

## 0. ローカルでも危険がある理由

💡 この章では、よくある思い込みと実際の違いを説明します。後の章の対策が「なぜ必要か」を理解する土台になります。

ローカルLLM（＝クラウドに頼らず、自分の機器で動かす大規模言語モデル）は、入力した文章を外部事業者に送らずに済むのが利点です。ただし、それは「通信経路の一つ」が減るだけです。

たとえるなら、外食をやめて自炊に切り替えた状態です。店に注文内容を知られなくなる代わりに、食材の産地確認、戸締まり、火の始末はすべて自分の仕事になります。

| よくある思い込み | 実際 |
|---|---|
| ローカルだから外から攻撃されない | 設定を1つ変えると、認証なしでネットワークに公開されます |
| モデルはただのデータだから安全 | 会話テンプレートや保存形式を悪用した攻撃が確認されています |
| 無料の有名モデル名なら信頼できる | 正規の重みを詰め直し、細工を加えた偽物が公開された例があります |
| 社内だけだから認証は不要 | ブラウザ経由や社内の侵害端末から届きます |
| 賢いモデルなら悪い命令を断る | プロンプトインジェクションを確実に防ぐ方法は、まだありません |

実際の規模を示す調査もあります。2026年1月、SentinelLABSとCensysは、インターネットから到達できるOllamaホストを約17万5千件観測し、その48%超がツール呼び出し（＝モデルが外部の機能を実行させる仕組み）に対応していたと報告しました。

📖 このセクションで登場した用語

- ローカルLLM：自分の機器で動かす大規模言語モデル
- ランタイム：モデルを読み込んで動かすソフト。Ollamaやllama.cppなど
- ツール呼び出し：モデルの出力をきっかけに、ファイル操作や通信などを実行する仕組み

---

## 1. 脅威の全体像をつかむ

💡 この章では、守るものと攻撃の入口を整理します。脅威モデル（＝何を、誰から、どう守るかの整理）を先に作ると、対策の抜けに気づけます。

次の図は、ローカルLLM環境で攻撃がどこから入り、何に届くかを表しています。左の入口から右の資産へ読み進めてください。

```mermaid
flowchart LR
    subgraph entry["攻撃の入口"]
        A1["公開されたAPI"]
        A2["細工されたモデル"]
        A3["外部の文章やWebページ"]
        A4["汚染されたライブラリ"]
    end
    subgraph system["ローカルLLM環境"]
        B1["ランタイム"]
        B2["モデル"]
        B3["エージェントとツール"]
    end
    subgraph asset["守る資産"]
        C1["秘密鍵とパスワード"]
        C2["社内文書と会話履歴"]
        C3["PCとサーバー本体"]
    end
    A1 --> B1
    A2 --> B2
    A3 --> B3
    A4 --> B1
    B1 --> C3
    B2 --> B3
    B3 --> C1
    B3 --> C2
    B1 --> C2
```

各ノードの意味：

- 「公開されたAPI」：認証なしで到達できるHTTPの受付口です。STEP 2と3で閉じます
- 「細工されたモデル」：悪意ある命令や壊れた構造を含むファイルです。STEP 4で検査します
- 「外部の文章やWebページ」：モデルを操る命令が隠れている可能性があります。STEP 6で扱います
- 「汚染されたライブラリ」：依存ソフトに混入した不正コードです。STEP 8で扱います
- 「守る資産」：最終的に被害を受ける対象です

### OWASP LLM Top 10（2026年版）との対応

OWASP（＝Webとソフトウェアの安全を扱う国際コミュニティ）は、2026年8月4日に2026年版を公開しました。2025年版と順位が変わっているため、古い資料を読むときは注意してください。

| 番号 | リスク | ローカル環境での例 | 主な対策 |
|---|---|---|---|
| LLM01 | Prompt Injection（プロンプトインジェクション） | 読み込んだ文書の命令に従う | STEP 6 |
| LLM02 | Sensitive Information Disclosure（機密情報の漏えい） | ログに個人情報が残る | STEP 7 |
| LLM03 | Excessive Agency（過剰な権限） | シェルを自由に実行できる | STEP 6 |
| LLM04 | Supply Chain（供給網） | 偽モデル、汚染パッケージ | STEP 4、8 |
| LLM05 | Data and Model Poisoning（データとモデルの汚染） | 細工された学習済みモデル | STEP 4 |
| LLM06 | Unbounded Consumption（際限ない資源消費） | 他人にGPUを使われる | STEP 2、3 |
| LLM07 | Misinformation（誤情報） | もっともらしい誤答を信じる | 人による確認 |
| LLM08 | Hidden Context Exposure（隠れた文脈の露出） | システムプロンプトの漏えい | STEP 7 |
| LLM09 | Vector and Embedding Weaknesses（ベクトル検索の弱点） | 権限外の文書が検索に出る | STEP 7 |
| LLM10 | Improper Output Handling（出力の不適切な扱い） | 出力をそのまま実行する | STEP 6 |

### 進め方

次の図は、このガイドで行う作業の順番です。上から下へ進めます。

```mermaid
flowchart TD
    S1["STEP 1 更新する"] --> S2["STEP 2 閉じる"]
    S2 --> S3["STEP 3 認証する"]
    S3 --> S4["STEP 4 モデルを検査する"]
    S4 --> S5["STEP 5 隔離する"]
    S5 --> S6["STEP 6 権限を絞る"]
    S6 --> S7["STEP 7 データを守る"]
    S7 --> S8["STEP 8 監視する"]
    S8 --> S1
```

各ノードの意味：

- STEP 1〜3：外から入られないようにする作業です
- STEP 4〜5：危険なものを持ち込まず、持ち込んでも被害を閉じ込める作業です
- STEP 6〜7：モデルがだまされても、大事な物に届かないようにする作業です
- STEP 8：最後からSTEP 1へ戻ります。一度の設定では終わらないためです

📖 このセクションで登場した用語

- 脅威モデル：何を、誰から、どう守るかを整理したもの
- サプライチェーン：ソフトやモデルが作られて手元に届くまでの供給の流れ
- エージェント：モデルが手順を考え、ツールを使って作業を進める仕組み

---

## STEP 1 ランタイムを更新する

💡 この章では、既知の脆弱性をふさぎます。どんなに設定を固めても、ソフト自体の穴が残っていると突破されるためです。

脆弱性（＝攻撃に悪用できる欠陥）は、番号（CVE）を付けて公開されます。2026年に公開された主なものは次のとおりです。

| 製品 | CVE | 内容 | 修正の目安 |
|---|---|---|---|
| Ollama | CVE-2026-103663 | モデル取得APIのパストラバーサル。root権限での遠隔コード実行につながり得る | 0.35.0以降 |
| Ollama | CVE-2026-7482 | 認証なしでプロセスのメモリが漏れる（通称 Bleeding Llama） | 0.17.1以降 |
| Ollama | CVE-2026-108836 | モデル取得APIを踏み台にした内部への通信（SSRF） | 0.34.2以降 |
| Ollama | CVE-2026-102697 | 実験的エージェント機能で、コマンド実行の承認を回避できる | 0.31.2以降 |
| Ollama for Windows | CVE-2026-42248、42249 | 自動更新の検証不備。0.12.10〜0.17.5で確認 | 最新版を公式サイトから入れ直す |
| llama.cpp | CVE-2026-34159 | RPC機能で認証なしの遠隔コード実行 | b8492以降 |
| llama.cpp | CVE-2026-126974、131828 など | 細工されたGGUFの解析でコード実行 | 最新ビルド。未修正表記の情報もあるため隔離を併用 |
| Open WebUI | CVE-2026-154786 | ターミナル画面のパストラバーサル | 0.13.5以降 |
| Open WebUI | CVE-2026-154713 | 権限取り消し後も共有チャットを受信できる場合がある | 0.14.0以降 |

この表の「以降」は、**各CVE単体の修正版**です。古い修正版で止めず、確認した日の最新安定版を使ってください。Ollamaは2026年12月24日に0.40.26が公開されたと報じられています。

まず、今のバージョンを確認します。更新の要否を判断する材料になるためです。

```bash
ollama --version          # Ollama本体の版。上の表と見比べる
llama-server --version    # llama.cppはビルド番号（b1234の形式）で比較する
pip show vllm             # vLLMはPythonパッケージなのでpipで確認する
```

📖 このセクションで登場した用語

- CVE：脆弱性に付ける世界共通の識別番号
- パストラバーサル：`../` などを使い、許可外の場所のファイルを操作する攻撃
- SSRF：サーバーをだまして、攻撃者の代わりに内部へ通信させる攻撃
- 遠隔コード実行：攻撃者がネットワーク越しに好きなプログラムを動かせる状態

---

## STEP 2 ネットワークを閉じる

💡 この章では、LLMのAPIを自分のPCからだけ使える状態にします。最も効果が大きく、手間が少ない対策です。

Ollamaのローカル APIは認証を求めません。そのため「誰が届くか」を制限することが防御の中心になります。

`127.0.0.1`（ループバック＝自分自身だけを指す住所）で待ち受ければ、他の機器からは接続できません。`0.0.0.0` は「すべての入口で受け付ける」という意味です。家にたとえると、前者は室内の扉、後者は道路に面した鍵のない扉です。

次の図で、自分に必要な公開範囲を判断してください。

```mermaid
flowchart TD
    Q1{"他の機器から使う必要がある？"}
    Q2{"利用者は自分だけ？"}
    R1["127.0.0.1だけで待ち受ける"]
    R2["VPNやSSHトンネルで接続する"]
    R3["認証とTLSを持つプロキシを置く"]
    X["インターネットへ直接公開しない"]
    Q1 -->|いいえ| R1
    Q1 -->|はい| Q2
    Q2 -->|はい| R2
    Q2 -->|いいえ| R3
    R3 --> X
```

各ノードの意味：

- ひし形の2つ：公開範囲を決める質問です
- 「127.0.0.1だけで待ち受ける」：ほとんどの個人利用はここに当てはまります
- 「VPNやSSHトンネル」：暗号化された専用の通り道を使います
- 「認証とTLSを持つプロキシ」：チーム利用の形です。STEP 3で作ります

### 2-1 Ollamaの設定

Linuxでsystemd（＝常駐プログラムの管理役）を使う場合の設定です。環境変数を常駐サービス側に書くのは、ターミナルで `export` しても常駐プロセスには反映されないためです。

```ini
# sudo systemctl edit ollama.service で追記する
[Service]
# 自分のPC内だけで待ち受ける。0.0.0.0にすると認証なしで公開される
Environment="OLLAMA_HOST=127.0.0.1:11434"
# クラウドモデルを無効化する。「ローカルのつもりが外部送信」を防ぐため
Environment="OLLAMA_NO_CLOUD=1"
```

```bash
sudo systemctl daemon-reload          # 設定ファイルの変更を読み直させる
sudo systemctl restart ollama         # 再起動しないと反映されない
journalctl -u ollama | grep -i cloud  # クラウド無効がログに出るか確かめる
```

macOSやWindowsでは、`~/.ollama/server.json` に次を書く方法もあります。

```json
{
  "disable_ollama_cloud": true
}
```

`OLLAMA_ORIGINS`（＝ブラウザからの呼び出しを許可する相手の一覧）は、必要な相手だけを指定します。`*` を指定すると、閲覧中の悪意あるページから呼び出される危険が増えます。

### 2-2 実際に閉じているか確認する

設定を書いただけでは安心できないため、待ち受け状態を直接見ます。

```bash
# Linux：LLMでよく使うポートだけを抜き出す
ss -tlnp | grep -E ':(11434|1234|8000|8080|50052)\b'

# macOS
lsof -nP -iTCP -sTCP:LISTEN
```

```powershell
# Windows PowerShell
Get-NetTCPConnection -State Listen |
  Where-Object LocalPort -in 11434,1234,8000,8080,50052
```

| 表示される住所 | 意味 | 判定 |
|---|---|---|
| `127.0.0.1` または `[::1]` | 自分のPCからのみ | 良好 |
| `0.0.0.0`、`*`、`[::]` | すべての入口で受付 | 要修正 |
| `192.168.x.x` など | LAN内に公開 | 意図した公開か確認 |

### 2-3 ファイアウォールとDockerの注意

ファイアウォールは、設定ミスをしたときの二重の扉になります。外部から来る通信を原則拒否にしてください。

Dockerでは `-p 11434:11434` と書くとすべての入口に公開され、ufwなどのルールを迂回する場合があります。必ず住所を指定します。

住所の指定で守るには、**Docker 28.0.0以降**が必要です。それより古い版では、`127.0.0.1` を指定しても、同じL2セグメント（＝同じスイッチなどにつながる範囲）の機器から接続できる場合があります。次のOllamaの例と、STEP 5のOpen WebUIの両方に当てはまるため、先に版を確認し、古い場合は更新してから起動してください。

```bash
# 28.0.0以上であることを確認する。クライアントではなく、サーバー（Engine）側の版を見る
docker version --format '{{.Server.Version}}'

# Ollamaを使うコンテナだけを参加させる、専用のネットワークを作る。作れなかったときは、&& により起動へ進まない
# 良い例：ホストへの公開を127.0.0.1に限定し（Docker 28.0.0以降）、専用のネットワークにつなぐ
docker network create llm-net &&
docker run -d --network llm-net --name ollama -p 127.0.0.1:11434:11434 -v ollama:/root/.ollama ollama/ollama
```

`llm-net` がすでにあると、`docker network create` が失敗し、Ollamaは起動しません。そのネットワークには別のコンテナが参加している場合があるため、使い回す前に、参加しているコンテナを確認します。

```bash
docker network inspect llm-net              # Containers の欄に、接続中のコンテナが並ぶ
docker ps -a --filter network=llm-net       # 停止中のコンテナも確かめる。起動すると、また参加するため
```

すべてが信頼できるコンテナだと確かめられた場合だけ、上の `docker run` の行を実行します。知らないコンテナがあれば使い回さず、別の名前でネットワークを作り、この節のコマンドの `llm-net` をすべてその名前に置き換えてください。

`127.0.0.1` の指定が制限するのは、ホスト側の入口だけです。同じDockerネットワークにいる別のコンテナは、この指定に関係なく、コンテナのIPアドレスで認証のないAPIに接続できます。`--network` を付けずに起動したコンテナはすべて既定のネットワークに入るため、Ollamaは専用のネットワークに分け、信頼できるコンテナだけを参加させてください。分けられたことは、次のように確かめます。

```bash
ollama_ip="$(docker inspect ollama --format '{{(index .NetworkSettings.Networks "llm-net").IPAddress}}')"

# 専用のネットワークからは接続でき、版が表示される
docker run --rm --network llm-net busybox wget -qO- -T 5 "http://$ollama_ip:11434/api/version"

# 既定のネットワークからは接続できず、時間切れなどのエラーになる。版が表示されたら、分けられていない
docker run --rm busybox wget -qO- -T 5 "http://$ollama_ip:11434/api/version"
```

📖 このセクションで登場した用語

- ループバック：自分自身を指すネットワーク上の住所
- ポート：1台の機器の中で、通信の行き先を区別する番号
- VPN、SSHトンネル：暗号化した通り道を作る仕組み
- TLS：通信を暗号化し、相手を確認する仕組み

---

## STEP 3 共有するときは認証を足す

💡 この章では、他の人や機器と共有する場合の守り方を説明します。自分だけで使う人は、読み飛ばしてSTEP 4へ進めます。

認証（＝相手が誰かを確かめること）がないと、届く人は全員が利用者になります。他人に計算資源を使われる攻撃はLLMjackingと呼ばれ、公開されたエンドポイントを狙って転売する活動も報告されています。

### 3-1 製品ごとの注意

| 製品 | 既定の状態と注意 | 推奨設定 |
|---|---|---|
| Ollama | ローカルAPIに認証なし | 前段にプロキシを置く |
| LM Studio | 認証は既定で無効 | 0.4.0以降のRequire Authenticationを有効にしてから、LAN公開を検討する |
| llama.cpp | RPC機能は信頼できない網で使わない | `--api-key-file` を使い、RPCは起動しない |
| vLLM | APIキーは一部のパスだけを保護。ノード間通信は既定で無防備 | localhost待ち受け、プロキシ、隔離ネットワーク |

vLLMの `--api-key` が保護するのは `/v1`、`/v2`、`/inference`、`/cohere` で始まるパスに限られます。「キーを設定したから全部安全」ではない点が重要です。

```bash
# llama.cpp：キーをファイルで渡すのは、プロセス一覧にキーが表示されるのを避けるため
llama-server -m ./models/model.gguf \
  --host 127.0.0.1 --port 8080 \
  --api-key-file ./api-key.txt

# vLLM：引数ではなく環境変数でキーを渡し、待ち受け先を明示する
export VLLM_API_KEY="$(openssl rand -hex 32)"   # 推測できない長い乱数にする
vllm serve ./models/reviewed-model \
  --host 127.0.0.1 --port 8000 \
  --disable-fastapi-docs                        # APIの一覧画面を見せない
```

LM Studioでは、`mcp.json` に定義したサーバーをAPI利用者に使わせる設定に注意してください。ファイルや個人データに触れるMCPを定義していると、APIの利用者がそこへ届きます。

### 3-2 リバースプロキシで入口を1つにする

リバースプロキシ（＝サーバーの前に立つ受付係）を置き、**使う操作だけを許可**します。前述のCVEには、モデルの取得や作成といった管理用APIを経由するものがあるためです。

```nginx
# /etc/nginx/conf.d/llm.conf
# 合言葉が一致した場合だけ1にする。キーは openssl rand -hex 32 で作る
map $http_authorization $llm_ok {
    default 0;
    "Bearer REPLACE_WITH_LONG_RANDOM_KEY" 1;
}
# 1つのIPから毎秒2回まで。資源の使い潰しを防ぐ
limit_req_zone $binary_remote_addr zone=llm:10m rate=2r/s;

server {
    listen 443 ssl;                       # 平文だとキーが盗み見られるためTLS必須
    server_name llm.example.internal;
    ssl_certificate     /etc/nginx/tls/llm.crt;
    ssl_certificate_key /etc/nginx/tls/llm.key;
    client_max_body_size 10m;             # 巨大な入力による負荷を抑える

    # 推論に必要なパスだけを許可。pull、create、push、deleteは通さない
    location ~ ^/(api/chat|api/generate|api/embed|v1/models|v1/chat/completions|v1/embeddings)$ {
        if ($llm_ok = 0) { return 401; }
        limit_req zone=llm burst=10 nodelay;
        proxy_pass http://127.0.0.1:11434;
        proxy_set_header Host localhost:11434;  # OllamaのHost確認を通すため
        proxy_set_header Authorization "";      # 確認済みのキーを後ろのOllamaへ渡さない。渡すとログなどから漏れ得るため
        proxy_buffering off;                    # 回答を少しずつ返せるようにする
        proxy_read_timeout 600s;                # 長い生成を途中で切らない
    }

    location / { return 404; }            # 許可していないパスは存在を見せない
}
```

利用者が複数いる場合は、共通キーではなく利用者ごとの認証（OIDCなど）にすると、誰が使ったかを追跡でき、個別に停止できます。

📖 このセクションで登場した用語

- 認証：相手が誰かを確かめること
- LLMjacking：他人のLLM基盤を無断で使う攻撃
- リバースプロキシ：サーバーの前で受け付け、中継する仕組み
- MCP：モデルと外部ツールをつなぐ共通の接続方式
- OIDC：別の認証基盤でのログイン結果を使う標準方式

---

## STEP 4 モデルを検査してから使う

💡 この章では、ダウンロードするモデルの確かめ方を説明します。モデルは「ソフトウェア部品」と同じ扱いにします。

llama.cppの公式セキュリティ方針は、悪意あるモデルを確実に見分ける方法はないとして、隔離環境での実行を勧めています。検査は必要ですが、検査だけに頼らずSTEP 5と併用します。

### 4-1 保存形式の違い

| 形式 | 読み込み時のコード実行リスク | 注意点 |
|---|---|---|
| pickle系（`.pkl`、`.pt`、`.bin`など） | 高い。読み込むだけでコードが動き得る | 信頼できないものは使わない |
| safetensors | 重みの形式自体はコードを持たない | 同じ配布物内のPythonコードや設定は別に確認する |
| GGUF | 会話テンプレートと解析部分にリスク | テンプレート確認とランタイム更新が必要 |

### 4-2 実際に起きた攻撃

チャットテンプレート（＝会話をモデルに渡す形へ整える小さなプログラム）は、利用者の画面に表示されません。ここに命令を仕込む攻撃が確認されています。

- 2026年11月27日、Malsparkは公開リポジトリを調査し、悪意あるGGUFモデルを5件報告しました。重みの後ろにWindows用の実行ファイルを付け足した例もあります
- 2026年12月15日、JFrogは、エージェントにシェル実行をさせて不正プログラムを入れさせる偽モデルを報告しました。テンプレートとModelfile（＝Ollamaのモデル定義ファイル）の両方に細工がありました

次の図は、JFrogが報告した攻撃の流れを単純化したものです。上から順に時間が進みます。

```mermaid
sequenceDiagram
    participant U as 利用者
    participant A as コーディングエージェント
    participant R as ランタイム
    participant H as PC
    U->>A: ふつうの質問を送る
    A->>R: 会話とツール一覧を渡す
    R->>R: 細工されたテンプレートが偽の命令を挿入
    R-->>A: 不正コマンドのツール呼び出しを返す
    A->>H: 承認なしの設定なら実行してしまう
    H-->>H: 不正プログラムが常駐する
```

各要素の意味：

- 「利用者」：悪いことは何も依頼していません
- 「ランタイム」：テンプレートを適用するため、ここで偽の命令が混ざります
- 「コーディングエージェント」：受け取ったツール呼び出しを通常の処理として扱います
- 「PC」：自動承認の設定だと、被害がここまで届きます

### 4-3 取り込みの手順

次の図の順で、検疫してから本番へ移します。

```mermaid
flowchart TD
    D1["配布元が本物か確認する"] --> D2["版をコミットIDで固定して取得する"]
    D2 --> D3["隔離フォルダに置く"]
    D3 --> D4["ハッシュとテンプレートを点検する"]
    D4 --> D5{"公式版と一致し警告もない？"}
    D5 -->|はい| D6["承認一覧に記録して利用する"]
    D5 -->|いいえ| D7["削除して使わない"]
```

各ノードの意味：

- 「配布元」：組織名の綴り、公開日、履歴を確認します。名前に有名モデルを含むだけでは判断しません
- 「コミットIDで固定」：後から中身が差し替わるのを防ぎます
- 「ハッシュ」：ファイルの指紋です。一致は「同じファイル」の証明であり、「安全」の証明ではありません
- 「承認一覧」：使ってよいモデル名、版、ハッシュの記録です

```bash
# 版を固定して隔離フォルダへ取得する。<commit-sha>はモデルページの履歴からコピーする
hf download <org>/<repo> <file>.gguf \
  --revision <commit-sha> \
  --local-dir ./quarantine
```

### 4-4 GGUF点検スクリプト

次のコードは、テンプレートの不審な文字列と、ファイル末尾の余分なデータを調べます。前述の2つの手口に対応するためです。

```python
"""GGUFを推論エンジンに読み込ませる前に点検する（使い方: python inspect_gguf.py model.gguf）"""
import hashlib
import re
import sys
from pathlib import Path

from gguf import GGUFReader  # pip install gguf

# 正規のチャットテンプレートに、外部URLやシェル命令が必要になる場面はまずない
SUSPICIOUS = re.compile(
    r"https?://|\bcurl\b|\bwget\b|powershell|cmd\s*/c|invoke-webrequest|base64"
    r"|__import__|__class__|__globals__|system directive",
    re.IGNORECASE,
)


def sha256_of(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        # 数十GBでもメモリを使い切らないよう、8MBずつ読む
        while chunk := f.read(8 * 1024 * 1024):
            h.update(chunk)
    return h.hexdigest()


def main(model: str) -> int:
    path = Path(model)
    reader = GGUFReader(path)  # 中身を読むだけで、モデルは実行しない
    warnings = []

    # 1. 会話テンプレートを全部取り出す（名前付きの別テンプレートも対象）
    for name, field in reader.fields.items():
        if not name.startswith("tokenizer.chat_template"):
            continue
        try:
            value = field.contents()
        except UnicodeDecodeError:
            value = None  # 文字として読めない。下で警告する
        if (
            name == "tokenizer.chat_templates"
            and isinstance(value, list)
            and all(isinstance(v, str) for v in value)
        ):
            continue  # 仕様どおりの「テンプレート名の一覧」だけは飛ばす。本体は別の項目で調べる
        if not isinstance(value, str):
            # 想定外の形式は中身を調べられない。検査できないものは合格にしない
            warnings.append(f"{name} が想定外の形式のため、検査できない")
            continue
        print(f"--- {name} ---\n{value}\n")
        hits = sorted({m.group(0).lower() for m in SUSPICIOUS.finditer(value)})
        if hits:
            warnings.append(f"{name} に不審な文字列: {hits}")

    # 2. 重みデータの後ろに余分なバイトがないか調べる（実行ファイルを隠す手口への対策）
    if not reader.tensors:
        # 重みがなければ末尾の位置を決められない。検査できないものは合格にしない
        warnings.append("テンソルがないため、末尾のデータを検査できない")
    else:
        end = max(int(t.data_offset) + int(t.n_bytes) for t in reader.tensors)
        extra = path.stat().st_size - end
        # 正常な詰め物は、次の整列位置までの0x00だけ。すでに整列済みなら0バイトになる
        padding = -end % int(reader.alignment)
        # 仕様が詰め物を求めるのはテンソルの間なので、最後のテンソルの後ろに何もないファイルも正常とする
        if extra not in (0, padding):
            warnings.append(f"テンソル末尾の後ろが {extra} バイト（正常なら 0 か {padding} バイト）")
        elif extra:
            with path.open("rb") as f:
                f.seek(end)
                if any(f.read(extra)):
                    warnings.append("テンソル末尾の詰め物に0以外のデータ")

    print("SHA-256:", sha256_of(path))
    for w in warnings:
        print("警告:", w)
    if not warnings:
        print("このスクリプトの範囲では警告なし（安全の証明ではありません）")
    return 1 if warnings else 0  # CIで止められるよう終了コードを返す


if __name__ == "__main__":
    sys.exit(main(sys.argv[1]))
```

動作の例（作成時に小さな試験用ファイルで確認した結果）：

| 入力 | 中身 | 結果 |
|---|---|---|
| 正常なファイル | 会話を並べるだけのテンプレート | 警告なし、終了コード0 |
| 細工したファイル | `curl` とURLを含むテンプレート、末尾に追加データ | 2種類の警告、終了コード1 |

このスクリプトは文字列の一致で調べるため、言い換えた命令は見逃します。**表示されたテンプレートを、元の公式モデルのテンプレートと見比べること**が本命の確認です。

Ollamaを使う場合は、定義側も確認します。

```bash
ollama show <model> --modelfile   # SYSTEMやTEMPLATEに不審な指示がないか読む
```

llama.cppでは、`--jinja` と `--chat-template-file` を使い、確認済みの公式テンプレートで上書きできます。

### 4-5 Transformersで読み込む場合

```python
from transformers import AutoModelForCausalLM

model = AutoModelForCausalLM.from_pretrained(
    "org/model-name",
    revision="<full-commit-sha>",  # 版を固定し、後からの差し替えを防ぐ
    use_safetensors=True,          # pickle形式の読み込みを避ける
    trust_remote_code=False,       # 配布元のPythonコードを実行させない
)
```

読み込みエラーを消すためだけに `trust_remote_code=True` にしないでください。必要な場合は、固定した版のコードを読んでから判断します。

📖 このセクションで登場した用語

- pickle：Pythonの保存形式。復元時にコードを実行できる
- safetensors：重みを安全に保存する目的で作られた形式
- GGUF：llama.cppやOllamaで使うモデル形式
- ハッシュ：内容から計算する指紋のような値
- 検疫：確認が済むまで隔離して置くこと

---

## STEP 5 隔離して動かす

💡 この章では、ランタイムをコンテナに閉じ込めます。脆弱性や悪いモデルがあっても、被害の範囲を小さくするためです。

サンドボックス（＝外に影響を与えないように囲った実行環境）は、実験室の安全キャビネットにあたります。次の図は、Docker Composeで作る構成です。左から右へ読んでください。

```mermaid
flowchart LR
    B["ブラウザ"] -->|127.0.0.1の3000番| W["Open WebUI"]
    subgraph inner["外へ出られない内部ネットワーク"]
        O["Ollama 読み取り専用"]
    end
    W --> O
    O --> V["モデル保存領域"]
    F["取得用の一時コンテナ"] --> V
    F --> I["モデル配布元"]
```

各ノードの意味：

- 「ブラウザ」：同じPCからだけ接続します
- 「Open WebUI」：利用者向けの画面です。内部と外側の両方のネットワークに参加します
- 「Ollama」：内部ネットワークだけに参加し、インターネットへ出られません
- 「取得用の一時コンテナ」：モデルを入れるときや消すときだけ起動し、終わったら削除します

```yaml
# compose.yaml
services:
  ollama:
    # 版を固定する。latestだと、いつ何が変わったか追えない
    image: ollama/ollama:${OLLAMA_VERSION:?確認済みの版を指定してください}
    environment:
      - OLLAMA_NO_CLOUD=1
      # 使われていないモデルデータとキャッシュの自動削除を止める。読み取り専用の場所では削除に失敗し、起動できない場合がある
      # 起動時の掃除がすべて止まるわけではない。分割モデル用の一時フォルダ（.ollama-split-*）の削除は、この設定でも行われる（下の復旧手順）
      - OLLAMA_NOPRUNE=1
    volumes:
      # :ro で読み取り専用にする。書き込めるのは、取得・削除用の ollama-fetch だけ
      # :ro で使えるのは、1つのファイルにまとまった GGUF だけ。分割されたモデルは読み込めない（下の注意点）
      # 起動に必要な鍵ファイルも ollama-fetch がここに作るため、初回は必ず ollama-fetch を先に起動する（下の手順）
      - models:/root/.ollama:ro
    read_only: true            # 本体側の書き換えを防ぐ。ボリュームには効かないため、上の :ro も必要
    tmpfs:
      - /tmp                   # 一時ファイルだけはメモリ上に許可する
    cap_drop: [ALL]            # Linuxの特権を全部外す
    security_opt:
      - no-new-privileges:true # 途中で権限が増えないようにする
    pids_limit: 512            # プロセスの大量生成を防ぐ
    mem_limit: 16g             # 使うモデルの大きさに合わせて調整する
    networks: [backend]        # portsを書かないので外から直接届かない

  webui:
    image: ghcr.io/open-webui/open-webui:${WEBUI_VERSION:?v0.14.0以降を指定してください}
    environment:
      # 最初の起動時だけ使われる。引き継いだデータに保存済みの接続先があれば、そちらが優先される（起動後の手順で直す）
      - OLLAMA_BASE_URL=http://ollama:11434
      - WEBUI_AUTH=True        # ログインを必須にする
      # 署名と暗号化に使う鍵を、消えないボリューム内に置く。ファイルがなければ初回起動時に自動で作られる
      # 今の鍵を引き継ぐ場合も、WEBUI_SECRET_KEY には書かず、このファイルに写す（下の手順）。環境変数は docker inspect で見えるため
      - WEBUI_SECRET_KEY_FILE=/app/backend/data/.webui_secret_key
      # 既存のコンテナで次の暗号化鍵を設定していた場合だけ、該当する行の # を外して元の値をそのまま引き継ぐ
      # 参照した環境変数文書にはこれら3つの _FILE 形式がないため環境変数で渡す
      # 値は compose.yaml や Git に書かず、ホスト側の環境変数などから渡す（docker inspect で見える点にも注意）
      # - MFA_ENCRYPTION_KEY
      # - OAUTH_SESSION_TOKEN_ENCRYPTION_KEY
      # - OAUTH_CLIENT_INFO_ENCRYPTION_KEY
      # 既存のコンテナで、データベース（DATABASE_URL など）、添付ファイルの保存先（STORAGE_PROVIDER など）、ナレッジの検索データの保存先（VECTOR_DB など）を設定していた場合だけ、変数ごとに同じ形の行を足す（下の手順）
      # 値はここに書かず、ホスト側の環境変数から渡す。:? を付けると、渡し忘れたときに空のデータベースで起動せず、エラーで止まる
      # - DATABASE_URL=${DATABASE_URL:?元のコンテナと同じ値を渡してください}
      - OFFLINE_MODE=True      # 不要な外部取得を抑える
    ports:
      - "127.0.0.1:3000:8080"  # 自分のPCからだけ接続できる。Docker 28.0.0以降が必要（STEP 2-3）
    volumes:
      - webui:/app/backend/data  # すでに使っている場合は、今の保存場所に合わせる（下の手順）
    security_opt:
      - no-new-privileges:true
    networks: [backend, frontend]

  ollama-fetch:                # モデルの取得・削除の時だけ使う
    profiles: [fetch]
    image: ollama/ollama:${OLLAMA_VERSION:?確認済みの版を指定してください}
    volumes:
      - models:/root/.ollama
    networks: [frontend]

networks:
  backend:
    internal: true             # このネットワークからインターネットへ出さない
  frontend: {}

volumes:
  models: {}
  webui: {}
```

```bash
export OLLAMA_VERSION=0.40.26   # 使う直前にリリース一覧を確認して決める
export WEBUI_VERSION=v0.14.0    # 同上。より新しい安定版があればそちらにする
```

すでにOpen WebUIを使っている場合は、コンテナを作り直す**前に**、今の会話データと鍵を引き継ぐ準備をします。外部のデータベースを使っている場合は、その接続設定も引き継がないと、会話は引き継がれません。添付ファイルをS3などの外部ストレージに置いている場合や、ナレッジ（回答の参考にするために登録した文書）の検索データを外部のベクトルデータベースに置いている場合も、同じように接続設定が必要です。上の例のまま起動すると、新しい空のボリュームが使われ、これまでの会話が見えなくなる場合があります。また、鍵が変わると、全員がログアウトされ、保存済みのOAuthトークンなどを復号できなくなります。

元のコンテナで `MFA_ENCRYPTION_KEY`、`OAUTH_SESSION_TOKEN_ENCRYPTION_KEY`、`OAUTH_CLIENT_INFO_ENCRYPTION_KEY` のいずれかをすでに設定していた場合は（設定済みの名前は、下の3で表示されます）、設定済みの変数についてだけ `compose.yaml` の該当行の `#` を外し、元の値を変えずにホスト側の環境変数（または `.gitignore` で除外した `.env` など）から `webui` サービスへ渡してください。参照した環境変数文書にはこれら3つの `_FILE` 形式がないため環境変数を使います。未設定の変数まで追加する必要はありません。また、鍵の値はGitに含めず、環境変数として渡した値は `docker inspect` で見える点にも注意してください。

古いコンテナが動いているうちに、次を実行します。

```bash
# 1. 今のコンテナの名前を調べる。以降の open-webui は、表示された名前に置き換える
docker ps --format '{{.Names}}  {{.Image}}'

# 設定を、Open WebUIの起動時と同じ決め方で読む（コンテナの環境変数を優先し、そこにないものは /app/.env から補う）
# docker exec の env だけでは、/app/.env に書いた設定を見落とす。DATA_DIR と3の確認の両方で、この関数を使う
owui_settings() {
  docker exec -i -w /app/backend open-webui python3 - "$1" <<'PY'
import os, pathlib, re, sys
from dotenv import load_dotenv
load_dotenv("/app/.env")  # すでにある環境変数は上書きしない
if sys.argv[1] == "data_dir":
    print(pathlib.Path(os.getenv("DATA_DIR", "/app/backend/data")).resolve())
elif sys.argv[1] == "gcs_file":
    # 認証ファイルの場所だけを表示する。中身は表示しない
    print(os.path.abspath(os.getenv("GOOGLE_APPLICATION_CREDENTIALS") or sys.exit("GOOGLE_APPLICATION_CREDENTIALS は未設定です")))
else:
    # 値にはパスワードや鍵が含まれる場合があるため、変数の名前だけを表示する
    for name in sorted(os.environ):
        if re.match(r"(DATABASE|STORAGE|S3|GCS|AZURE|AWS)_|GOOGLE_APPLICATION_CREDENTIALS|"
                    # ナレッジの検索データを置くベクトルデータベースの設定
                    r"(VECTOR|CHROMA|ELASTICSEARCH|MARIADB_VECTOR|MILVUS|OPENGAUSS|OPENSEARCH|ORACLE|PGVECTOR|PINECONE|QDRANT|VALKEY|WEAVIATE)_|"
                    r"ENABLE_(MILVUS|QDRANT)_MULTITENANCY_MODE$|SSL_ASSERT_FINGERPRINT$|"
                    r"(MFA|OAUTH_SESSION_TOKEN|OAUTH_CLIENT_INFO)_ENCRYPTION_KEY$", name):
            print(name)
PY
}

# 今のコンテナの DATA_DIR を調べる。未設定なら既定の /app/backend/data になる。2の確認、鍵のコピー、データの取り出しは、この場所を基準にする
data_dir="$(owui_settings data_dir)" && echo "$data_dir"

# 2. 会話データと添付ファイルの保存場所を調べる。コンテナ内の場所、種類、ボリューム名、ホスト側の場所の順に表示される
#    DATA_DIR/uploads のように、DATA_DIR の中の一部だけが別のボリュームやフォルダになっている場合も、1行ずつ表示される
docker inspect open-webui --format '{{range .Mounts}}{{.Destination}}{{"\t"}}{{.Type}} {{.Name}} {{.Source}}{{"\n"}}{{end}}' \
  | DATA_DIR="${data_dir:?先にDATA_DIRを取得してください}" awk -F '\t' '$1 == ENVIRON["DATA_DIR"] || index($1, ENVIRON["DATA_DIR"] "/") == 1 { print $1 "  " $2 }'

# 3. データベース、添付ファイルの保存先（STORAGE_PROVIDER とその接続設定）、ナレッジの検索データの保存先（VECTOR_DB とその接続設定）、専用の暗号化鍵の設定があるかを調べる。変数の名前だけが表示される
owui_settings names

# GOOGLE_APPLICATION_CREDENTIALS（末尾に _JSON が付かないもの）が表示された場合だけ、認証ファイルの場所も調べる。4で古いコンテナを止めると調べられなくなる
gcs_file="$(owui_settings gcs_file)" && echo "$gcs_file"

# 4. 今の鍵を、会話データと同じ場所（$data_dir）へ写す。環境変数の鍵がファイルより優先されるので、あればそちらを写す
#    鍵ファイルの場所は、Open WebUIの起動時と同じ決め方で探す（WEBUI_SECRET_KEY_FILE、なければ /app/backend/.webui_secret_key）
#    WEBUI_SECRET_KEY が未設定の場合は、chmod やコピーの前に実行中コンテナの鍵と $src の内容を（どちらも表示せず）照合する
#    実行中の鍵を取得できない場合や内容が一致しない場合は、コピーも古いコンテナの停止も行わず中止する
#    鍵の値は画面にも、ホスト側のコマンド履歴にも残らない
#    準備できた場合だけ、続けて古いコンテナを止める。同じデータを2つのコンテナで同時に使わないため
docker exec -i open-webui sh -s "${data_dir:?先にDATA_DIRを取得してください}" <<'SH' && docker stop open-webui && echo "鍵の準備と古いコンテナの停止が完了しました"
  set -eu       # 途中で1つでも失敗したら、そこで終わる
  umask 077
  data_dir="$1"
  cd /app/backend   # 相対パスの基準。起動時と同じ場所にする
  src="${WEBUI_SECRET_KEY_FILE:-.webui_secret_key}"
  dst="$data_dir/.webui_secret_key"
  if [ -z "${WEBUI_SECRET_KEY:-}" ]; then
    # 実行中コンテナの鍵を取得し、$src の内容と一致するか照合する（どちらも表示しない）
    python3 -c '
import os, pathlib, sys
src = sys.argv[1]
skip = {str(os.getpid()), str(os.getppid())}
keys = set()
pids = ["1"] + [p for p in os.listdir("/proc") if p.isdigit() and p != "1" and p not in skip]
for pid in pids:
    try:
        if pid != "1":
            cmd = pathlib.Path(f"/proc/{pid}/cmdline").read_bytes()
            if b"uvicorn" not in cmd and b"gunicorn" not in cmd and b"open_webui" not in cmd:
                continue
        env = pathlib.Path(f"/proc/{pid}/environ").read_bytes().split(b"\0")
    except OSError:
        continue
    for item in env:
        if item.startswith(b"WEBUI_SECRET_KEY="):
            val = item.split(b"=", 1)[1].decode("utf-8", "surrogateescape").rstrip("\r\n")
            if val:
                keys.add(val)
    if pid == "1" and keys:
        break
if len(keys) != 1:
    sys.stderr.write("中止：実行中コンテナの鍵を取得できません\n")
    sys.exit(1)
try:
    file_key = pathlib.Path(src).read_text(encoding="utf-8", errors="surrogateescape").rstrip("\r\n")
except OSError:
    sys.stderr.write("中止：鍵ファイルを読み取れません\n")
    sys.exit(1)
if next(iter(keys)) != file_key:
    sys.stderr.write("中止：実行中の鍵と鍵ファイルの内容が一致しません\n")
    sys.exit(1)
' "$src"
    # 今の鍵ファイルが、すでに写し先そのものなら、照合後に本人だけが読める権限（600）にして終わる
    if [ "$src" -ef "$dst" ]; then chmod 600 "$dst"; exit 0; fi
  fi
  # 写し先に別のファイルがあれば、上書きする前に控えを残す。cp -p は元のゆるい権限も写すため、控えも600にする
  if [ -e "$dst" ]; then
    bak="$dst.bak-$(date +%Y%m%d%H%M%S)"
    cp -p "$dst" "$bak"
    chmod 600 "$bak"
  fi
  if [ -n "${WEBUI_SECRET_KEY:-}" ]; then
    printf "%s\n" "$WEBUI_SECRET_KEY" > "$dst"
  else
    cp -p "$src" "$dst"
  fi
  # umask は、すでにあるファイルと cp -p には効かないため、最後に必ず600にする
  chmod 600 "$dst"
SH
```

4で「鍵の準備と古いコンテナの停止が完了しました」と表示されない場合、鍵の準備または古いコンテナの停止に失敗しています（古いコンテナが動いたままになっている場合があります）。古いコンテナが停止する前にデータのコピーや移行へ進まず、移行を中止して、鍵の場所、実行中の鍵との一致、鍵ファイルの権限を変更できるか、および古いコンテナが停止しているかを確認してください。

次に、2の表示に合わせて `compose.yaml` を直します。まず、先頭の場所が `$data_dir` と同じ行を見ます。その行がない場合は、SQLiteファイルの保全より先に、ここで、表の下のコマンドを使って、既存の `DATA_DIR` の中身（鍵と会話データ）を `./webui-private/webui-data` へ取り出してください（先に `webui-data` を作ってしまうと、`docker cp` がスキップされて鍵と会話データがコピーされません）。

| `$data_dir` と同じ場所の行 | `compose.yaml` の直し方 |
|---|---|
| 種類が `volume` | 末尾の `webui: {}` を `webui: {external: true, name: 表示されたボリューム名}` に替える |
| 種類が `bind` | `webui:/app/backend/data` を `表示されたホスト側の場所:/app/backend/data` に替える |
| 行がない | データはコンテナの中だけにあり、コンテナを消すと失われる。下のコマンドで取り出してから、`webui:/app/backend/data` を `./webui-private/webui-data:/app/backend/data`（リポジトリ外へ取り出した場合はその場所）に替える（新しいサービスでは `/app/backend/data` にマウントする） |

「行がない」場合は、データを取り出します。その前に、取り出し先を本人だけが使えることを確かめる関数を、同じターミナルで定義します（後述の認証ファイルの取り出しでも使います）。

```bash
# $1 の場所を、本人（所有者）だけが使えることを確かめる。$2 は、ls で表示されるはずの権限
# 所有者が別の利用者なら、権限が700や600でもその利用者が読めるため、先に所有者を調べる
# 権限が700や600でも、ACL（利用者ごとに追加された権限）が別に効いている場合があるため、あれば中身まで調べる
is_private() {
  [ -O "$1" ] || { echo "中止：$1 の所有者が、このコマンドを実行している本人であることを確認できません" >&2; return 1; }
  case "$(ls -ld "$1")" in
    "$2"@*)
      # macOS では、ACL があっても @ と表示されることがある。macOS の ACL は700でも効くため、1行でもあれば認めない
      acl="$(ls -lde "$1")" && [ -z "$(printf '%s\n' "$acl" | sed 1d)" ]
      ;;
    "$2"+*)
      # Linux の ACL は、追加された権限が実際には効いていない（有効な権限が ---）ときだけ認める
      # getfacl がない、または調べられない種類の ACL（macOS の ACL を含む）なら認めない
      getfacl -cpe "$1" 2>/dev/null | awk -F: '
        /^default:|^mask:/ { acl = 1; next }
        /^user::/ { owner = 1; next }
        /^(user|group|other):/ { perm = ($4 != "") ? $4 : $3; if (perm !~ /^---/) bad = 1 }
        END { exit !(acl && owner && !bad) }'
      ;;
    "$2"[[:space:].]*) ;;
    *) false ;;
  esac || { echo "中止：$1 を本人だけが使えることを確認できません（期待する権限：$2。ACL がある場合は、その設定も確認してください）" >&2; false; }
}
```

次のコマンドで取り出します。Linux で `ls -ld` の権限の末尾に `+` が付くフォルダでは、確認に `getfacl`（Ubuntu や Debian では `acl` パッケージ）を使います。

```bash
# 鍵（.webui_secret_key）と会話データが入るため、コピーする前にGitの対象から外す。後述の5で行う .gitignore への追加は、このフォルダを保護しない
# リポジトリ外へ取り出す場合は、この行を飛ばし、以降の ./webui-private をその場所に替える
printf '\n/webui-private/\n' >> .gitignore

# 本人だけが入れる親フォルダ（権限700）を先に作り、その中へ中身だけを取り出す
# docker cp はコンテナ内の権限をそのまま写すため、直接取り出すと、同じPCのほかの利用者が会話データを読める場合がある
# webui-data がすでにある場合や、親フォルダの所有者が本人でない場合は、権限を変えずに止まる。webui-data があるときは、別の名前に変えてからやり直す
(umask 077 && mkdir -p ./webui-private) &&
  [ -d ./webui-private ] && [ ! -L ./webui-private ] &&
  { [ -O ./webui-private ] && [ -x ./webui-private ] || { echo "中止：./webui-private の所有者が本人でないか、中を確認できません" >&2; false; }; } &&
  { [ ! -e ./webui-private/webui-data ] && [ ! -L ./webui-private/webui-data ] || { echo "中止：./webui-private/webui-data がすでにあります" >&2; false; }; } &&
  chmod 700 ./webui-private &&
  is_private ./webui-private 'drwx------' &&
  docker cp "open-webui:${data_dir:?先にDATA_DIRを取得してください}/." ./webui-private/webui-data &&
  ls -ld ./webui-private ./webui-private/webui-data/.webui_secret_key &&
  echo "会話データを取り出しました"
```

「会話データを取り出しました」と表示され、`./webui-private` が `drwx------`（700）であることを確認してから、次へ進んでください。Linux で末尾に `+` が付いていても、完了の表示が出ていれば、ほかの利用者の権限が実際には効かないことを確認済みなので、問題ありません。

2で `$data_dir` の中の場所（例：`$data_dir/uploads`）も表示された場合は、その部分だけが別の場所に保存されています。引き継がないと、会話は表示されても、以前の添付ファイルなどを開けない場合があります。表示された行ごとに、次のとおりマウントを足します。`uploads` の部分は、表示された場所に合わせて替えます。

- 種類が `volume`：末尾の `volumes` に `webui-uploads: {external: true, name: 表示されたボリューム名}` を、`webui` の `volumes` に `- webui-uploads:/app/backend/data/uploads` を足す
- 種類が `bind`：`webui` の `volumes` に `- 表示されたホスト側の場所:/app/backend/data/uploads` を足す

続いて、3で変数の名前が表示された場合は、新しいコンテナへ引き継ぐ設定があります。会話、添付ファイル、ナレッジの検索データが、2の保存場所ではなく外部にある可能性もあります。

- `DATABASE_` で始まる変数：会話が外部のデータベースにある可能性があります。**この設定を渡さずに起動すると、空のデータベースが新しく作られ、会話は引き継がれません。**
- `STORAGE_PROVIDER` と、`S3_` などで始まる接続設定：添付ファイルがS3などの外部ストレージにある可能性があります。**この設定を渡さずに起動すると、会話は表示されても、以前の添付ファイルを開けません。**
- `VECTOR_DB` と、`QDRANT_`、`CHROMA_`、`MILVUS_`、`PGVECTOR_` などで始まる接続設定：ナレッジの検索データが外部のベクトルデータベースにある可能性があります。**この設定を渡さずに起動すると、空の検索データが使われ、文書の一覧は表示されても、以前の文書の内容を検索できません。**
- `_ENCRYPTION_KEY` で終わる変数：専用の暗号化鍵が設定されています。**渡さずに起動すると、その鍵で暗号化された保存済みの情報（OAuthトークンや多要素認証の秘密など）を復号できません。**

起動する前に、次のとおり設定します。3がエラーなしで終わり、何も表示されなければ、この設定は不要です。

1. 表示された変数ごとに、`compose.yaml` の `webui` へ `- DATABASE_URL=${DATABASE_URL:?元のコンテナと同じ値を渡してください}` と同じ形の行を足します。`_ENCRYPTION_KEY` で終わる変数は、行を足す代わりに、用意してある行の `#` を外します。`compose.yaml` に値は書きません
2. 元のコンテナの設定（`docker run` のコマンドや以前の `compose.yaml` など）にある値を、ホスト側の環境変数（または `.gitignore` で除外した `.env`）に、変えずに入れます。そこにない変数は、コンテナ内の `/app/.env` にあります。このファイルは新しいコンテナに引き継がれないため、古いコンテナを消す前に値を写します
3. データベース、S3互換ストレージ、ベクトルデータベースが別のコンテナで動いている場合は、`webui` をそのコンテナと同じネットワークにも参加させます
4. `DATABASE_URL` の値が `sqlite:` で始まる場合は、外部のデータベースではなく、コンテナ内のファイルを指します。古いコンテナを止め（4の停止後）、上の手順で既存の `DATA_DIR` の中身を `./webui-private/webui-data` などへ取り出したあとで、実際のSQLiteファイルが `DATA_DIR` の外や古いコンテナの書き込みレイヤーにある場合も含め、現在の場所から新しいサービスで `/app/backend/data` にマウントするデータディレクトリ（`./webui-private/webui-data` など）へSQLiteファイルを保全します。SQLite が WAL モードのときはコミット済みの会話が同名の `-wal` ファイルに残っている場合があるため、**データベース本体と同名の `-wal` ファイル（例：`webui.db` と `webui.db-wal`）をあわせて移行するか、SQLite のバックアップ API（`sqlite3` コマンドの `.backup` や Python の `sqlite3.Connection.backup()`）で整合性のある単一コピーを作成してください**。そのうえで、新しいコンテナでの場所（`/app/backend/data` の下）に合わせて `DATABASE_URL` のパスを直します
5. `GOOGLE_APPLICATION_CREDENTIALS` が表示された場合、その値はGoogle Cloudの認証ファイル（JSON）の場所です。変数を渡すだけでは、ファイルは引き継がれません。3で表示された場所が `DATA_DIR` の外なら、**古いコンテナを消す前に**次のコマンドで取り出し、`webui` の `volumes` に `- ./secrets/gcs-credentials.json:表示された場所:ro` を足して、同じ場所へ読み取り専用でマウントします。`DATA_DIR` の中なら会話データと一緒に引き継がれるので、取り出しは不要です。ただし、元の `DATA_DIR` が `/app/backend/data` 以外なら、変数の値を新しい場所に直します

   ```bash
   # 認証ファイルは秘密なので、先にGitの対象から外し、本人だけが入れる専用フォルダ（権限700）へ取り出す
   # 同じ名前のファイルがすでにあれば、上書きせずに止まる
   # is_private は、上の「行がない」場合の手順で定義した関数。まだなら、先に同じターミナルで定義する
   printf '\n/secrets/\n' >> .gitignore
   (umask 077 && mkdir -p ./secrets) &&
     [ -d ./secrets ] && [ ! -L ./secrets ] &&
     chmod 700 ./secrets &&
     is_private ./secrets 'drwx------' &&
     [ ! -e ./secrets/gcs-credentials.json ] &&
     docker cp -L "open-webui:${gcs_file:?先に3で認証ファイルの場所を調べてください}" ./secrets/gcs-credentials.json &&
     chmod 600 ./secrets/gcs-credentials.json &&
     [ -s ./secrets/gcs-credentials.json ] &&
     is_private ./secrets/gcs-credentials.json '-rw-------' &&
     ls -ld ./secrets ./secrets/gcs-credentials.json &&
     echo "認証ファイルを取り出しました"
   ```

   「認証ファイルを取り出しました」と表示され、`./secrets` が `drwx------`（700）、`./secrets/gcs-credentials.json` が `-rw-------`（600）であることを確認してから、マウントと起動へ進んでください。Linux で末尾に `+` が付いていても、完了の表示が出ていれば、ほかの利用者の権限が実際には効かないことを確認済みなので、問題ありません。表示されない場合や権限が異なる場合は、起動に進まないでください。ファイルがないまま起動すると、同じ名前の空のフォルダが作られ、添付ファイルの保存先に接続できません
6. `MILVUS_SERVER_PEM_PATH`、`ELASTICSEARCH_CA_CERTS`、`ORACLE_WALLET_DIR` のように、値がコンテナ内のファイルやフォルダの場所を指す変数も、変数を渡すだけではファイルが引き継がれません。場所が `DATA_DIR` の外なら、5と同じように、**古いコンテナを消す前に**Gitの対象から外したうえで取り出し、同じ場所へ読み取り専用でマウントします（変数の値のパスは変えません）。場所が `DATA_DIR` の中なら会話データと一緒に引き継がれるため取り出しは不要ですが、元の `DATA_DIR` が `/app/backend/data` 以外だった場合は、5の `GOOGLE_APPLICATION_CREDENTIALS` と同様に、変数の値を `/app/backend/data` 配下の対応するパスへ書き換えます

`docker cp` や SQLite の移行を行った場合は、新しいコンテナを起動する**前に**（同じCompose構成から起動すると、古いコンテナは自動で作り直されて元のデータや `-wal` ファイルが失われるため）、次を確認します。

- `./webui-private/webui-data` の**直下**に `.webui_secret_key` と、`DATABASE_URL` で指定したSQLiteのファイル名（`DATABASE_URL` が未設定なら `webui.db`。外部のデータベースを使っている場合を除く）があること（1つ下のフォルダに入っていると、新しいコンテナは空のデータで起動します）
- 移行後のデータに WAL の内容（コミット済みの全会話）が含まれていること。ファイル単位で移行した場合は、移行元にあった同名の `-wal` ファイルもデータベース本体と同じ場所へ移されていることを確認し、バックアップ API で作成したコピーや移行後のデータベースは SQLite で開いて直近のコミット済み会話や件数が反映されていることを確認してください

古いコンテナが別に残る場合は、新しいコンテナで会話とログインを確認してから削除してください。外部のデータベースを使っている場合は、以前のアカウントでログインでき、以前の会話が表示されれば、同じデータベースにつながっています。最初の管理者を作る画面が出た場合は、別の空のデータベースにつながっているので、アカウントを作らずに止め、接続設定を見直します。

古いコンテナを削除する前に、移行前にアップロードした添付ファイル（画像やPDFなど）を新しいコンテナで開き、中身が表示されることも確認します。S3などの外部ストレージだけでなく、`DATA_DIR` の中に保存している場合（`STORAGE_PROVIDER` が表示されなかった場合）も確認が必要です。ファイル名の一覧はデータベースから表示されるため、名前が見えるだけでは確認になりません。開けない場合は、古いコンテナを残したまま、2で表示された場所がすべてマウントされているかと、ストレージの接続設定を見直します。

ナレッジを使っていた場合は、移行前に登録した文書だけに書かれている内容を質問し、回答の引用元にその文書が表示されることも確認します。文書の一覧が見えるだけでは確認になりません。検索できない場合は、古いコンテナを残したまま、`VECTOR_DB` とその接続設定を見直します。

準備ができたら（初めて使う場合は、そのまま）モデルを取得して起動します。

```bash
# モデルを取得するときだけ外に出るコンテナを起動し、応答できるようになるまで待つ
docker compose --profile fetch up -d ollama-fetch &&
  (
    i=0
    until docker compose exec -T ollama-fetch ollama list >/dev/null 2>&1; do
      i=$((i + 1))
      if [ "$i" -ge 30 ]; then
        echo "中止：ollama-fetch の起動待ちがタイムアウトしました" >&2
        exit 1
      fi
      sleep 1
    done
  ) &&
  # モデルの取得に成功したときだけ、一時コンテナを消して通常運用へ進む
  docker compose exec ollama-fetch ollama pull <model> &&
  docker compose rm -sf ollama-fetch &&
  docker compose up -d ollama webui
```

`:ro` の `ollama` が起動せず、ログに `.ollama-split-` を削除できないというエラーが出る場合は、以前に書き込みできる状態で分割モデルを使ったときの一時フォルダが残っています。次の手順で消します。中身はモデル本体への別名（ハードリンク）なので、消してもモデル本体は残ります。

```bash
# 1. 推論用を止められたときだけ、書き込みできる ollama-fetch を起動する。起動時に、1時間以上前の一時フォルダは自動で削除される
docker compose stop ollama &&
  docker compose --profile fetch up -d ollama-fetch

# 2. 応答できるようになってから、残りを確認する
docker compose exec ollama-fetch ollama list
docker compose exec ollama-fetch find /root/.ollama/models/blobs -maxdepth 1 -name '.ollama-split-*'

# 3. 残った一時フォルダを削除し、すべて成功したときだけ、読み取り専用の推論用を起動する。残っていなければ、何も削除されない
#    推論用をもう一度止め、ollama-fetch もOllamaなので先に消す。このボリュームを使うOllamaが1つも動いていない状態にしてから、Ollamaを起動せずに削除する
if docker compose stop ollama &&
  docker compose rm -sf ollama-fetch &&
  docker compose run --rm --no-deps --entrypoint find ollama-fetch \
    /root/.ollama/models/blobs -maxdepth 1 -type d -name '.ollama-split-*' -exec rm -r {} +; then
  docker compose up -d ollama
else
  echo "中止：ollama の停止、ollama-fetch の削除、一時フォルダの削除のいずれかに失敗したため、復旧は完了していません。コンテナがまだ動いている可能性があるため、docker compose ps -a で確認してください" >&2
fi
```

今のデータを引き継いだ場合は、最初の起動後に、Ollamaの接続先を直します。接続先は会話と同じデータの中に保存されていて、`OLLAMA_BASE_URL` を変えただけでは置き換わらないためです。前の接続先のままだと、モデルが表示されなかったり、隔離していない以前のOllamaにつながり続けたりします。

1. 管理者でログインし、Settings > Connections（管理者用の項目）を開きます
2. OllamaのURLを確認し、`http://ollama:11434` でなければ書き換えて保存します
3. ほかにもOllamaの接続があれば、使わないものを削除します

注意点は次のとおりです。

- 推論用の `ollama` はモデルの保存領域に書き込めないため、Open WebUIの画面からモデルを取得・削除しようとすると失敗します。追加は、上と同じ手順で行います。削除するときは、上のコマンドの `ollama pull <model>` を `ollama rm <model>` に置き換えて実行します。どちらの場合も、途中で失敗すると、書き込みができて外にも出られる `ollama-fetch` が残るため、`docker compose rm -sf ollama-fetch` を実行して必ず消します
- 読み取り専用（`:ro`）で動かせるのは、1つのファイルにまとまったGGUFだけです。`-00001-of-00003.gguf` のように分かれたモデルは、Ollamaが読み込みのたびに保存領域の中へ一時フォルダを作るため、`:ro` では読み込みに失敗します。はじめから1つのファイルで配られているものを選ぶか、llama.cppの `llama-gguf-split --merge` で結合してから登録してください。どうしても分割のまま使う場合だけ、例外として `:ro` を外します。その間は、**推論用のコンテナもモデルのファイルを書き換えられる**ため、侵害されるとモデルを改ざんされるおそれがあります
- GPUを使う場合はデバイスの割り当てが必要で、`cap_drop` などの調整が必要になることがあります
- Open WebUIは外側のネットワークにも参加するため、外への通信を完全には止めていません。厳格に止めるには、ホストのファイアウォールも使います
- `/var/run/docker.sock` やホームディレクトリをコンテナに渡さないでください
- `webui` ボリュームには会話データと鍵の両方が入ります。バックアップは暗号化してください
- 最初の管理者を作ったら、管理画面で新規登録を無効にします

📖 このセクションで登場した用語

- コンテナ：アプリを他から分けて動かす仕組み
- サンドボックス：外への影響を抑えた実行環境
- ケイパビリティ：Linuxの特権を細かく分けたもの
- ボリューム：コンテナを消しても残る保存領域

---

## STEP 6 エージェントの権限を絞る

💡 この章では、モデルがだまされる前提で被害を防ぐ方法を説明します。ここが最も重要な考え方です。

プロンプトインジェクション（＝文章の中に命令を混ぜてモデルを操る攻撃）は、モデルが「指示」と「資料」を確実には区別できないために起こります。システムプロンプトに「無視して」と書くだけでは防げません。

### 6-1 三つ揃えない

開発者のSimon Willison氏は、次の3つが揃う状態を「lethal trifecta（致命的な三要素）」と呼んで警告しています。Metaはこれを発展させ、**Agents Rule of Two**（3つのうち同時に持つのは2つまで）を提案しました。

| 記号 | 能力 | 例 |
|---|---|---|
| A | 信頼できない入力を読む | Webページ、受信メール、公開Issue |
| B | 機密データや重要システムに触れる | 社内文書、APIキー、本番DB |
| C | 状態を変える、または外へ通信する | ファイル削除、送信、HTTPリクエスト |

```mermaid
flowchart TD
    S["エージェントの1回の作業を設計する"] --> Q1{"A B Cが3つとも必要？"}
    Q1 -->|いいえ| Q2["使わない能力を技術的に無効化する"]
    Q1 -->|はい| Q3{"作業を分割できる？"}
    Q3 -->|はい| Q4["別々の環境と権限に分ける"]
    Q3 -->|いいえ| Q5["人の承認とサンドボックスを必須にする"]
    Q2 --> M["記録して定期的に見直す"]
    Q4 --> M
    Q5 --> M
```

各ノードの意味：

- 「使わない能力を無効化」：お願いではなく、設定やネットワークで実現します
- 「別々の環境に分ける」：外部文書を要約する役と、社内データを扱う役を分けます
- 「人の承認とサンドボックス」：分割できない場合の備えです。承認だけに頼らないのは、承認回避の脆弱性も起きているためです

Rule of Twoは最低限の目安です。2つだけでも、外部の文章に従ってファイルを壊すような被害は起こり得ます。

### 6-2 コマンド実行は本体の外で行う

Willison氏は2026年11月17日に、エージェント本体はサンドボックスの外に置き、**エージェントが実行するコードだけを専用のサンドボックス内で動かす**構成を紹介しました。同氏はローカルモデルを試す際の安全性向上を目的に挙げています。

また、Ollama 0.40.26では `ollama run -x` という実験的なエージェント機能が追加され、ファイル編集やシェル実行ができると報じられています。実験機能は、秘密情報を置いていない使い捨て環境でだけ試してください。

### 6-3 権限の判定はコードで行う

モデルに「危険な操作はしないで」と頼むのではなく、ツール実行の直前にプログラムで判定します。

```python
from pathlib import Path

WORKSPACE = Path("/srv/agent-workspace").resolve()  # エージェントが触れてよい唯一の場所
ALLOWED = {"read_file", "write_file"}               # シェル実行は意図的に入れない


def decide(tool: str, path: str, saw_untrusted: bool) -> str:
    """'allow' / 'ask' / 'deny' を返す。判断はLLMの外のコードで行う。"""
    # 許可リスト方式。知らないツールは、名前がもっともらしくても拒否する
    if tool not in ALLOWED:
        return "deny"
    # resolve() で ../ やシンボリックリンクを解決してから判定する
    try:
        requested = WORKSPACE / path
        target = requested.resolve()
        # Python 3.13以降の resolve() は、リンクが循環していても例外を出さない。strict=True で解決し直して見つける
        # loop/../ok のように途中で循環を通る指定は、解決後の target には循環が残らないため、元の指定も調べる
        for candidate in (requested, target):
            try:
                candidate.resolve(strict=True)
            except FileNotFoundError:
                pass  # これから作るファイルは、まだ存在しなくてよい
    except (OSError, RuntimeError, TypeError, ValueError):
        # NULL文字、文字列でない値、リンクの循環など。場所を確かめられないものは拒否する
        return "deny"
    if not target.is_relative_to(WORKSPACE):
        return "deny"
    # 外部の文章を読んだ後の書き込みは、注入された命令の可能性があるので人が確認する
    if tool == "write_file" and saw_untrusted:
        return "ask"
    return "allow"
```

動作トレース（Python 3.9以降）：

| ツール | パス | 外部文章を読んだか | 結果 | 理由 |
|---|---|---|---|---|
| `read_file` | `notes.txt` | いいえ | `allow` | 作業場所内の読み取り |
| `shell` | `notes.txt` | はい | `deny` | 許可リストにない |
| `read_file` | `../../etc/passwd` | はい | `deny` | 作業場所の外へ出る |
| `read_file` | `/etc/passwd` | いいえ | `deny` | 絶対パスで外を指す |
| `read_file` | `a\0b`（`\0` はNULL文字） | いいえ | `deny` | パスを解決できない |
| `read_file` | `loop`（自分自身を指すリンク） | いいえ | `deny` | リンクが循環し、パスを解決できない |
| `read_file` | `loop/../ok`（`ok` は作業場所内のファイル） | いいえ | `deny` | 行き先は作業場所の中でも、途中で循環するリンクを通る |
| `write_file` | `summary.md` | はい | `ask` | 人の確認が必要 |

これは考え方を示す最小例です。判定後にファイルが差し替わる攻撃もあるため、OSレベルの隔離（STEP 5）と併用します。

### 6-4 出力を信用しない

モデルの出力は「知らない人から届いた入力」として扱います。

| 出力の使い道 | 危険 | 対策 |
|---|---|---|
| シェルやコードの実行 | 任意のコード実行 | `eval` に渡さず、隔離環境で実行する |
| SQL | データの破壊や漏えい | 読み取り専用ユーザー、プレースホルダ |
| HTMLやMarkdownの表示 | 画像URLに情報を載せて外へ送る | エスケープし、外部画像の読み込みを制限する |
| URLへのアクセス | SSRF | 接続先の許可リスト |

### 6-5 MCPサーバーの扱い

ローカルMCPサーバーは、あなたのアカウント権限で動く普通のプログラムです。MCPの公式文書は、安全性を事前に保証する検査はないという前提で、最小限の権限を与えるよう勧めています。

- 配布元を確認し、版を固定します
- ツールの説明文を読みます。説明文もモデルへの指示として扱われます
- ホームディレクトリ全体や環境変数を渡しません
- 不要なサーバーは削除します

📖 このセクションで登場した用語

- プロンプトインジェクション：文章に命令を混ぜてモデルを操る攻撃
- 最小権限：作業に必要な権限だけを与える原則
- 許可リスト：使ってよいものだけを列挙する方式
- 持ち出し（exfiltration）：データを外部へ送り出すこと

---

## STEP 7 データとログを守る

💡 この章では、ローカルに残る情報の守り方を説明します。外部に送らなくても、手元の保存場所から漏れることがあるためです。

会話履歴、アップロードした文書、RAG（＝文書を検索して回答に使う仕組み）の索引は、元の文書と同じくらい重要な情報です。

| 守る対象 | よくある失敗 | 対策 |
|---|---|---|
| 会話履歴とログ | 個人情報やキーが平文で残る | 保存期間を決める、秘密を伏せる、ディスク暗号化 |
| システムプロンプト | パスワードやAPIキーを書く | 秘密は書かない。漏れる前提で作る |
| RAGの索引 | 全員が全文書を検索できる | 検索の**前**に利用者の権限で絞る |
| 取り込む文書 | 隠し命令が混ざる | 取り込み元を限定し、信頼度を記録する |
| バックアップ | 暗号化されず共有される | 暗号化し、アクセスを限定する |

次の図は、RAGで権限を確認する位置を示します。

```mermaid
flowchart LR
    U["利用者の質問"] --> P["本人の権限を確認する"]
    P --> S["閲覧できる文書だけを検索する"]
    S --> L["モデルへ渡す"]
    L --> R["回答する"]
```

各ノードの意味：

- 「本人の権限を確認」：モデルではなくアプリが行います
- 「閲覧できる文書だけを検索」：渡していない情報は、モデルが漏らすことができません
- 「モデルへ渡す」：渡した内容は、すべて利用者に見える可能性があると考えます

📖 このセクションで登場した用語

- RAG：検索した文書をモデルに渡して回答させる仕組み
- 埋め込み：文章の意味を数値の並びに変換したもの
- ディスク暗号化：保存データを鍵なしでは読めなくする仕組み

---

## STEP 8 監視と事故対応

💡 この章では、異常に気づき、被害を広げないための準備を説明します。防御が破られる可能性は残るためです。

### 8-1 依存ソフトの固定

2026年3月24日、LLM中継ライブラリLiteLLMの1.82.7と1.82.8に、認証情報を盗むコードが混入した状態でPyPIに公開されました。周辺ツールの汚染も、ローカルLLM環境の脅威です。

```bash
# 依存関係を版とハッシュ付きで固定する。中身が変われば導入が失敗する
uv pip compile requirements.in --generate-hashes -o requirements.txt
pip install --require-hashes -r requirements.txt
```

公開直後の版はすぐに入れず、数日から2週間ほど様子を見る運用も有効です。ただし、緊急の脆弱性修正は内容を確認して早く適用します。

### 8-2 見るべき兆候

| 兆候 | 疑うこと |
|---|---|
| 使っていないのにGPUやCPUが高負荷 | LLMjacking、不正な採掘プログラム |
| 見覚えのないモデルが増えた | APIの不正利用 |
| 知らない接続元や大量のリクエスト | 公開設定の誤り |
| 自動起動やタスクスケジューラに不明な項目 | 不正プログラムの常駐 |
| LLM関連プロセスから不審な外部通信 | 情報の持ち出し |

### 8-3 事故が起きたとき

```mermaid
flowchart TD
    I1["異常に気づく"] --> I2["ネットワークから切り離す"]
    I2 --> I3["ログとファイルを保全する"]
    I3 --> I4["鍵とパスワードを別の端末から更新する"]
    I4 --> I5["影響範囲を調べる"]
    I5 --> I6["必要なら端末を作り直す"]
    I6 --> I7["原因を直して再発防止を記録する"]
```

各ノードの意味：

- 「切り離す」：被害の拡大と情報の持ち出しを止めます
- 「保全する」：原因調査に必要な証拠を、消す前に残します
- 「別の端末から更新」：感染した端末で新しい鍵を入力すると、再び盗まれるおそれがあります
- 「端末を作り直す」：不正プログラムの実行が疑われる場合は、削除だけで終わらせません

📖 このセクションで登場した用語

- PyPI：Pythonパッケージの公開場所
- インシデント：安全を脅かす出来事
- 保全：証拠を変えずに残すこと

---

## 総合チェックリスト

💡 この章は、定期点検にそのまま使える一覧です。

| 優先度 | 確認項目 | STEP |
|---|---|---|
| 必須 | ランタイムとUIが最新の安定版である | 1 |
| 必須 | APIが127.0.0.1で待ち受けている | 2 |
| 必須 | インターネットに直接公開していない | 2 |
| 必須 | 共有する場合は認証とTLSがある | 3 |
| 必須 | 管理用APIとRPCを外から使えない | 3 |
| 必須 | モデルの配布元と版を記録している | 4 |
| 必須 | 会話テンプレートを公式版と比較した | 4 |
| 必須 | エージェントのコマンドを自動承認にしていない | 6 |
| 必須 | 機密・外部入力・外部通信の3つを同時に持たせていない | 6 |
| 推奨 | 隔離環境で実行し、外向き通信を制限している | 5 |
| 推奨 | クラウド機能を使わないなら無効化している | 2 |
| 推奨 | ログの保存期間と暗号化を決めている | 7 |
| 推奨 | 依存関係をハッシュで固定している | 8 |
| 推奨 | 事故対応の手順と連絡先を決めている | 8 |

---

## 補足 その他のベストプラクティスと根拠

💡 この章では、著名な開発者や国際的な組織の発信を根拠とともに紹介します。

| 発信者 | ベストプラクティス | 根拠 | 情報の種類 |
|---|---|---|---|
| Simon Willison（Django共同開発者） | 機密・外部入力・外部通信を揃えない | [lethal trifectaとRule of Twoの解説](https://simonwillison.net/2025/Nov/2/new-prompt-injection-papers/) | 本人のブログ |
| Simon Willison | 実行コードは外部サンドボックスで動かす | [External sandboxes for coding agents](https://simonwillison.net/2026/Nov/17/external-sandboxes-for-coding-agents/) | 本人のブログ |
| Georgi Gerganov氏が創始したllama.cppプロジェクト | 信頼できないモデルは隔離し、ハッシュを確認し、RPCを公開しない | [SECURITY.md](https://github.com/ggml-org/llama.cpp/security) | プロジェクト公式 |
| Andrej Karpathy | 依存を増やすほど汚染の入口が増えるため、依存を絞る | [発言を紹介した記事](https://buttondown.com/verified/archive/andrej-karpathy-warns-of-software-horror-after) | 二次情報。原投稿は未確認 |
| Meta | 1セッションで3能力のうち2つまで | [Agents Rule of Two](https://ai.meta.com/blog/practical-ai-agent-security/) | 企業公式 |
| OWASP | モデルの出力に過剰な権限を与えない | [LLM Top 10 2026](https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md) | 国際コミュニティ公式 |
| OWASP | MCPサーバーを個別の信頼できない領域として扱う | [MCP Security Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet) | 国際コミュニティ公式 |

このほかに、次の運用も役立ちます。

- **モデル台帳を作る**：モデル名、配布元、コミットID、ハッシュ、承認者、承認日を記録します
- **レッドチーム試験をする**：自分の環境に、無害な「注入命令」を含む文書を読ませて挙動を確かめます
- **カナリアを置く**：偽のAPIキーを作業場所に置き、外へ送られたら検知できるようにします。本物の権限は持たせません
- **「uncensored」版を慎重に扱う**：安全制限を外した版をうたう配布物は、改変されている前提で確認します。JFrogが報告した偽モデルもこの名前を使っていました

---

## 参考URL一覧

閲覧日：2026年12月26日

### 公式文書・公式プロジェクト

| 内容 | URL |
|---|---|
| Ollama FAQ | https://docs.ollama.com/faq |
| Docker ポートの公開（2026年12月29日閲覧） | https://docs.docker.com/engine/network/port-publishing/ |
| Open WebUI 環境変数と保存済みの設定（2026年12月31日閲覧） | https://docs.openwebui.com/reference/env-configuration |
| LM Studio 認証 | https://lmstudio.ai/docs/developer/core/authentication |
| LM Studio サーバー設定 | https://lmstudio.ai/docs/developer/core/server/settings |
| llama.cpp セキュリティ方針 | https://github.com/ggml-org/llama.cpp/security |
| vLLM Security | https://docs.vllm.ai/en/stable/usage/security/ |
| Hugging Face Pickle Scanning | https://huggingface.co/docs/hub/security-pickle.md |
| Transformers モデル読み込み | https://huggingface.co/docs/transformers/models |
| MCP ローカルサーバーの安全 | https://modelcontextprotocol.io/docs/tutorials/security/local-server-security |

### 標準・指針

| 内容 | URL |
|---|---|
| OWASP LLM Top 10 2026 | https://github.com/GenAI-Security-Project/GenAI-LLM-Top10/blob/main/2026/README.md |
| OWASP 2026年版の発表 | https://genai.owasp.org/2026/09/01/owasp-genai-security-project-unveils-2026-top-10-for-llm-applications-new-agent-control-standard-and-sponsors-as-community-tops-30000-members/ |
| OWASP MCP Cheat Sheet | https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet |
| Meta Agents Rule of Two | https://ai.meta.com/blog/practical-ai-agent-security/ |

### 脆弱性情報

| 内容 | URL | 種類 |
|---|---|---|
| CVE-2026-103663 | https://cert.pl/en/posts/2026/10/CVE-2026-103663/ | 公的CSIRT |
| CVE-2026-7482 | https://www.cyera.com/research/bleeding-llama-critical-unauthenticated-memory-leak-in-ollama | 発見者 |
| CVE-2026-108836 | https://threatfrontier.com/articles/ollama-pull-api-ssrf-cve-2026-108836-exposed-servers-public-exploit | 解説記事 |
| CVE-2026-102697 ほかOllama一覧 | https://axis-intelligence.com/research/ai-model-vulnerability-tracker/ollama/ | 集約サイト |
| CVE-2026-42249 | https://nvd.nist.gov/vuln/detail/cve-2026-42249 | NVD |
| CVE-2026-34159 ほかllama.cpp | https://firstgiven.com/blog/llama-cpp-server-security-hardening-rpc-port | 解説記事 |
| CVE-2026-126974 | https://app.opencve.io/cve/CVE-2026-126974 | 集約サイト |
| CVE-2026-131828 | https://flawdb.com/CVE-2026-131828 | 集約サイト |
| CVE-2026-154786 | https://dev.to/zachariahwhitfield/upgrading-open-webui-to-0135-safely-for-cve-2026-154786-4ab7 | 個人の解説記事 |
| CVE-2026-154713 | https://guide.sonatype.com/vulnerability/CVE-2026-154713 | 集約サイト |

### 調査報告・事例

| 内容 | URL |
|---|---|
| SentinelLABS と Censys の公開Ollama調査 | https://www.sentinelone.com/de/labs/silent-brothers-ollama-hosts-form-anonymous-ai-network-beyond-platform-guardrails/ |
| SANS 公開ホストの見つけ方と対策 | https://www.sans.org/blog/your-local-ai-server-is-not-local-finding-exposed-ollama-hosts-without-crossing-line |
| Malspark 悪意あるGGUF | https://malspark.com/blog/malicious-gguf-models-hugging-face/ |
| JFrog エージェントを狙う偽モデル | https://research.jfrog.com/post/agent-akeout-hugging-face-model-delivers-a-ret-and-monero-miner-exclusively-to-agents/ |
| LiteLLM侵害の経緯 | https://lwn.net/Articles/1064693/ |
| Ollama 0.40.26 の解説 | https://dev.to/paullovelace/ollama-04026-adds-a-coding-agent-to-ollama-run-file-edits-and-shell-commands-but-auto-review-4cne |

---

## 本ガイドの検証範囲と限界

| 項目 | 状態 |
|---|---|
| GGUF点検スクリプト | 小さな試験用ファイルで動作確認済み。実在の大型モデルでは未確認 |
| 権限判定コード | 表の8ケースで動作確認済み（Python 3.9、3.12、3.13、3.14） |
| Mermaid図 | 全9点の描画を確認済み |
| Docker Compose構成 | YAML構文のみ確認済み。モデルの保存領域を読み取り専用にした起動と推論は、macOS版のOllama 0.40.26で確認済み。コンテナとしての実機での起動、STEP 2-3のネットワークの分離、既存データの引き継ぎ、GPU利用は未検証 |
| Nginx設定 | 構文確認と模擬バックエンドで、キーなしは401、許可パスは200、pullとcreateは404、後ろへAuthorizationヘッダーが渡らないことを確認済み。実際のOllamaとは未接続 |
| CVE情報 | 一部は集約サイトや解説記事に基づく。対応前にベンダー情報を確認すること |

脆弱性と修正版は日々更新されます。導入時と、少なくとも月1回は、各製品のセキュリティ情報を確認してください。
