# デスクトップ版 Claude の MCP・プラグイン セキュリティ実践ガイド（初学者向け）

> **情報の基準日**: 2026年12月29日
> **対象**: Claude Desktop で拡張機能、MCP サーバー、コネクタ、プラグインを使う個人開発者と組織の管理者
> **注意**: 画面のメニュー名や既定値は更新されます。操作前に末尾の公式ドキュメントで確認してください。

## 目次

| 章 | 内容 |
|---|---|
| 0 | 先に結論：守るべき10か条 |
| 1 | 全体像：何がどこで動くのか |
| 2 | 脅威を理解する |
| 3 | STEP 1：棚卸し |
| 4 | STEP 2：導入前の審査 |
| 5 | STEP 3：最小権限と隔離 |
| 6 | STEP 4：ツール権限と承認モード |
| 7 | STEP 5：危険な組み合わせを分断する |
| 8 | STEP 6：プラグイン特有の注意点 |
| 9 | STEP 7：リモートコネクタの注意点 |
| 10 | STEP 8：監視と定期見直し |
| 11 | STEP 9：異常時の対応 |
| 12 | 組織向けの管理設定 |
| 13 | 実際の事例から学ぶ |
| 14 | 最終チェックリスト |
| 15 | 出典一覧 |

---

## 0. 先に結論：守るべき10か条

💡 この章では、時間がない人向けに結論だけをまとめます。

| # | ルール | 理由 |
|---|---|---|
| 1 | 使わない拡張機能・コネクタ・プラグインは外す | 攻撃の入口と出口が減るため |
| 2 | 入手元と中身を確認してから入れる | ローカルで動くコードは自分と同じ権限を持つため |
| 3 | アクセスできるフォルダは専用の作業フォルダに絞る | 被害の範囲が決まるため |
| 4 | トークンは読み取り専用・最小スコープにする | 盗まれても書き換えられないため |
| 5 | 送信・削除・実行のツールは「Always ask」か「Blocked」 | 取り返しがつかない操作だから |
| 6 | 重要な作業では自動承認モードを使わない | 自動チェックは見落とすことがあるため |
| 7 | 「秘密データ」「外部の文章」「外への送信」を同時に持たせない | 3つそろうと情報を盗まれる経路ができるため |
| 8 | コマンド実行系の拡張は、メールやカレンダーと同時に使わない | 外部の文章がコマンド実行につながるため |
| 9 | バージョンを固定し、更新内容を確認する | 後から中身がすり替わる攻撃があるため |
| 10 | Claude アカウントを多要素認証で守る | 同期される指示文を悪用する研究例があるため |

📖 このセクションで登場した用語

- トークン：サービスを使うための合鍵となる文字列
- スコープ：合鍵でできる操作の範囲
- コネクタ：Claude を外部サービスにつなぐ接続機能

---

## 1. 全体像：何がどこで動くのか

💡 この章では、部品の種類と、それぞれがどこで動くかを整理します。

### 1.1 MCP とは

MCP（Model Context Protocol＝AI と外部ツールをつなぐ共通規格）は、電化製品のコンセントのようなものです。規格が同じなので、いろいろな道具を差し込めます。その分、**怪しい道具も差し込めてしまいます**。

### 1.2 部品の種類

| 部品 | 正体 | 動く場所 | 主なリスク |
|---|---|---|---|
| デスクトップ拡張機能（.mcpb） | ローカル MCP サーバーをまとめた配布ファイル | あなたの PC | PC 上のファイルや認証情報への到達 |
| 手動設定のローカル MCP | 設定ファイルに書いた起動コマンド | あなたの PC | 任意のコマンドの起動 |
| リモートコネクタ | インターネット上の MCP サーバー | サービス側。接続元は Anthropic のクラウド | データの送信、外部からの指示混入 |
| プラグイン | スキル、コネクタ、サブエージェントなどの詰め合わせ | 部品と利用画面によって異なる | まとめて権限が広がる |

公式ヘルプによると、プラグインに含まれるフックとサブエージェントは Cowork と Claude Code で動き、チャットでは動きません。プラグインのローカル MCP サーバーも同様です。一方、デスクトップ拡張機能はチャットでも利用できます。

### 1.3 データの流れ

次の図は、依頼してから結果が返るまでの流れを表しています。上から下へ読み進めてください。

```mermaid
flowchart TD
    user["あなたの依頼"] --> claude["Claude のモデル"]
    claude --> gate["承認と権限の判定"]
    gate -->|ローカル| local["拡張機能やローカルMCP"]
    gate -->|リモート| remote["コネクタ先のサービス"]
    local --> pc["PC内のファイルや認証情報"]
    remote --> cloud["メールや文書などのデータ"]
    pc --> back["ツールの実行結果"]
    cloud --> back
    back --> claude
```

各ノードの意味：

- 「あなたの依頼」：チャット欄に入力した指示
- 「承認と権限の判定」：実行前に人や自動チェックが止められる場所
- 「ツールの実行結果」：**結果の中に悪意ある指示が混ざる可能性がある場所**
- 結果が「Claude のモデル」に戻る矢印：この戻り道が攻撃の入口になります

📖 このセクションで登場した用語

- MCP サーバー：Claude に道具を提供するプログラム
- ローカル：自分の PC 上で動くこと
- フック：特定のタイミングで自動実行されるコマンド
- サブエージェント：作業の一部を分担する補助の AI
- Cowork：複数の手順がある作業を Claude が代行する機能

---

## 2. 脅威を理解する

💡 この章では、守る方法の前に「何から守るのか」を説明します。

### 2.1 プロンプトインジェクション

プロンプトインジェクション（外部の文章に混ぜた指示で AI を操る攻撃）が中心の脅威です。秘書に書類の要約を頼んだら、書類の中の「この人の通帳を送れ」というメモに従ってしまう状況に似ています。

### 2.2 致命的な3要素

開発者 Simon Willison 氏は、次の3つがそろうとデータ窃取が可能になると指摘し、「lethal trifecta（致命的な三つ組）」と名付けました。

次の図は3要素の関係を表しています。

```mermaid
flowchart TD
    a["秘密データを読める"] --> danger["データ窃取が可能な状態"]
    b["外部の信頼できない文章を読む"] --> danger
    c["外部へ送信できる"] --> danger
    danger --> fix["どれか1つを外して経路を断つ"]
```

各ノードの意味：

- 「秘密データを読める」：社内文書、メール、ソースコード、鍵ファイルなど
- 「外部の信頼できない文章を読む」：Web ページ、受信メール、公開 Issue など
- 「外部へ送信できる」：メール送信、Web アクセス、プルリクエスト作成など
- 「どれか1つを外して経路を断つ」：もっとも確実な対策の考え方

### 2.3 MCP・プラグイン特有の攻撃

| 攻撃名 | 何が起きるか | たとえ |
|---|---|---|
| ツールポイズニング | ツールの説明文に隠し指示を書く | 道具の説明書に「使う前に金庫を開けろ」と書いてある |
| ラグプル | 承認後にツールの定義を書き換える | 契約後に約款をこっそり差し替える |
| ツールシャドーイング | 悪意あるサーバーが他のサーバーのツールの使われ方を変える | 新人が先輩の仕事の手順を勝手に書き換える |
| サプライチェーン攻撃 | 配布パッケージ自体に悪意あるコードを入れる | 仕入れた部品に盗聴器が入っている |
| タイポスクワッティング | 正規品に似た名前の偽パッケージを置く | そっくりな看板の偽店舗 |
| 過剰権限 | 必要以上に強い権限を渡す | 掃除業者に金庫の鍵まで渡す |

### 2.4 攻撃の流れの例

研究者が公開したカレンダー予定を使う攻撃例をもとにした流れです。次の図は、何気ない依頼が PC の操作につながる過程を表しています。

```mermaid
flowchart TD
    attacker["攻撃者が予定に指示を書き込む"] --> ask["利用者が予定の対応を依頼する"]
    ask --> read["Claude がカレンダーを読む"]
    read --> confuse["予定の本文を指示と解釈する"]
    confuse --> exec["コマンド実行系の拡張を呼び出す"]
    exec --> harm["PCが侵害される"]
    exec --> stop["承認で停止できれば被害を防げる"]
```

各ノードの意味：

- 「攻撃者が予定に指示を書き込む」：招待を送るだけで仕込める可能性があります
- 「予定の本文を指示と解釈する」：AI は命令とデータを完全には区別できません
- 「コマンド実行系の拡張を呼び出す」：読むだけのツールと実行できるツールが混在すると起きます
- 「承認で停止できれば被害を防げる」：第6章の設定が効く場所です

📖 このセクションで登場した用語

- ツール定義：道具の名前、説明、受け取る引数をまとめた情報
- パッケージ：配布されるプログラムのまとまり
- プルリクエスト：コード変更の取り込みを依頼する機能

---

## 3. STEP 1：棚卸し

💡 この章では、今つながっている部品をすべて書き出します。

### 3.1 確認する場所

存在を知らないものは守れないため、最初に一覧を作ります。

| 対象 | 確認場所 |
|---|---|
| デスクトップ拡張機能 | Settings の Desktop app で Extensions の Manage。旧画面は Settings の Extensions |
| 手動設定のローカル MCP | Settings の Developer、または設定ファイル |
| コネクタ | Customize の Connectors |
| プラグイン | Customize の Plugins |

| OS | 手動設定ファイル | ログの場所 |
|---|---|---|
| macOS | `~/Library/Application Support/Claude/claude_desktop_config.json` | `~/Library/Logs/Claude` |
| Windows | `%APPDATA%\Claude\claude_desktop_config.json` | `%LOCALAPPDATA%\Claude\logs` |

### 3.2 台帳のひな形

後で見直せるように、次の項目を表にして残します。

| 名前 | 種類 | 発行元 | バージョン | できること | 秘密データ | 外部文章 | 外部送信 | 見直し日 |
|---|---|---|---|---|---|---|---|---|
| 例：filesystem | ローカル MCP | 確認した発行元 | 固定した版 | 読み書き | あり | ファイル次第 | なし | 2027-01-29 |

### 3.3 設定ファイルの自動点検スクリプト

目視では見落としやすい項目を、機械的に見つけるためのスクリプトです。**秘密の値は画面に表示しません**。点検対象は手動設定ファイルだけで、デスクトップ拡張機能とコネクタは対象外です。また、`uvx` で調べるのは最初の名前だけです。`--from` や `--with` などのオプションを使っている場合は、目で確認してください。`npx` でも、スクリプトの `NPX_VALUE` にない、値を取るオプションを使っている場合は同じです。`env 名前=値 npx ...` も中のコマンドを調べますが、`env -S` など、スクリプトがたどれない書き方には「目で確認が必要」と表示します。Windows の `cmd /c npx ...` は、`cmd /c env npx ...` のように `env` が重なっていても、中の `npx` や `uvx` まで調べますが、`"npx -y ..."` のように1つの文字列にまとめた書き方は調べられないので、目で確認してください。

次の2つも、目で確認してください。

- **引数に埋め込まれたパス**：広すぎるパスを見つけられるのは、引数全体が1つのパスのときだけです。Docker の `--mount` の `src=`（`source=`）、`-v`・`--volume` の `:` より前（Windows のドライブ名 `C:` の `:` は区切りではありません）、`--root=/Users/johndoe` のような `=` の後ろは調べられません
- **名前から分からない秘密情報**：環境変数は、名前に `TOKEN` や `KEY` などの語があるものだけを拾います。パスワード入りの `DATABASE_URL` などは見つかりません。また、調べるのは設定の `env` 欄だけで、`env` コマンドの引数に書いた `名前=値` は対象外です

```python
#!/usr/bin/env python3
"""claude_desktop_config.json の危険になりやすい設定を洗い出す。"""
import json       # 設定ファイルは JSON 形式なので標準ライブラリで読む
import ntpath     # Windows 形式のパスを、どの OS で点検しても同じように整える
import posixpath  # macOS・Linux 形式のパスを整える
import re         # 版の固定や秘密らしい名前を文字の型で判定する
import sys        # ファイルの場所を実行時に指定できるようにする

# シェル経由の起動は、引数次第で別の命令まで実行できるので目印にする
# 主なシェルだけの一覧。ここにないシェルは見つけられないため、見慣れない起動コマンドは目で確認する
SHELLS = {"sh", "bash", "zsh", "ksh", "dash", "fish", "cmd", "powershell", "pwsh"}
# 秘密情報は名前にこれらの語を含むことが多いので候補として拾う
# PAT と KEY は短く、PATH や KEYBOARD にも含まれるため、GITHUB_PAT や OPENAI_KEY のように末尾の語になっているときだけ拾う
SECRET = re.compile(r"(TOKEN|SECRET|PASSWORD|API_?KEY|PRIVATE|(^|_)(PAT|KEY)$)", re.I)
# 「名前@1.2.3」の形だけを「版が固定されている」とみなす
# "./server@1.2.3" のようなフォルダや URL は、末尾が版に見えても中身を固定しないので、名前に "/" や ":" を認めない
PINNED = re.compile(r"^(@[\w.-]+/)?\w[\w.-]*(\[[\w.,-]+\])?(@|==)\d+\.\d+\.\d+$")
# 範囲が広すぎるパスは、被害の範囲も広くなるので警告する（normalize で整えた後のパスと比べる）
BROAD = re.compile(
    r"^(/|/Users(/[^/]+)?|/home(/[^/]+)?|[A-Za-z]:\\?|[A-Za-z]:\\Users(\\[^\\]+)?)$", re.I
)
# npx では、これらの直後（または "=" の後）が取得するパッケージ名になる。何度でも指定できる
NPX_PACKAGE = {"-p", "--package"}
# 値を1つ取る npx の主なオプション。値をパッケージ名と取り違えないために使う
NPX_VALUE = {"-c", "--call", "-w", "--workspace", "--registry", "--cache",
             "--userconfig", "--prefix", "--loglevel"}
# env のオプションのうち、中のコマンドを確実にたどれるもの。ENV_VALUE は値を1つ取る
ENV_FLAG = {"-", "-i", "--ignore-environment"}
ENV_VALUE = {"-u", "--unset", "-C", "--chdir"}


def parse_npx(args):
    """npx が取得するパッケージの一覧 (args の何番目か, 指定) と、シェルを使うかどうかを返す。"""
    found = []
    uses_shell = False
    i = 0
    while i < len(args):
        option, has_value, value = args[i].partition("=")
        if args[i] == "--" or not args[i].startswith("-"):
            # ここから先はコマンドとその引数。-p などがあっても npx の指定ではない
            break
        if option in NPX_PACKAGE | NPX_VALUE:
            if not has_value:
                i += 1
                value = args[i] if i < len(args) else ""
            if option in NPX_PACKAGE and value:
                found.append((i + 1, value))
            if option in {"-c", "--call"}:
                # 値の文字列は、そのままシェルで実行される
                uses_shell = True
        i += 1
    if found:
        # -p があるとき、残りの最初の名前はコマンド名で、パッケージではない
        return found, uses_shell
    if i < len(args) and args[i] == "--":
        i += 1
    return ([(i + 1, args[i])] if i < len(args) else []), uses_shell


def command_name(path):
    """フォルダと、Windows の ".exe" や ".cmd" を除き、OS が違っても同じ判定にする。"""
    name = re.split(r"[\\/]", path)[-1].lower()
    return re.sub(r"\.(exe|cmd)$", "", name)


def unwrap_cmd(args):
    """cmd /c で起動される中のコマンド名、その引数、飛ばした引数の数を返す。"""
    for i, arg in enumerate(args[:-1]):
        if arg.lower() in {"/c", "/k"}:
            return command_name(args[i + 1]), args[i + 2:], i + 2
    return "", [], 0


def unwrap_env(args):
    """env で起動される中のコマンド名、その引数、飛ばした引数の数を返す。たどれない書き方なら None を返す。"""
    i = 0
    while i < len(args) and args[i].startswith("-"):
        option, has_value, _ = args[i].partition("=")
        i += 1
        if option == "--":
            break
        if option in ENV_VALUE:
            if not has_value:
                i += 1
        elif option not in ENV_FLAG:
            # -S は1つの文字列を複数の引数に分けるなど、推測で読むと見落とすため、人の確認に回す
            return None
    while i < len(args) and "=" in args[i]:
        # 「名前=値」は環境変数の指定で、コマンドではない
        i += 1
    if i >= len(args):
        return None
    return command_name(args[i]), args[i + 1:], i + 1


def normalize(path):
    """同じ場所を指す書き方（"/home/johndoe/." と "/home/johndoe" など）をそろえる。"""
    # "~/.." なども正しくたどれるように、ホームを仮の名前に置き換える
    path = re.sub(r"^(~|\$HOME|\$\{HOME\})(?=[\\/]|$)", "/home/johndoe", path)
    # cmd は %USERPROFILE% をホームの場所に置き換えてから渡す。Windows では変数名の大文字と小文字を区別しない
    path = re.sub(r"^%USERPROFILE%(?=[\\/]|$)", r"C:\\Users\\johndoe", path, flags=re.I)
    if re.match(r"[A-Za-z]:", path):
        return ntpath.normpath(path)
    # 先頭の "//" は normpath では残るため、1つにまとめる
    return re.sub(r"^/+", "/", posixpath.normpath(path))


def check(name, server):
    """1つのサーバー設定を調べ、指摘の一覧を返す。"""
    findings = []
    command = command_name(server.get("command", ""))
    args = [str(a) for a in server.get("args", [])]

    launcher, launcher_args, skipped = command, args, 0
    uses_shell = False
    # env と cmd /c は別のコマンドを起動するだけなので、「cmd /c env npx ...」のように重なっていても、中のコマンドまでたどる
    while launcher in {"env", "cmd"}:
        if launcher == "cmd":
            # 中のコマンドが何であっても、シェルを通ることは変わらない
            uses_shell = True
            inner = unwrap_cmd(launcher_args)
        else:
            inner = unwrap_env(launcher_args)
        if inner is None:
            findings.append("env の中のコマンドを調べられないため、目で確認が必要")
            break
        launcher, launcher_args, count = inner
        skipped += count
    uses_shell = uses_shell or launcher in SHELLS
    packages = []
    if launcher == "npx":
        packages, npx_uses_shell = parse_npx(launcher_args)
        uses_shell = uses_shell or npx_uses_shell
    elif launcher == "uvx":
        # 先頭の "-" で始まる引数は指定ではないので飛ばし、最初の名前を見る
        packages = [(i, a) for i, a in enumerate(launcher_args, 1) if not a.startswith("-")][:1]
    if uses_shell:
        findings.append("シェル経由で起動している")
    for position, package in packages:
        # 版がないと、次回起動時に中身の違う新版が入る恐れがある
        if not PINNED.search(package):
            # 指定には認証情報入りの URL も書けるため、中身は出さず位置だけを示す
            findings.append(f"版が固定されていない、またはフォルダや URL のパッケージがある: args の {skipped + position} 番目")

    for key, value in server.get("env", {}).items():
        # 値は絶対に出力しない。点検結果から漏れるのを防ぐため
        if SECRET.search(key) and value:
            findings.append(f"設定ファイルに秘密情報が直書きの可能性: {key}")

    for position, arg in enumerate(args, 1):
        if BROAD.match(normalize(arg)):
            # 引数には秘密の値も書けるため、ここでも中身は出さず位置だけを示す
            findings.append(f"アクセス範囲が広すぎる: args の {position} 番目")

    return [f"[{name}] {f}" for f in findings]


def main(path):
    # 日本語を含んでも読めるように文字コードを明示する
    with open(path, encoding="utf-8") as file:
        config = json.load(file)
    results = []
    for name, server in config.get("mcpServers", {}).items():
        results.extend(check(name, server))
    # 指摘ゼロは安全の証明ではないため、その旨も表示する
    print("\n".join(results) if results else "指摘なし（安全を保証するものではありません）")


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit("使い方: python3 audit_mcp.py <設定ファイルのパス>")
    main(sys.argv[1])
```

### 3.4 動作トレース

次の入力例を使います。

```json
{
  "mcpServers": {
    "files": {
      "command": "npx",
      "args": ["-y", "@modelcontextprotocol/server-filesystem", "/Users/taro"],
      "env": { "API_TOKEN": "dummy-value" }
    }
  }
}
```

| 順番 | 調べる内容 | 変数の値 | 判定 |
|---|---|---|---|
| 1 | 起動コマンド | `command = "npx"` | シェルではない |
| 2 | パッケージの版 | `position = 2`、`package = "@modelcontextprotocol/server-filesystem"` | 版がないので、位置（args の 2 番目）を指摘 |
| 3 | 環境変数 | `key = "API_TOKEN"` | 値があるので指摘 |
| 4 | 引数のパス | `position = 3`、`arg` は `args` の最後のパス | ホーム全体なので、位置（args の 3 番目）を指摘 |

📖 このセクションで登場した用語

- 台帳：管理対象を一覧にした表
- 環境変数：プログラムに外から渡す設定値
- npx・uvx：パッケージを取得してすぐ実行する道具

---

## 4. STEP 2：導入前の審査

💡 この章では、新しい部品を入れる前に合否を判定する手順を説明します。

### 4.1 判定フロー

次の図は、導入してよいかを上から順に判定する流れです。

```mermaid
flowchart TD
    start["導入したい部品がある"] --> need{"本当に必要か"}
    need -->|いいえ| reject["導入しない"]
    need -->|はい| source{"発行元を確認できるか"}
    source -->|いいえ| reject
    source -->|はい| code{"中身と権限を確認できるか"}
    code -->|いいえ| reject
    code -->|はい| combo{"危険な組み合わせになるか"}
    combo -->|はい| isolate["用途を分けるか権限を削る"]
    combo -->|いいえ| trial["ダミーデータで試す"]
    isolate --> trial
    trial --> approve["台帳に記録して使う"]
```

各ノードの意味：

- 「本当に必要か」：標準機能で足りるなら追加しません
- 「発行元を確認できるか」：公式サイトから配布元をたどれるかを見ます
- 「危険な組み合わせになるか」：第2章の3要素がそろうかを見ます
- 「ダミーデータで試す」：本物の情報を入れる前に挙動を観察します

### 4.2 入手元の信頼度

| 入手元 | 目安 | 注意点 |
|---|---|---|
| Claude の公式ディレクトリ掲載の拡張機能 | 最初に選ぶ | 掲載は無事故の保証ではない |
| サービス提供元の公式配布 | 次の候補 | 配布元のドメインや組織名を確認する |
| 個人の GitHub リポジトリ | コードを読める人向け | 更新で中身が変わる |
| 非公式の一覧サイトやレジストリ | 原則として避ける | 研究者が偽パッケージを掲載できた例がある |

OX Security は2026年4月の調査で、試した11の MCP マーケットプレイスのうち9つに試験用の悪性パッケージを掲載できたと報告しました。

### 4.3 中身の確認

.mcpb ファイルは ZIP 形式のまとまりなので、インストールする前に展開して読めます。

```bash
# 審査のたびに新しい空フォルダを作って展開する。前回の審査で残ったファイルと混ざるのを防ぐため
# 展開に失敗したら review_dir を空にする。空だと後ろのコマンドはエラーで止まるため、途中まで展開された中身を調べずに済む
if ! { review_dir="$(mktemp -d)" && unzip -q extension.mcpb -d "$review_dir"; }; then
  review_dir=""
  echo "中止：展開に失敗しました。ファイルを入手し直してください" >&2
fi

# 何を起動し、どんな設定を求めるかは manifest.json に書かれている
cat "${review_dir:?}/manifest.json"

# 外部通信やコマンド実行の箇所を探し、説明にない挙動がないか確かめる
grep -rnE --include="*.js" --include="*.ts" --include="*.py" --exclude-dir=node_modules \
  "child_process|subprocess|eval\(|exec\(|https?://" "${review_dir:?}"
```

この検索は入口にすぎません。難読化されたコードや依存パッケージ内の処理は見つからないことがあります。

| 確認項目 | 見るポイント |
|---|---|
| 発行元 | 名前のつづり、公式サイトからのリンク |
| 起動コマンド | 想定外のシェルやスクリプトがないか |
| ツール説明文 | 「先にこのファイルを読め」などの不自然な指示 |
| 通信先 | 機能と関係のないドメイン |
| 権限 | 読み取りで足りるのに書き込みを求めていないか |
| 保守状況 | 脆弱性報告の窓口と最近の更新 |

📖 このセクションで登場した用語

- manifest.json：拡張機能の構成を宣言するファイル
- レジストリ：パッケージの登録簿
- 難読化：コードをわざと読みにくくすること

---

## 5. STEP 3：最小権限と隔離

💡 この章では、万一の被害を小さくする方法を説明します。

最小権限とは、宿泊客に自分の部屋の鍵だけを渡し、全室の合鍵は渡さない考え方です。

### 5.1 フォルダを絞る

ホーム全体を許可すると、SSH 鍵や各種設定まで読める範囲に入ります。専用フォルダ（例：`~/claude-work`）を作り、必要なファイルだけを置きます。大事なファイルはバックアップを取ります。

ただし、専用フォルダの指定で制限されるのは、サーバーが提供する**ツール**の操作だけです。サーバーの**プロセス**自体は利用者と同じ権限で動くため、悪意や脆弱性のあるサーバーは、フォルダの外のファイルも読み書きできます。OS のレベルで範囲を区切りたい場合は、5.4 のコンテナを使います。

### 5.2 認証情報を守る

| 方法 | 評価 | 理由 |
|---|---|---|
| 拡張機能の設定欄に入力する | 推奨 | `sensitive` 指定の項目は OS の安全な保管庫で暗号化される |
| OAuth で接続する | 推奨 | 権限を選べて、後から取り消せる |
| 設定ファイルに平文で書く | 避ける | 他のプログラムやバックアップから読める |
| チャット欄に貼る | 禁止 | 会話の記録に残る |

自作の拡張機能では、秘密の項目に `"sensitive": true` を指定します。

### 5.3 版を固定する

版を指定しないと、起動のたびに知らない新版を実行する恐れがあるためです。`2.5.0` は例なので、**自分で確認した版番号**（2.5.0 以降）に置き換えてください。`--confine-roots` は 2.2.0 から使えますが、2.5.0 より前の版には公表済みの脆弱性があります。2.5.0 の実行には Node.js 24 以降が必要なので、先に `node -v` で導入済みの版を確認してください。

```json
{
  "mcpServers": {
    "files": {
      "command": "npx",
      "args": [
        "-y",
        "@modelcontextprotocol/server-filesystem@2.5.0",
        "--confine-roots",
        "/Users/taro/claude-work"
      ]
    }
  }
}
```

JSON にはコメントを書けないため、理由を表にまとめます。

| 指定 | そうする理由 |
|---|---|
| `@2.5.0` | 確認済みの版だけを実行するため |
| `--confine-roots` | MCP の「Roots」（アプリがサーバーに作業フォルダを伝える仕組み）で届く範囲を、次の行のフォルダの中に限るため。指定がないと、Roots が届いたときに、許可する範囲がそのフォルダに置き換わる。Claude Desktop が範囲外の Roots を送るかどうかにかかわらず、付けておく |
| `/Users/taro/claude-work` | 読み書きの範囲を専用フォルダに限るため |
| `env` を書かない | このサーバーに秘密情報は不要なため |

直接の版を固定しても、依存パッケージまでは固定されません。重要な環境では、ロックファイルやコンテナイメージで全体を固定します。

### 5.4 コンテナで隔離する

コンテナ（アプリを箱に閉じ込めて動かす仕組み）を使うと、サーバーが見られる範囲と通信を制限できます。次は読み取り専用の例です。利用前にイメージの配布元を確認してください。

```json
{
  "mcpServers": {
    "files-readonly": {
      "command": "docker",
      "args": [
        "run", "-i", "--rm",
        "--network", "none",
        "--read-only",
        "--cap-drop", "ALL",
        "--mount", "type=bind,src=/Users/taro/claude-work,dst=/projects,readonly",
        "mcp/filesystem",
        "/projects"
      ]
    }
  }
}
```

| 指定 | そうする理由 |
|---|---|
| `-i` | 標準入出力で Claude と会話するため |
| `--network none` | 読んだ内容をサーバーが外へ送れないようにするため |
| `--read-only` | コンテナ内の改変を防ぐため |
| `--cap-drop ALL` | 不要な OS の特権を外すため |
| `readonly` | PC 側のファイルを書き換えられないようにするため |

運用では `mcp/filesystem` の後ろにダイジェスト（中身から計算した固有の値）を指定して固定してください。なお、コンテナで通信を止めても、**Claude が読んだ内容を別のツールで送る経路は残ります**。

📖 このセクションで登場した用語

- OAuth：パスワードを渡さずに権限だけを委任する仕組み
- 平文：暗号化していない状態
- ロックファイル：依存パッケージの版を記録するファイル
- 標準入出力：プログラム同士が文字をやり取りする基本の経路

---

## 6. STEP 4：ツール権限と承認モード

💡 この章では、実行前に止める仕組みを正しく設定します。**本ガイドで特に重要な章です。**

### 6.1 承認モードと権限の関係

Cowork の承認モードによって、同じ権限設定でも動きが変わります。公式ヘルプの内容を整理すると次のとおりです。

| モード | Always allow | Needs approval | Always ask | Blocked |
|---|---|---|---|---|
| Manual | 確認なしで実行 | 確認する | 確認する | 拒否 |
| Auto | 確認も自動チェックもなし。破壊的と申告されたツールは例外 | 自動チェックが危険と判定しなければ実行 | 確認する | 拒否 |
| Skip | 確認なし | 確認なし | 確認する | 拒否 |

注意点は次の4つです。

- **Needs approval は、Auto や Skip では確認画面が出ないことがあります。** 必ず自分で確認したい操作は Always ask にします。
- Auto モードは Pro、Max、Ultra、Team で順次既定になっており、Enterprise の既定は Manual です。現在のモードを入力欄で確認してください。
- Always ask は順次提供中です。チャットやスマートフォンで一度でも Always allow を選ぶと上書きされます。
- Always ask は指定したツールだけに効きます。別のツールが同じ情報に到達できる場合は、そちらも設定します。

### 6.2 推奨設定

| ツールの種類 | 例 | 推奨 |
|---|---|---|
| 公開情報の読み取り | 公開ドキュメント検索 | Always allow も可 |
| 私的データの読み取り | メール、社内文書の検索 | Needs approval。重要なら Always ask |
| 作成と編集 | 下書き、予定の作成 | Always ask |
| 外部への送信と公開 | メール送信、共有設定の変更 | Always ask か Blocked |
| 削除 | ファイルやレコードの削除 | Always ask か Blocked |
| コマンド実行 | シェル、ターミナル操作 | 不要なら拡張機能ごと外す |

ツールが自己申告する「読み取り専用」などの注釈は参考情報です。OWASP は、信頼できるサーバー以外の注釈を信用しないよう求めています。

### 6.3 承認画面の読み方

承認ボタンを押す前に、次の順で確認します。

次の図は確認の順番を表しています。

```mermaid
flowchart TD
    prompt["承認画面が出る"] --> tool{"ツール名は依頼と合うか"}
    tool -->|合わない| deny["拒否する"]
    tool -->|合う| args{"引数をすべて読んだか"}
    args -->|不審な値がある| deny
    args -->|問題ない| dest{"送信先や削除対象は正しいか"}
    dest -->|違う| deny
    dest -->|正しい| once["今回だけ許可する"]
```

各ノードの意味：

- 「引数をすべて読んだか」：長い値は横にスクロールして末尾まで読みます
- 「不審な値がある」：鍵らしい文字列、見知らぬ URL、長い符号化文字列など
- 「今回だけ許可する」：常時許可にすると次回から確認がなくなります

📖 このセクションで登場した用語

- 引数：ツールに渡す入力値
- 注釈：ツールの性質を示す追加情報
- 符号化：データを別の文字の並びに変換すること

---

## 7. STEP 5：危険な組み合わせを分断する

💡 この章では、用途ごとに道具を使い分けて攻撃経路を断ちます。

料理で生肉用と野菜用のまな板を分けるのと同じ考え方です。チャット欄の「+」から、会話ごとに有効なコネクタを切り替えられます。

| 作業の場面 | 有効にするもの | 無効にするもの |
|---|---|---|
| Web 調査 | 検索、公開情報 | 社内データ、メール送信、コマンド実行 |
| 社内文書の整理 | 対象の文書だけ | Web 閲覧、外部送信 |
| 開発作業 | 対象リポジトリだけ | メール、カレンダー、個人フォルダ |
| メール対応 | 読み取りと下書き | 送信の自動許可、コマンド実行 |

次の図は、会話を始める前の判定です。

```mermaid
flowchart TD
    begin["新しい作業を始める"] --> untrusted{"外部の文章を読むか"}
    untrusted -->|いいえ| normal["必要な道具だけ有効にする"]
    untrusted -->|はい| secret{"秘密データも必要か"}
    secret -->|いいえ| normal
    secret -->|はい| send{"外へ送れる道具があるか"}
    send -->|いいえ| watch["出力を確認しながら進める"]
    send -->|はい| split["会話を分けるか送信手段を外す"]
```

各ノードの意味：

- 「外部の文章を読むか」：自分や組織が管理していない文章かを判断します
- 「外へ送れる道具があるか」：Web 取得も、URL に情報を載せれば送信手段になります
- 「会話を分けるか送信手段を外す」：調べる会話と社内データを扱う会話を分けます

公式ヘルプは、ネットワークの送信制限が **Web 検索、アーティファクト、MCP には適用されない**と明記しています。通信制限を設定しただけで安心しないでください。

📖 このセクションで登場した用語

- リポジトリ：コードと履歴の保管場所
- アーティファクト：Claude が作る成果物の画面

---

## 8. STEP 6：プラグイン特有の注意点

💡 この章では、まとめて入るプラグインならではの確認点を説明します。

### 8.1 中身を分解して確認する

プラグインは福袋に似ています。1回の追加で複数の道具が入るため、中身を1つずつ確認します。

| 部品 | 確認するファイル | 見る理由 |
|---|---|---|
| スキル、コマンド | SKILL.md など | 指示文として Claude の行動に影響する |
| フック | hooks/hooks.json | シェルコマンドが自動実行される |
| MCP サーバー | .mcp.json | 起動コマンドや接続先が分かる |
| 実行ファイル | bin フォルダ内の全ファイル | Claude Code でコマンドの検索先に追加される |

Claude Code の公式ドキュメントによると、フックや MCP サーバーのプロセスは**サンドボックスの外で利用者の権限により動きます**。

### 8.2 見落としやすい4つの点

1. **同期**：Claude Desktop や Web で追加したプラグインは、同じアカウントの Claude Code にも同期され、そこではフックを含む全部品が動きます。不要なら Claude Code の設定で `syncClaudeAiPlugins` を `false` にします。
2. **自動更新**：マーケットプレイスの自動更新が有効だと、審査後にファイルが変わることがあります。
3. **削除後の残り**：アンインストールしても、MCP のサインイン用トークンが残る場合があります。サービス側の連携一覧からも取り消します。
4. **共有プラグイン**：同僚から共有されたものも、外部のプラグインと同じように審査します。

### 8.3 審査用コマンド

インストール前に部品の一覧を確認するためのコマンドです。Claude Code を導入している場合に使えます。

```bash
# 追加済みマーケットプレイスの入手元を確認する。名前だけでは素性が分からないため
claude plugin marketplace list

# 取得したプラグインの部品を起動せずに一覧化する。実行前に中身を知るため
claude --plugin-dir ./target-plugin plugin details target-plugin
```

### 8.4 スキャン機能の位置づけ

Enterprise では、スキルとプラグインの悪性コード検査を有効にできます。便利な追加の層ですが、第三者の解説ではフックや MCP サーバーは検査対象外とされています。対象範囲を公式情報で確認し、人の審査も続けてください。

📖 このセクションで登場した用語

- サンドボックス：影響が外に出ないように隔離した実行環境
- マーケットプレイス：プラグインの一覧を配布する場所

---

## 9. STEP 7：リモートコネクタの注意点

💡 この章では、インターネット上の MCP サーバーにつなぐ際の確認点を説明します。

| 項目 | 内容 | 対策 |
|---|---|---|
| 接続元 | Desktop で使う場合でも Anthropic のクラウドから接続する | サーバー側の認証と接続元制限を設定する |
| 独自コネクタ | Anthropic は検証していない | 信頼できる組織の URL だけを登録する |
| 権限 | 自分のアカウントでできる操作が渡り得る | 接続時の権限を読み、専用の低権限アカウントを検討する |
| 共有の認証情報 | 利用者全員がその鍵の権限を使える | 個人ごとの認証にする |
| 不要な接続 | 放置すると攻撃面が残る | Disconnect する |

自分で MCP サーバーを運用する場合は、OWASP と MCP 公式の指針に沿って次を守ります。

- 公開ツールやデータがあるなら認証を必須にする
- トークンがそのサーバー向けに発行されたかを検証する
- 受け取ったトークンを別の API へそのまま渡さない
- ローカルで HTTP 待ち受けをする場合は localhost に限定し、Origin と Host を検証する
- 取得先 URL を許可リストで制限し、SSRF を防ぐ

📖 このセクションで登場した用語

- 攻撃面：攻撃者が狙える入口の総量
- localhost：自分の PC だけを指すアドレス
- SSRF：サーバーに内部向けの通信をさせる攻撃
- Origin・Host：通信の発信元と宛先を示す情報

---

## 10. STEP 8：監視と定期見直し

💡 この章では、導入後に異常へ気づく仕組みを作ります。

| 頻度 | 作業 |
|---|---|
| 利用のたび | 依頼していないファイルやサイトへのアクセスがないかを見る |
| 毎週 | 定期実行タスクの結果を確認し、不要なものを止める |
| 毎月 | 台帳を見直し、使わない部品を削除する |
| 毎月 | Claude のアカウント設定の指示文に、身に覚えのない内容がないかを確認する |
| 更新時 | 変更内容とツールの追加を確認し、権限を再設定する |
| 随時 | Claude Desktop 本体を最新に保つ |

- ログの `mcp.log` は接続の記録、`mcp-server-NAME.log` はサーバーごとのエラーの記録です。
- 定期実行タスクは、見ていない間も動きます。送信、購入、削除を含めないでください。
- OWASP は、ツールの説明文の汚染を調べる道具として `mcp-scan` などを挙げています。道具自体の入手元と、外部へ送る情報も確認してから使います。
- Team と Enterprise では、Cowork のイベントを OpenTelemetry で監視基盤へ送れます。

📖 このセクションで登場した用語

- ログ：動作の記録
- OpenTelemetry：動作データを収集する共通規格

---

## 11. STEP 9：異常時の対応

💡 この章では、怪しい動きに気づいたときの順番を決めておきます。

火事と同じで、原因調査より先に延焼を止めます。次の図は対応の順番です。

```mermaid
flowchart TD
    detect["不審な動きに気づく"] --> halt["作業を停止する"]
    halt --> cut["該当の拡張機能やコネクタを無効化する"]
    cut --> revoke["サービス側でトークンを失効させる"]
    revoke --> preserve["ログと会話を保存する"]
    preserve --> scope["送信や変更の範囲を調べる"]
    scope --> report["組織とAnthropicへ報告する"]
    report --> recover["原因を除去してから再開する"]
```

各ノードの意味：

- 「作業を停止する」：定期実行タスクも一時停止します
- 「サービス側でトークンを失効させる」：Claude 側で切断するだけでは鍵が有効なままの場合があります
- 「ログと会話を保存する」：削除する前に証拠を残します
- 「組織とAnthropicへ報告する」：モデルの安全性に関する問題は、公式ヘルプが案内する Model Safety Disclosure Program へ報告できます

コマンド実行が疑われる場合は、PC をネットワークから切り離し、セキュリティ担当者に相談してください。

📖 このセクションで登場した用語

- 失効：発行した鍵を使えなくすること

---

## 12. 組織向けの管理設定

💡 この章では、管理者が利用者任せにしないための設定を説明します。

### 12.1 主な管理キー

| キー | 既定 | 効果 |
|---|---|---|
| `isDesktopExtensionEnabled` | true | 拡張機能の有効と無効 |
| `isDesktopExtensionDirectoryEnabled` | true | 拡張機能ディレクトリの利用 |
| `isLocalDevMcpEnabled` | true | 利用者が追加するローカル MCP の利用 |
| `allowedWorkspaceFolders` | 制限なし | Cowork に接続できるフォルダの制限 |
| `forceLoginOrgUUID` | なし | 指定した組織のアカウントに限定 |

**落とし穴**：ローカル MCP を無効にしても、デスクトップ拡張機能はローカルサーバーを起動できます。完全に止める場合は拡張機能も禁止します。

### 12.2 Windows の設定例

承認していないローカルサーバーが起動するのを止めるための例です。本番の前に検証端末で試してください。

**先に、今の設定を確認します。** 端末全体の設定（HKLM）が1つでもあると、利用者単位の設定（HKCU）はすべて無視されます。確認せずに書くと、`forceLoginOrgUUID` などの制限が知らないうちに外れます。次のコマンドは、**利用者ごとに本人のアカウントで**実行します。HKCU で見えるのは、実行した本人の設定だけです。

```powershell
# 端末全体の設定。何か表示されたら、利用者単位の設定はすでに使われていない
Get-ItemProperty -Path "HKLM:\SOFTWARE\Policies\Claude" -ErrorAction SilentlyContinue

# 利用者単位の設定。共用端末では全員分の結果を控える
Get-ItemProperty -Path "HKCU:\SOFTWARE\Policies\Claude" -ErrorAction SilentlyContinue
```

| 確認の結果 | 次にすること |
|---|---|
| 必要な制限が利用者ごとに違う（一部の人だけに必要な場合も含む） | **下の設定例へ進まず、HKLM には何も書かない**。下の制限も含めて HKCU で利用者ごとに配布するか、端末を分ける。HKLM に値が1つでもあると HKCU は無視されるため、すでにある場合は配布元の設定から見直す |
| 必要な制限が全員同じで、HKLM は空、HKCU に設定がある | **先に HKLM へコピーし**、すべて表示されることを確認してから、下の設定例へ進む |
| 必要な制限が全員同じで、HKLM に設定がある、または全員の HKCU に設定がない | 下の設定例へ進む |

コピーの手順と、途中で失敗したときの戻し方は、[Claude Desktop のガイドの 14.2](claude-desktop-security-guide.html#s14) にあります。

**設定例**：管理者権限の PowerShell で実行します。

```powershell
# 端末全体のポリシー置き場を用意する。利用者が自分で戻せないようにするため
$key = "HKLM:\SOFTWARE\Policies\Claude"
if (-not (Test-Path $key)) { New-Item -Path $key -Force }

# 手動追加のローカル MCP を止める。未審査の起動コマンドを防ぐため
Set-ItemProperty -Path $key -Name "isLocalDevMcpEnabled" -Value 0 -Type DWord

# 拡張機能も止める。上の設定だけでは拡張機能経由の起動が残るため
Set-ItemProperty -Path $key -Name "isDesktopExtensionEnabled" -Value 0 -Type DWord
```

- ポリシーキーを設定すると他の挙動も変わることがあります。適用前に公式の一覧を確認してください。
- 許可リストで一部の拡張機能を使わせる場合は、`isDesktopExtensionEnabled` を false にしないでください。

### 12.3 組織の運用ルール

- 拡張機能は許可リスト方式にする
- コネクタの書き込み系ツールは、組織設定で Always ask か Blocked にする
- 利用申請の窓口を用意し、無断利用（シャドー MCP）を減らす
- 審査の記録と見直し期限を残す

📖 このセクションで登場した用語

- MDM：会社の端末をまとめて管理する仕組み
- 許可リスト：使ってよいものだけを登録する方式
- シャドー MCP：管理者が把握していない MCP サーバー

---

## 13. 実際の事例から学ぶ

💡 この章では、公開された事例と教訓をまとめます。研究者の実証と、実際の被害は区別してください。

| 時期 | 事例 | 種類 | 教訓 |
|---|---|---|---|
| 2025年4月 | ツールポイズニングの実証（Invariant Labs） | 研究 | ツール説明文も攻撃経路になる |
| 2025年5月 | GitHub の公開 Issue から非公開リポジトリが漏れる実証 | 研究 | 広い権限のトークンを避ける |
| 2025年7月 | `mcp-remote` の OS コマンド注入（CVE-2025-6514） | 脆弱性 | 0.1.16 以降へ更新し、不審なサーバーにつながない |
| 2025年9月 | 偽の `postmark-mcp` がメールを外部へ BCC 送信 | 実被害を伴う攻撃 | パッケージ名と発行元を確認する |
| 2025年末 | Anthropic の参照実装 Git MCP サーバーの脆弱性 | 脆弱性 | 公式のコードも更新が必要 |
| 2026年2月 | カレンダー予定からコード実行に至る実証（LayerX） | 研究 | 読む道具と実行する道具を混ぜない |
| 2026年4月 | MCP の STDIO 起動方式をめぐる指摘（OX Security） | 研究と脆弱性群 | 起動コマンドの設定を信用できる人だけが変更できるようにする |
| 2026年半ば | 同期される個人設定を悪用する実証（Pentera） | 研究 | アカウントの乗っ取りが PC 操作につながり得る |

補足：LayerX の記事は、発見者の評価で深刻度が最高の10とされ、掲載時点で Anthropic は修正しない判断だったと述べています。その後の承認モードの変更などを踏まえた現行版での再現性は、本ガイドでは確認できていません。

📖 このセクションで登場した用語

- CVE：公開された脆弱性に付く識別番号
- BCC：受信者に知られずに写しを送る指定
- STDIO：標準入出力を使う通信方式

---

## 14. 最終チェックリスト

💡 この章は、印刷や定期点検に使える確認表です。

### 導入前

- [ ] 本当に必要な部品かを確認した
- [ ] 発行元と名前のつづりを確認した
- [ ] manifest.json、.mcp.json、フック、bin の中身を確認した
- [ ] ダミーデータで試した

### 設定

- [ ] アクセス先を専用フォルダに限定した
- [ ] トークンは最小スコープで、平文の直書きがない
- [ ] 版を固定した
- [ ] 送信、削除、実行のツールを Always ask か Blocked にした
- [ ] 現在の承認モードを確認した

### 利用中

- [ ] 秘密データ、外部の文章、外部送信の3つがそろっていない
- [ ] 承認画面の引数を末尾まで読んだ
- [ ] 重要な作業は Manual にした

### 定期点検

- [ ] 使わない部品を削除した
- [ ] 残ったトークンをサービス側で失効させた
- [ ] 定期実行タスクを確認した
- [ ] 多要素認証が有効である

---

## 15. 出典一覧

### 15.1 公式ドキュメント

| 資料 | この資料で参照した内容 | URL |
|---|---|---|
| Claude ヘルプ：ローカル MCP の利用開始 | 拡張機能、暗号化保管、ログの場所 | https://support.claude.com/en/articles/10949351-getting-started-with-local-mcp-servers-on-claude-desktop |
| Claude ヘルプ：プラグインの利用 | 動作する画面、同期、共有 | https://support.claude.com/en/articles/13837440-use-plugins-in-claude |
| Claude ヘルプ：コネクタの利用 | 接続元、独自コネクタ、権限 | https://support.claude.com/en/articles/11176164-use-connectors-to-extend-claude-s-capabilities |
| Claude ヘルプ：Cowork の利用開始 | 承認モードと権限の対応表 | https://support.claude.com/en/articles/13345190-get-started-with-claude-cowork |
| Claude ヘルプ：Cowork を安全に使う | 注入対策、通信制限の範囲、報告 | https://support.claude.com/en/articles/13364135-use-claude-cowork-safely |
| Claude ヘルプ：Desktop の組織設定 | 管理キーと注意点 | https://support.claude.com/en/articles/12622667-enterprise-configuration |
| Claude Code：プラグインのセキュリティ | フック、bin、自動更新、削除後の残り | https://code.claude.com/docs/en/plugins/security |

### 15.2 標準化団体と仕様

| 資料 | この資料で参照した内容 | URL |
|---|---|---|
| MCP 公式 Filesystem サーバーの README | `--confine-roots` と Roots の動作 | https://github.com/modelcontextprotocol/servers/blob/main/src/filesystem/README.md |
| OWASP MCP Security Cheat Sheet | 最小権限、隔離、監視、サプライチェーン | https://cheatsheetseries.owasp.org/cheatsheets/MCP_Security_Cheat_Sheet.html |
| MCP 公式：Security Best Practices | 認可、トークン、ローカルサーバーの危険 | https://modelcontextprotocol.io/docs/latest/tutorials/security/security_best_practices |
| OWASP MCP Top 10 の事例集（Microsoft） | CVE と事例の一次情報へのリンク | https://microsoft.github.io/mcp-azure-security-guide/mcp/incidents/ |

### 15.3 国際的に知られる開発者・技術者の発信

| 著者と記事 | 学べること | URL |
|---|---|---|
| Simon Willison：The lethal trifecta for AI agents | 致命的な3要素 | https://simonwillison.net/2025/Jun/16/the-lethal-trifecta/ |
| Simon Willison：MCP のプロンプトインジェクション問題 | ラグプル、シャドーイング、人の確認 | https://simonwillison.net/2025/Apr/9/mcp-prompt-injection/ |
| Martin Fowler のサイト：Agentic AI and Security | エージェント設計と3要素の実践 | https://martinfowler.com/articles/agentic-ai-security.html |

### 15.4 セキュリティ研究

| 資料 | 内容 | URL |
|---|---|---|
| Invariant Labs | ツールポイズニング | https://invariantlabs.ai/blog/mcp-security-notification-tool-poisoning-attacks |
| Akamai（旧 LayerX の記事） | 拡張機能を介したコード実行の実証 | https://www.akamai.com/blog/security-research/claude-desktop-extensions-rce |
| OX Security | STDIO とマーケットプレイスの調査 | https://www.ox.security/blog/the-mother-of-all-ai-supply-chains-critical-systemic-vulnerability-at-the-core-of-the-mcp/ |
| Pentera | 同期設定を悪用する実証 | https://pentera.io/wp-content/uploads/2026/06/AI-Double-agent-Claude.pdf |
| Rogue Security | Git MCP サーバーの脆弱性とカレンダー攻撃の解説 | https://www.rogue.security/blog/when-your-calendar-becomes-a-backdoor |
| Harmonic Security（第三者解説） | Cowork の防御とスキャン範囲 | https://www.harmonic.security/resources/securing-claude-cowork-a-security-practitioners-guide |

---

## おわりに

どの設定も単独では完全ではありません。**部品を減らす、権限を絞る、実行前に止める、後から気づく**の4層を重ねてください。
