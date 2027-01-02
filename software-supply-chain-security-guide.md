# ソフトウェアサプライチェーンセキュリティ 初学者向けベストプラクティスガイド

> **情報時点**: 2026年11月15日（ウェブ検索に基づく）
> **対象読者**: ソフトウェア開発・QA・SRE・セキュリティの初学者〜中級者
> **ゴール**: 「何が危険なのか」を理解し、**明日から設定できる10のステップ**で自分のプロジェクトを守れるようになる
> **表記ルール**: ASCII図は使わず、フローチャートは Mermaid、図解・表は Markdown で記述します

---

## 目次

0. [このガイドの読み方](#0-このガイドの読み方)
1. [なぜ今、サプライチェーンなのか（2025〜2026年の事件）](#1-なぜ今サプライチェーンなのか2025年2026年の事件)
2. [基礎知識：ソフトウェアサプライチェーンとは](#2-基礎知識ソフトウェアサプライチェーンとは)
3. [全体ロードマップ（10ステップ）](#3-全体ロードマップ10ステップ)
4. [Step 1：依存関係を「見える化」する](#step-1依存関係を見える化する)
5. [Step 2：取り込むものを「固定」し「減らす」](#step-2取り込むものを固定し減らす)
6. [Step 3：新しい版は「寝かせて」から使う（クールダウン）](#step-3新しい版は寝かせてから使うクールダウン)
7. [Step 4：インストール時のコード実行を止める](#step-4インストール時のコード実行を止める)
8. [Step 5：アカウントと公開経路を守る](#step-5アカウントと公開経路を守る)
9. [Step 6：CI/CD パイプラインを堅牢化する](#step-6cicd-パイプラインを堅牢化する)
10. [Step 7：成果物の「信頼の証拠」を残す（SBOM・署名・来歴）](#step-7成果物の信頼の証拠を残すsbom署名来歴)
11. [Step 8：開発者の端末と AI エージェントを守る](#step-8開発者の端末と-ai-エージェントを守る)
12. [Step 9：侵害を前提に「最初の1時間」を準備する](#step-9侵害を前提に最初の1時間を準備する)
13. [Step 10：組織・規制の枠組みと結びつける](#step-10組織規制の枠組みと結びつける)
14. [補足：著名開発者・公的機関の投稿から見たその他のベストプラクティス](#補足著名開発者公的機関の投稿から見たその他のベストプラクティス)
15. [異論・限界・注意点](#異論限界注意点)
16. [実行チェックリスト](#実行チェックリスト)
17. [参考URL一覧](#参考url一覧)

---

## 0. このガイドの読み方

**なぜこの順番か**：サプライチェーン対策は項目が多く、全部を一度にやろうとすると挫折します。そこで「効果が大きく、工数が小さいもの」から順に並べました。まず Step 1〜4 だけを実施するだけでも、2025〜2026年の主要な攻撃の多くを避けられる設計です。

**例え話**：家庭の食事にたとえると、次のようになります。

| 食事の世界 | ソフトウェアの世界 |
|---|---|
| スーパーで買う食材 | ライブラリ（依存関係） |
| 調理器具・キッチン | ビルドツール・CI/CD |
| 流通・配送 | パッケージレジストリ（公開倉庫） |
| 原材料表示 | SBOM（ソフトウェア部品表） |
| 産地・製造履歴の証明 | 署名・来歴（provenance） |
| 料理人自身の手洗い・体調管理 | 開発者の端末・アカウント管理 |

料理人（あなた）がどれだけ丁寧でも、食材や配送に毒が混ざれば客（ユーザー）が被害を受けます。これがサプライチェーン攻撃の本質です。

**出典ラベルの意味**（参考URL一覧と本文で使います）

| ラベル | 意味 | 読み方の注意 |
|---|---|---|
| 🏛 公的機関 | CISA・NCSC・OWASP・経産省・EU など | 一次情報に近い |
| 👤 開発者個人 | 著名な開発者・メンテナ本人のブログ | 実務経験に基づくが個人の見解を含む |
| 🏗 プロジェクト公式 | GitHub、npm、PyPI、各OSSの公式ブログ・Changelog | 製品仕様の一次情報 |
| 🏢 ベンダー | セキュリティ製品会社のブログ | 技術情報は有用だが、販売目的の視点を含む |
| 📰 報道・二次情報 | ニュース、解説記事、個人の解析記事 | 一次情報で再確認が必要 |

> 📖 **このセクションで登場した用語**
>
> - **依存関係（dependency）**：自分のプログラムが借りて使っている他人のコード
> - **レジストリ**：ライブラリを公開・配布する倉庫（npm、PyPI など）
> - **SBOM**：ソフトウェアに含まれる部品の一覧表（食品の原材料表示に相当）
> - **来歴（provenance）**：その成果物が「いつ・どこで・どう作られたか」の記録

---

## 1. なぜ今、サプライチェーンなのか（2025年〜2026年の事件）

**なぜ事件から見るのか**：対策は「どの攻撃を止めたいのか」が分かって初めて腹落ちします。以下は、本ガイドの各 Step の根拠になる実際の事件です。

### 1-1. 主な事件の年表

| 時期 | 事件 | 何が起きたか | 学べること | 対応 Step |
|---|---|---|---|---|
| 2025年3月 | tj-actions/changed-files | 人気の GitHub Action のタグが悪意あるコミットへ付け替えられ、CIの秘密情報がログに出力された。約23,000のリポジトリが参照していたが、コミットSHAで固定していたリポジトリは影響を受けなかった（🏢 Aikido） | タグは「動かせる札」。SHAは「指紋」 | 6 |
| 2025年9月 | Shai-Hulud（初代） | npm で自己増殖するワーム（＝感染先から別の感染先へ自分で広がる悪意あるコード）が登場（📰 解析記事） | 盗まれたトークンで別のパッケージが連鎖的に汚染される | 3, 4, 5 |
| 2025年11月 | Shai-Hulud 2.0 | 25,000以上の悪意あるGitHubリポジトリが作られ、複数の有名企業が影響を受けた（📰 解析記事） | 影響は数日で桁違いに広がる | 3, 5 |
| 2026年3月19日 | Trivy（TeamPCP） | セキュリティスキャナ Trivy の GitHub Action の76/77個のタグ（trivy-action）と全7タグ（setup-trivy）が悪意あるコミットへ付け替えられ、約12時間、CIの秘密情報が盗まれた。CVE-2026-33634、CISA KEV（悪用確認済み脆弱性カタログ）に3月26日登録（📰 CSA資料・解析記事） | **セキュリティツール自体**も供給元になりうる。侵害後の掃除が不完全だと残った認証情報で再侵害される | 5, 6, 9 |
| 2026年3月24日 | LiteLLM（PyPI） | Trivy 経由で盗まれた認証情報を足がかりに、1.82.7 / 1.82.8 が悪意ある版として公開された（📰 解析記事） | 1つの侵害が別のプロジェクトへ連鎖する | 3, 6 |
| 2026年3月31日 | axios（npm） | メンテナが偽会社を装った社会工学（＝人をだまして操作させる手口）で端末を感染させられ、アカウントが乗っ取られた。悪意ある版（1.14.1 / 0.30.4）が約3時間公開され、npm が削除（🏢 Huntress、🏢 Endor Labs、📰 oss-security） | 公開から検知・削除まで**数時間**。待てば避けられた | 3, 5 |
| 2026年4月22日 | Bitwarden CLI（npm） | 約93分間、悪意ある版が公開された（📰 解析記事） | 検知が早くても、その間の自動更新は被害を受ける | 3 |
| 2026年5月11日 | TanStack（Mini Shai-Hulud） | 42パッケージ・84版が数分間で悪意ある版として公開。**正規の OIDC 公開経路で、有効な来歴付き**だった。GitHub Actions の `pull_request_target`・キャッシュ汚染・OIDCトークン窃取の連鎖が原因（📰 複数の解析記事） | 「署名・来歴あり」は安全の保証ではない。CI の設計が最後の砦 | 5, 6, 7 |
| 2026年5月28日 | Nx Console / Megalodon | CISA が開発者エコシステムと CI/CD を狙う複数のキャンペーンに公式警告。「新しいパッケージは少なくとも3時間待つ」と助言（🏛 CISA） | 公的機関も「待つ」ことを推奨し始めた | 3, 6 |
| 2026年6月4日 | 英国 NCSC のブログ | Mini Shai-Hulud を例に、依存関係の見直しと自動更新の抑制を推奨（🏛 NCSC） | 国レベルのガイダンス化 | 2, 3, 5 |
| 2026年7月 | レジストリ側の対策が集中 | npm 12（7/8）でインストールスクリプトが既定オフ、Dependabot が既定で3日待機（7/14）、PyPI が公開後14日を過ぎたリリースへのファイル追加を禁止（🏗 公式） | プラットフォーム側の既定値が「安全寄り」に移行中 | 3, 4 |

> 🔎 **読み取りのポイント**：個々の事件は違っても、攻撃者が狙っているのは次の3か所に集約できます。
>
> 1. **人とアカウント**（メンテナのトークン・端末）
> 2. **CI/CD**（タグ付け替え、キャッシュ汚染、OIDCトークン）
> 3. **自動更新の速さ**（公開直後の悪意ある版を、人が見る前に取り込んでしまう）

### 1-2. 統計で見る位置づけ

- OWASP Top 10:2025 では、**A03:2025 Software Supply Chain Failures** が新しい独立カテゴリとして3位に入りました。コミュニティ調査では回答者のちょうど半数が1位に挙げています（🏛 OWASP）。
- 同カテゴリは「発生率が最も高い一方、CVE（脆弱性番号）に結びつくものが少ない」ため、**脆弱性スキャナだけでは見つけにくい**と指摘されています（🏢 Qualys、🏢 GetSafety の解説）。

> 📖 **このセクションで登場した用語**
>
> - **ワーム**：感染先から別の感染先へ、自分で広がる悪意あるコード
> - **タグ**：Git でコミットに付ける名前札（v1.2.3 など）。付け替え可能
> - **コミットSHA**：コミットの内容から計算される40桁の識別子（指紋のようなもの）。付け替え不可
> - **OIDC**：CI がレジストリなどに「私はこのリポジトリのこのワークフローです」と身元を示す仕組み
> - **社会工学**：技術ではなく、人をだまして操作させる攻撃
> - **KEV**：CISA が管理する「実際に悪用が確認された脆弱性」のカタログ

---

## 2. 基礎知識：ソフトウェアサプライチェーンとは

**なぜ全体像を先に見るのか**：「どこで毒が混ざりうるか」を地図にしておくと、後の各 Step がどの地点を守るのかが分かります。

### 2-1. サプライチェーンの全体地図

```mermaid
flowchart LR
    SRC["ソースコード<br/>(自社コード・OSS)"] --> DEP["依存関係<br/>(ライブラリ)"]
    DEP --> BLD["ビルド・CI/CD"]
    BLD --> ART["成果物<br/>(パッケージ・コンテナ)"]
    ART --> REG["配布<br/>(レジストリ)"]
    REG --> RUN["デプロイ・実行<br/>(利用者の環境)"]

    DEVPC["開発者の端末<br/>IDE拡張・AIエージェント"] --> SRC
    DEVPC --> BLD
    ACC["アカウント・トークン"] --> REG
    ACC --> BLD

    T1["悪意ある依存の追加<br/>typosquat・休眠パッケージ乗っ取り"]:::threat --> DEP
    T2["タグ付け替え・キャッシュ汚染<br/>OIDCトークン窃取"]:::threat --> BLD
    T3["アカウント乗っ取り<br/>盗まれた長期トークン"]:::threat --> ACC
    T4["悪意ある拡張機能<br/>プロンプトインジェクション"]:::threat --> DEVPC
    T5["インストール時スクリプト<br/>(postinstall など)"]:::threat --> RUN

    classDef threat fill:#fde2e2,stroke:#c0392b,color:#000;
```

### 2-2. 攻撃手法の早見表

| 攻撃手法 | 狙う場所 | 実例 | 主な対策 Step |
|---|---|---|---|
| メンテナのアカウント乗っ取り | レジストリ上の正規パッケージ | axios（2026年3月） | 3, 5 |
| タグの付け替え | GitHub Actions など | tj-actions、Trivy | 6 |
| 悪意ある依存の追加（typosquat＝綴り違いで誤インストールを狙う手口） | 依存関係 | NCSC が代表的手法として列挙 | 2 |
| 放置パッケージの所有権移転・ドメイン失効の乗っ取り | 依存関係 | NCSC が手法として列挙。2026年4月には所有権移転後の WordPress プラグイン31個にバックドアが追加された事例も報道（📰 GIGAZINE） | 2, 3 |
| インストール時スクリプト | 開発者端末・CI | axios の RAT（遠隔操作ツール）配布 | 4 |
| CI のキャッシュ汚染・OIDCトークン窃取 | CI/CD | TanStack | 6 |
| ワーム（自己増殖） | 複数エコシステム | Shai-Hulud 系 | 3, 4, 5 |
| 悪意ある IDE 拡張 | 開発者端末 | 偽 WakaTime 拡張（OpenVSX、2026年4月、🏢 Aikido） | 8 |
| AI エージェント経由 | 端末・CI | slopsquatting（AI が作り出した架空のパッケージ名を先回り登録する手口）、PromptPwnd | 8 |

> 📖 **このセクションで登場した用語**
>
> - **CI/CD**：コードの自動ビルド・テスト・配布の流れ
> - **typosquat**：有名パッケージに似た名前（綴り違い）を登録して誤インストールを狙う手口
> - **RAT**：遠隔操作型のマルウェア（攻撃者が端末を外から操作できる）
> - **バックドア**：正規の機能に見せかけた、攻撃者専用の裏口

---

## 3. 全体ロードマップ（10ステップ）

**なぜロードマップを示すのか**：効果と工数のバランスを見ながら、段階的に進めるためです。

```mermaid
flowchart TD
    S1["Step 1<br/>見える化<br/>(棚卸し・SBOM)"] --> S2["Step 2<br/>固定と最小化<br/>(lockfile・追加レビュー)"]
    S2 --> S3["Step 3<br/>クールダウン<br/>(新しい版を寝かせる)"]
    S3 --> S4["Step 4<br/>インストール時<br/>スクリプト停止"]
    S4 --> S5["Step 5<br/>アカウントと<br/>公開経路"]
    S5 --> S6["Step 6<br/>CI/CD 堅牢化"]
    S6 --> S7["Step 7<br/>SBOM・署名・来歴"]
    S7 --> S8["Step 8<br/>開発端末と<br/>AIエージェント"]
    S8 --> S9["Step 9<br/>侵害を前提にした<br/>初動準備"]
    S9 --> S10["Step 10<br/>規制・組織の<br/>枠組み"]

    PH1["第1段階: 今日〜今週"]:::phase -.-> S1
    PH1 -.-> S4
    PH2["第2段階: 今月"]:::phase -.-> S5
    PH2 -.-> S7
    PH3["第3段階: 四半期"]:::phase -.-> S9
    PH3 -.-> S10

    classDef phase fill:#e8f0fe,stroke:#3367d6,color:#000;
```

| Step | 目的（一言） | 効果 | 工数の目安 | 最初の一手 |
|---|---|---|---|---|
| 1 | 何を使っているか把握する | ★★★ | 小 | SBOM を1つ生成してみる |
| 2 | 勝手に変わらないようにする | ★★★ | 小 | CI で lockfile 凍結インストールに切り替える |
| 3 | 公開直後の悪意ある版を避ける | ★★★ | 小 | `cooldown` 設定を1行追加する |
| 4 | 「インストールしただけ」で動くコードを止める | ★★★ | 小〜中 | パッケージマネージャを更新し、承認制にする |
| 5 | 乗っ取りと盗難を防ぐ | ★★★ | 中 | メンテナ全員をパスキーにし、長期トークンを廃止する |
| 6 | CI を狙う攻撃を止める | ★★★ | 中 | Action を SHA 固定し、`permissions` を絞る |
| 7 | 成果物の素性を証明・検証する | ★★ | 中〜大 | 署名付き SBOM と来歴の生成 |
| 8 | 端末と AI を守る | ★★★ | 中 | 拡張機能の許可リストと、エージェントの権限制限 |
| 9 | 侵害されても被害を抑える | ★★ | 中 | ローテーション手順書を作り、演習する |
| 10 | 規制・顧客要求に答える | ★★ | 中〜大 | 自社が対象になる規制を特定する |

> 📖 **このセクションで登場した用語**
>
> - **lockfile**：使うライブラリの版と内容のハッシュを固定して記録するファイル（package-lock.json、uv.lock など）
> - **クールダウン**：公開から一定期間が経つまで、新しい版を取り込まない仕組み
> - **ローテーション**：認証情報（トークンやパスワード）を新しいものに交換すること

---

## Step 1：依存関係を「見える化」する

**なぜ最初なのか**：自分が何を使っているのか分からなければ、「このパッケージが侵害された」というニュースが出たときに、影響の有無を判断できません。Aikido のガイドは、axios の悪意あるコードが「誰も明示的にインストールしていないパッケージ」経由で届いた点を挙げ、推移的依存（＝依存の依存）まで把握する必要性を述べています（🏢 Aikido）。

**例え話**：冷蔵庫の中身を把握していない家庭では、「あの食材にリコールが出た」と聞いても、家にあるか分かりません。まず在庫表を作ります。

### 手順

1. **対象を列挙する**：リポジトリ、コンテナイメージ、デプロイ中のサービスを一覧にします。
2. **直接依存と推移的依存を分けて眺める**：直接依存は自分が選んだもの、推移的依存は自動で付いてくるものです。
3. **SBOM を生成する**（下のコード参照）。
4. **既知の脆弱性と突き合わせる**。
5. **生成物を保管し、新しい事件が出たら検索できるようにする**。

```bash
# 例: ビルド済みリリース成果物（./app.tar.gz）から CycloneDX 形式の SBOM を生成する
# なぜ: 後で「この版を使っているか」を機械的に検索できる在庫表を作るため。
#       ソースディレクトリ（dir:.）だけではビルド時に追加・組み込まれる部品が漏れるため、
#       Step 7 で成果物に証明（attest）する sbom.cdx.json はビルド後のリリース成果物から生成する
#       （ソース由来の SBOM を併用する場合も、ビルド後成果物の解析結果で補完してから証明する）。
#       なお syft の file: スキャンは既定で directory タグのカタロガーのみを使うため、
#       lockfile を含まない成果物内のインストール済み JS パッケージも拾えるよう +javascript-package-cataloger を追加する
#       （他の言語エコシステムでインストール済みパッケージのみを含む場合も同様に該当カタロガーを選択し、証明前に SBOM の網羅性を検証する）。
syft file:./app.tar.gz --select-catalogers +javascript-package-cataloger -o cyclonedx-json=sbom.cdx.json

# 例: 既知の脆弱性と照合する（OSV-Scanner v2 系の書式）
# なぜ: 公開済みの脆弱性データベース(OSV)と突き合わせ、既知の問題を先に潰すため。
osv-scanner scan source -r .

# 例(Go): 実際に呼び出している関数が脆弱かどうかまで絞り込む
# なぜ: 依存の中に脆弱性があっても、呼ばれていなければ緊急度が下がる。
#       無関係な更新作業を減らして、本当に危険なものに集中できる。
govulncheck ./...
```

> 💡 **補足（Go 開発者 Filippo Valsorda の指摘）**：ライブラリの脆弱性通知を機械的に全リポジトリへ配るだけだと、影響のない PR が大量に生まれます。彼は到達可能性（脆弱なコードを実際に呼んでいるか）まで見る `govulncheck` を勧めています（👤 words.filippo.io）。

### よくある落とし穴

| 落とし穴 | 対策 |
|---|---|
| SBOM を作って満足し、検索できる場所に置いていない | 成果物と一緒にレジストリへ保管する（Step 7） |
| ソースだけで SBOM を作り、ビルド後に混入した部品が漏れる | CISA 2026 の最小要素の解説でも、ビルド後データが重要になると指摘（🏢 OPSWAT） |
| 一度作ったきり更新しない | ビルドごとに自動生成する |

> 📖 **このセクションで登場した用語**
>
> - **推移的依存**：自分が選んでいないが、依存先がさらに使っているライブラリ
> - **CycloneDX / SPDX**：SBOM の代表的な2つの標準形式
> - **OSV**：Open Source Vulnerabilities。オープンな脆弱性データベース
> - **到達可能性**：脆弱なコードが実際のプログラムから呼ばれうるかどうか

---

## Step 2：取り込むものを「固定」し「減らす」

**なぜ固定するのか**：「昨日はOKだった版」と「今日ビルドしたときの版」が違ってしまうと、悪意ある版が自動で混ざり込めます。固定しておけば意図しない自動変化を防げます。さらにブランチ保護（またはルールセット）で変更にPRとレビューを必須にしていれば、依存の変更は必ず人のレビューを経るPRとして現れます（保護がなければ直接プッシュでマニフェストや lockfile がレビューなしに書き換えられうる点に注意）。

**例え話**：レシピに「トマト缶（任意のメーカー）」とだけ書くと、買う日によって中身が変わります。「A社の400g缶、ロット番号まで指定」と書けば、同じ料理を再現できます。lockfile は後者です。

### 2-1. lockfile を必ずコミットし、CI では「凍結モード」で入れる

Aikido のガイドが挙げる各エコシステムの凍結コマンドは次の通りです（🏢 Aikido）。

| エコシステム | 凍結インストールのコマンド／フラグ |
|---|---|
| npm | `npm ci`（lockfile とずれていたら失敗する） |
| pnpm | `pnpm install --frozen-lockfile` |
| Yarn | `yarn install --immutable` |
| Cargo（Rust） | `cargo build --locked` |
| pip | `--require-hashes`（ハッシュ付き requirements） |
| Go | `go.mod` と `go.sum` が標準で固定（下記） |

```bash
# CI では「インストール」ではなく「再現」を行う
# なぜ: `npm install` は package.json に合わせて lockfile を更新してしまい、
#       意図しない版が入る余地がある。`npm ci` は lockfile と食い違えば失敗する。
#       ブランチ保護やルールセットでPRとレビューを必須にしていれば、変更は必ず
#       レビュー付きのPRとして現れる（保護がなければ直接プッシュでレビューを回避しうる）。
npm ci
```

> 💡 **補足：Go の設計は参考になる**。Filippo Valsorda が Go ブログで説明している通り、Go では依存の版が `go.mod` で決まり、`go.sum` のハッシュで内容が固定され、外の世界で新版が公開されても自動ではビルドに影響しません。依存を変えるのは `go get` / `go mod tidy` のときだけで、変更はレビューに載ります（👤 go.dev/blog/supply-chain）。

### 2-2. 新しい依存を追加するときの判断フロー

**なぜフローにするのか**：「便利そうだからとりあえず追加」を防ぐためです。Go コミュニティには「少しのコピーは、少しの依存よりよい」という格言があり、依存を増やさない文化が供給網リスクを下げると Filippo は述べています（👤 go.dev）。

```mermaid
flowchart TD
    A["新しい依存を追加したい"] --> B{"標準ライブラリや<br/>既存の依存で足りる?"}
    B -- "はい" --> Z["追加しない"]
    B -- "いいえ" --> C{"数行で書ける機能?"}
    C -- "はい" --> D["自前実装またはコピー<br/>(ライセンス確認)"]
    C -- "いいえ" --> E{"メンテナンスは活発?<br/>所有者の変更履歴は?"}
    E -- "不安あり" --> Z
    E -- "問題なし" --> F{"名前の綴り・公開元は正しい?<br/>AIの提案した名前ではない?"}
    F -- "不明" --> G["公式サイトとリポジトリから<br/>パッケージ名を逆引きして確認"]
    G --> F
    F -- "確認済み" --> H{"推移的依存は<br/>多すぎない?"}
    H -- "多い" --> Z
    H -- "許容範囲" --> I["追加する<br/>PRで依存の差分をレビュー"]
```

### 2-3. 具体的なチェック項目

- 公開から日が浅い、ダウンロード数が極端に少ない、リポジトリへのリンクがない場合は慎重に扱う。
- **所有者の変更・放置**：放置パッケージの所有権移転やドメイン失効の乗っ取りは、NCSC が代表的な手口として明記しています（🏛 NCSC）。
- **AI が提案した名前**：実在するか、評判があるかを自分で確認する（Step 8）。

### 2-4. 注意：lockfile は「再現」であって「安全の保証」ではない

固定は「同じものを再現する」仕組みです。最初に取り込んだ版が悪意あるものなら、そのまま固定されます。だから Step 3 以降と組み合わせます。

> 📖 **このセクションで登場した用語**
>
> - **凍結インストール**：lockfile と食い違うとエラーになる、再現専用のインストール方法
> - **go.sum**：Go が依存の内容を検証するための暗号ハッシュ一覧
> - **ベンダリング**：依存のコードを自分のリポジトリに取り込んで管理すること

---

## Step 3：新しい版は「寝かせて」から使う（クールダウン）

**なぜ寝かせるのか**：悪意ある版は、公開後まもなく研究者や自動検知に見つかり、数時間〜数日で削除されることが多いためです。公開直後に飛びつかなければ、多くの攻撃を避けられます。

**例え話**：新商品の発売日に買わず、レビューが出揃うまで数日待つのと同じです。

### 3-1. 根拠：データが示すこと

- William Woodruff（zizmor の作者、ブログ名 yossarian）は、2024〜2025年の有名な供給網攻撃10件を調べ、**8件は攻撃が成立しうる時間窓が1週間未満**だったと報告しました。7日のクールダウンで大半が利用者に届かなかったと見積もり、露出の80〜90%削減が、費用ゼロで設定の手間も小さい方法で得られると述べています（👤 blog.yossarian.net、🏗 Socket 用語集に引用）。
- axios の悪意ある版は公開から約3時間で npm が削除しました（🏢 Huntress、🏢 Endor Labs）。48時間のゲートがあれば、約45時間の余裕を持って回避できたと Aikido は試算しています（🏢 Aikido）。
- Socket は TanStack の84の悪意ある成果物を公開から6分以内に検知したと述べています（🏗 Socket 用語集）。

```mermaid
flowchart LR
    P["悪意ある版が公開<br/>(例: axios 1.14.1)"] --> Q{"取り込みの方式"}
    Q -- "公開直後に自動更新" --> R["約3時間の間に<br/>端末・CIへ侵入"]:::bad
    Q -- "クールダウン 3〜7日" --> S["検知・削除されるまで待つ"]
    S --> T["削除済み<br/>被害を回避"]:::good

    classDef bad fill:#fde2e2,stroke:#c0392b,color:#000;
    classDef good fill:#e3f6e8,stroke:#2e7d32,color:#000;
```

### 3-2. 公式・業界の動き（2026年）

| 日付 | 出来事 | 出典 |
|---|---|---|
| 2025年11月 | Woodruff が「We should all be using dependency cooldowns」を公開 | 👤 |
| 2026年3月 | Andrew Nesbitt が各パッケージマネージャの対応状況を調査（Seth Larson の依頼） | 👤 |
| 2026年6月 | Bundler 4.0.13 が `cooldown` を提供（6月3日） | 👤 Nesbitt |
| 2026年7月14日 | **Dependabot が既定で3日待機**（セキュリティ更新は対象外） | 🏗 GitHub Changelog |
| 2026年7月 | PyPI が公開後14日を過ぎたリリースへのファイル追加を禁止（リリース汚染の予防策） | 📰 BleepingComputer |
| 2026年10月時点 | pnpm 11 と Yarn 4.15 は既定で有効。npm 12 は既定では無効 | 🏗 Socket 用語集 |

### 3-3. 設定方法（エコシステム別）

**なぜ表にするのか**：設定名がツールごとに異なり、Nesbitt は少なくとも14種類の名前が混在していると指摘しています（👤 nesbitt.io）。

| ツール | 設定の書き方（例） | 単位・備考 |
|---|---|---|
| npm（11.10.0以降） | `.npmrc` に `min-release-age=7` | 日。バージョンの公式ドキュメントで確認。`npm ci` は lockfile に記録済みの版にはクールダウンを強制しないため、lockfile の生成・更新時に適用し、lockfile 変更の公開経過時間を承認前に確認する |
| pnpm（10.16以降） | `pnpm-workspace.yaml` に `minimumReleaseAge: 10080` と `minimumReleaseAgeIgnoreMissingTime: false`（v11 で必須） | 分（10080分＝7日）。v11 は既定24時間だが、レジストリメタデータに公開時刻が欠落している場合は既定で経過時間チェックを通過させるため、v11 では `minimumReleaseAgeIgnoreMissingTime: false` を必須としてフェイルクローズにする（代替として、新版の公開経過時間を別途検証する） |
| Yarn（4.10以降） | `.yarnrc.yml` に `npmMinimalAgeGate: 10080` | 分。経過時間フィルタは新規解決時に適用されるため、すでに `yarn.lock` に記録済みの新しい版は `yarn install --immutable` を通過しうる。また、バージョンごとの公開時刻が取得できない版は、Yarn 4.10.0〜4.10.1 では時刻欠落時に、4.10.2以降（欠落／`undefined` は隔離）でも `null`・空文字・不正形式など日時解釈できない値の場合に年齢ゲートを通過しうる（有効な公開時刻を持つ新しい版はフィルタされる）ため、公開時刻がない版を使う前は解決後の lockfile レビューに頼らず別途公開経過時間を確認する。さらにタグ指定では `foo@npm:latest` は年齢ゲートの対象だが、`foo@npm:next` のような `latest` 以外のタグは新規解決時に年齢チェックをバイパスする（4.19.0時点。後からの lockfile レビューでその解決にフィルタが遡及適用されるわけではないため、タグ指定に頼らず公開経過時間を別途確認する）。lockfile の生成・更新時に適用し、lockfile 変更の公開経過時間を承認前に確認する |
| Bun | `bunfig.toml` に `minimumReleaseAge` | 設定名は公式ドキュメントで確認。レジストリメタデータに公開時刻が欠落している版は `minimumReleaseAge` チェックを通過しうるため、新版の公開経過時間を別途確認する |
| uv（0.9.17以降） | `pyproject.toml` の `[tool.uv]` に `exclude-newer = "7 days"`（隣接する `uv.toml` がある場合は `uv.toml` のトップレベルに設定） | 相対期間に対応。レジストリ配布物のみが対象で、新規追加の Git 依存には待機が効かないため、Git 依存は拒否するか経過時間と来歴を別途検証する |
| pip（26.1以降） | `--uploaded-prior-to P7D` | ISO 8601 形式の日数（26.1で相対指定に対応）。リモートインデックス候補をフィルタするが、VCS 要件やローカルパッケージファイルは対象外。新規追加の VCS 依存は7日間待機を回避しうるため、これらを拒否するか経過時間と来歴を別途検証する |
| Poetry（2.4.0以降） | `solver.min-release-age` | |
| Bundler（4.0.13以降） | `Gemfile` に `source "https://rubygems.org", cooldown: 7`（または各環境で `BUNDLE_COOLDOWN=7` / `bundle config set cooldown 7` を必須化） | 日。7日間のクールダウンで新規公開版を除外するには、取得元ソースが各版の `created_at` を提供している必要がある（ソースが `created_at` を返さない・省略する場合は除外が効かないため、新版の公開経過時間を別途確認する）。未コミットの `.bundle/config` のみに依存すると別チェックアウトや CI で効かないため、コミットされた `Gemfile` の `source` 設定を使うか各環境で同等設定を必須化する。既存の `Gemfile.lock` に記録済みの版にはクールダウンを強制しないため、lockfile の生成・更新時に適用し、lockfile 変更の公開経過時間を承認前に確認する |
| Hex（Elixir 2.5） | `mix.exs` に `hex: [cooldown: "7d"]` | 既知の勧告があるロック版では自動で解除 |
| Cargo | 登録所側は Cargo 1.94 で整備。利用者側は Rust 1.98 で不安定版フラグ `-Zmin-publish-age` | まだ安定版ではない |
| Go | 提案中（golang/go#76485） | Dependabot や Renovate で更新側を制御する |
| Dependabot | `cooldown:` の `default-days` ほか | 既定3日。セキュリティ更新は対象外 |
| Renovate | `minimumReleaseAge` | Mend の事前設定は npm で3日 |

```yaml
# .github/dependabot.yml
# なぜ: 既定の3日は最低ライン。重要なプロジェクトでは7日以上に延ばす。
#       公開直後の版でPRが作られないようにして、検知・削除の時間を確保する。
version: 2
updates:
  - package-ecosystem: "npm"
    directory: "/"
    schedule:
      interval: "weekly"
    cooldown:
      default-days: 7          # 公開から7日未満の版は提案しない
      # セキュリティ修正のPRはクールダウンの対象外(GitHubの仕様)
```

```toml
# pyproject.toml (uv を使う場合)
# なぜ: 7日より新しいアップロードを解決の対象から外し、公開直後の悪意ある版を避ける。
# 注意: 同じディレクトリに隣接する uv.toml がある場合、uv は pyproject.toml の [tool.uv] を無視するため、
#       uv.toml 側（[tool.uv] 見出しなしのトップレベル）に `exclude-newer = "7 days"` を設定すること。
[tool.uv]
exclude-newer = "7 days"
```

### 3-4. 推奨する期間（本ガイドの判断）

| 状況 | 期間の目安 | 理由 |
|---|---|---|
| 最低ライン | 3日 | Dependabot の既定。短期の検知を待てる |
| 一般的なプロジェクト | **7日** | Woodruff の分析で多くの攻撃窓をカバー |
| 重要・規制対象のシステム | 14〜30日 | Snyk の自動アップグレード PR は公開後21日未満を提案しない（🏢 Snyk 公式ドキュメント）。GitHub Dependabot 公式リファレンスでもメジャー更新に30日（`semver-major-days: 30`）の設定例を示している（🏗 GitHub Docs） |
| **セキュリティ修正** | **待たずに早く検討** | 既知の脆弱性修正は遅らせない。NCSC も「パッチを速く入れる」ことと「更新を遅らせる」ことのバランスを求めている（🏛） |

### 3-5. 限界を知っておく

1. **万能ではない**：Aikido の調査では、CanisterWorm の再公開のうち少なくとも1件は約53時間検知されなかったとされます（🏢）。LWN も、検知を逃れる攻撃者はいるうえ、供給網セキュリティは本質的に社会的な信頼の問題だと述べています（📰 LWN）。
2. **ただ乗り（free-rider）の問題**：全員が待つと、誰も最初の被験者にならなくなるという指摘があります（📰 GIGAZINE が紹介）。
3. **設定が効いていない危険**：「設定したつもりで、パッケージマネージャが無視している」状態が最も危険だという指摘があります（📰 解析記事）。`zizmor` の `dependabot-cooldown` 監査や StepSecurity の PR チェックで、設定を検証できます（👤 Nesbitt が紹介）。
4. **GitHub Actions の注意**：Dependabot の Actions 向けクールダウンは、タグのコミット日時を基準にする場合があり、数か月前に切ったタグを昨日リリースした場合は通過してしまいます（👤 Nesbitt が紹介）。

> 📖 **このセクションで登場した用語**
>
> - **クールダウン（cooldown）**：公開から一定期間が経つまで新しい版を取り込まない仕組み。`minimumReleaseAge` など、ツールごとに呼び名が異なる
> - **free-rider**：他人の負担にただ乗りすること。ここでは「誰かが先に被害を受けて検知してくれる」ことに頼る状態
> - **Dependabot / Renovate**：依存の更新PRを自動で作るボット

---

## Step 4：インストール時のコード実行を止める

**なぜ止めるのか**：多くのパッケージマネージャは、インストールの瞬間に、パッケージ作者が書いたスクリプト（`postinstall` など）を、あなたの権限でそのまま実行します。使うつもりがなくても、**インストールしただけで**コードが動きます（🏢 Aikido）。

**例え話**：届いた荷物を受け取った瞬間に、勝手に開封されて中身が動き出す状態です。「開封は自分で確認してから」にします。

### 4-1. 2026年に進んだ既定値の変更

| 時期 | 内容 | 出典 |
|---|---|---|
| 2025年1月 | pnpm v10 が依存のインストールスクリプトを既定で無効化 | 🏢 Aikido |
| 2026年4月 | pnpm v11 が24時間のクールダウンを既定で有効化 | 🏢 Aikido |
| **2026年7月8日** | **npm 12 が `allowScripts` を既定でオフ**。依存の `preinstall` / `install` / `postinstall` と、`binding.gyp` による暗黙の `node-gyp` ビルドを、明示許可がない限り実行しない。`--allow-git` と `--allow-remote` も既定で `none` | 🏗 Socket、📰 The Hacker News、📰 InfoQ |
| 2026年7月 | npm 12 は 2FA バイパス型の細粒度トークン（GAT）の廃止も開始（Step 5） | 📰 The Hacker News |

npm 12 の既定動作は「**警告を出してスキップ**」で、インストール自体は成功します。CI で厳格にしたい場合は、別設定 `strict-allow-scripts` でスキップをエラーに変えられます（🏗 Socket）。

### 4-2. 手順

1. **パッケージマネージャを更新する**（npm 12 以降、pnpm 10 以降）。既定値の変更だけで、守りの一部が手に入ります。
2. **古い環境には明示設定を入れる**（下記）。
3. **開発機と CI で同じ設定にする**。Aikido は、端末上の認証情報を守るため両方に適用するよう勧めています（🏢）。
4. **（workspace を使うプロジェクトでは、先に下記「`workspaces` 設定の事前確認」を行う）初回は厳格モードを無効（既定）のまま `npm install --ignore-scripts --dry-run=false --package-lock-only=false --package-lock=true --save=true`（`dry-run=true` や `package-lock-only=true` が設定に残っていると、何も展開しないまま終了コード 0 で終わり、`package-lock=false` や `save=false` が残っていると、lockfile が保存されないまま終了コード 0 で終わるため、必ず上書きする）でスクリプト実行を抑止して展開し、いずれのスクリプトも実行する前に保留中の依存スクリプトに加えてルートプロジェクトと全 workspace の `scripts`、既存の `allowScripts` 承認をレビューして承認または明示拒否を行う**。Git 依存やレジストリ外の HTTPS tarball 依存があると、npm 12 の既定（`--allow-git`・`--allow-remote` とも `none`）では、この展開がエラーで止まる。先に `package.json` と lockfile で取得元をレビューし、レビュー済みの Git 依存には `--allow-git=<root|all>`、HTTPS tarball 依存には `--allow-remote=<root|all>` を、必要最小限の範囲で付ける（直接依存のみなら `root`、推移的依存にも必要な場合に限り `all`）。不要なら付けず、`none` のままにする。取得を許可する場合も、`--ignore-scripts` は外さない。本当に必要なパッケージ（`esbuild`、`sharp`、`bcrypt` などネイティブビルドが必要なもの）は、パッケージ名単独ではなく `npm approve-scripts <package>@<version>` でレビュー済みのバージョンを明示して承認する（パッケージ名単独だとツリー内のインストール済み全バージョンが承認される）。同一パッケージの複数バージョンを承認する場合は、同じコマンド内でバージョンごとに個別の `<package>@<version>` 引数を並べて指定する（例：`npm approve-scripts <package>@<version1> <package>@<version2>`）。承認後は必ず `package.json` の `allowScripts` エントリを確認し、バージョンで記録される依存については `true` ではなくバージョンが固定されていることを確かめる。なお、`file:` 依存はパッケージ名とバージョンではなくファイルパスで `allowScripts` に記録される場合があり、たとえば `npm approve-scripts foo@1.0.0` を実行すると `package.json` に絶対パスのキーが生成されることがあるため、異なるチェックアウト先でも動作する移植可能な承認にするには、`package.json` の `allowScripts` に生成された絶対パスのキーを `file:vendored/foo.tgz` のような相対パスキーに置き換え（Windows で相対 `file:` パスの承認を使うには npm 12.1.0 以降が必要であり、npm 12.0.x では動作しない）、承認を確認・維持する際はパスの一致に加えてローカル依存の中身（`package.json` のスクリプト・実装ファイル・ローカルアーカイブの差分やハッシュ等）に変更がないかレビューする（レジストリ由来の `resolved` URL が期待される依存の lockfile エントリに `resolved` URL が無い場合に限り適用し、`resolved` を省略し得る正当な workspace ソースエントリは対象外として依存グラフを再生成しない。該当する場合は、ユーザーおよびプロジェクトの `.npmrc` で `omit-lockfile-registry-resolved` を確認して `false` に設定するか削除し、環境変数 `npm_config_omit_lockfile_registry_resolved` が設定されているか確認して再生成前に解除（`unset npm_config_omit_lockfile_registry_resolved`）し、さらに `node_modules` を削除する前に、有効な `workspaces` 設定（下記「`workspaces` 設定の事前確認」）と、再生成で Git アクセスやリモート HTTPS tarball の取得が必要か（`package.json` と lockfile に Git 依存やレジストリ外の直接 HTTPS tarball 依存があるか）を確認して、レビュー済み依存が Git を必要とする場合は npm 12 の既定 `none` のままにせず必要最小限の範囲の `--allow-git` 値（直接依存のみなら `root`、推移的依存にも必要な場合に限り `all`）を、レビュー済みの HTTPS tarball 依存がある場合は同様に npm 12 の既定 `none` のままにせず必要最小限の範囲の `--allow-remote` 値（直接依存のみなら `root`、推移的依存にも必要な場合に限り `all`）をそれぞれ決めたうえで、削除前に退避先 `package.json.bak` と `package-lock.json.bak` のいずれも存在しないことを確認し（いずれかが存在する場合は上書きせずに中止し、前回の退避ファイルを確認・処理する）、`test ! -e package.json.bak && test ! -e package-lock.json.bak && cp package.json package.json.bak && cp package-lock.json package-lock.json.bak` で元の `package.json`（既存の `allowScripts` 承認状態を含む）と `package-lock.json` のコピーを一緒に退避してから、グローバル npmrc など他の設定に `omit-lockfile-registry-resolved` が残っていても上書きされ、さらに `package-lock=false`、`save=false`、`package-lock-only=true`、または `dry-run=true` が有効な環境でも新しい `package-lock.json` と削除した `node_modules` が確実に再作成されるよう `--omit-lockfile-registry-resolved=false --package-lock=true --save=true --package-lock-only=false --dry-run=false` を明示した `rm -rf node_modules package-lock.json && npm install --ignore-scripts --omit-lockfile-registry-resolved=false --package-lock=true --save=true --package-lock-only=false --dry-run=false`（Git アクセスが必要な場合は前述の `--allow-git=<root|all>`、レビュー済みの HTTPS tarball 依存がある場合は前述の `--allow-remote=<root|all>` をそれぞれ付与）により既存の `node_modules`（隠し lockfile を含む）と `package-lock.json` を削除してスクリプト無効のまま lockfile と `node_modules` を再生成し、欠落した `resolved` URL を復元する。再生成や後続の復元手順に失敗した場合は `cp package.json.bak package.json && cp package-lock.json.bak package-lock.json` で元の `package.json`（旧バージョン向けの `allowScripts` 承認状態を含む）と元の lockfile（既存の未コミット変更を含む）を一緒に復元し、元の `package.json`・lockfile とツリーの復旧が検証完了するまで両退避ファイル（`package.json.bak` と `package-lock.json.bak`）を削除せず保持する（検証完了後に削除する）。なお、これにより戻るのは `package.json` と lockfile のみであり、`rm -rf node_modules` で削除した元のインストール済みツリー（`node_modules`）自体は復元されない（元のツリーに戻すには、復元した `package.json`・lockfile と元の設定から別途再構築するか、削除前に退避したツリーから復元する必要がある）。再生成によって依存関係が変化し得るため、`diff -u package-lock.json.bak package-lock.json` 等で退避したコピーと比較して生じた依存関係の変更点とインストールスクリプト（Git 依存の `prepare` を含む）をすべてレビューし、バージョン固定で再承認および必要な拒否を行う。両退避ファイル（`package.json.bak` と `package-lock.json.bak`）は、後続の必要な復元手順（該当する場合の Git 依存の `prepare` 復元、`npm rebuild --ignore-scripts=false`、およびルートスクリプト復元）がすべて成功し検証が完了してから削除する）。ブロックしたままにするレビュー済みパッケージは `npm deny-scripts <package>` で明示的に拒否する。なお、`npm deny-scripts <package>` による拒否はパッケージの**全バージョン**に適用され、たとえば `npm deny-scripts foo` を実行すると `foo` の既存承認（バージョン固定承認を含む）が削除され、`foo@1` と `foo@2` の両方のスクリプトがブロックされる。特定バージョンを承認しつつ別バージョンを拒否するといったバージョン別の承認と拒否の競合がある場合は、パッケージ全体の拒否を適用する前に競合を解消する。なお、lockfile 再生成の有無にかかわらず、初回の `npm install --ignore-scripts`（および再生成時の `--ignore-scripts` 付き再インストール）は展開された Git 依存の取得・パック時 `prepare` も抑止するため、必要な `prepare` 生成ファイルが欠けたままになり、`npm rebuild --ignore-scripts=false` では復元されない。他の利用側パッケージがその生成ファイルに依存している場合に先に `npm rebuild --ignore-scripts=false` を実行すると不完全なツリーに対して失敗し得るうえ、ルート側ライフサイクルスクリプトを持たないプロジェクトでは後述のルート向けクリーンインストールを行わないため不完全なツリーのまま残ってしまう。また、Git 依存の `prepare` は取得・パック時に実行されるため `allowScripts` や `npm deny-scripts` では拒否した Git 依存を止められず、さらに保持する Git 依存の内部で実行されるネストした準備処理（ビルド・インストール）ではスクリプト承認の判定がルートプロジェクトではなくその Git 依存自身に委ねられるため、ルート側の `allowScripts`（`npm deny-scripts` による拒否や厳格モードを含む）だけでは Git 依存内部で拒否対象パッケージのスクリプトが実行されるのを止められない。そのため、lockfile が健全で再生成を行わない場合やルート側ライフサイクルスクリプトが無い場合も含め、レビュー済み Git 依存の必要な `prepare` 生成ファイルが欠けているときは、**利用側パッケージの `npm rebuild --ignore-scripts=false` を実行する前に**（lockfile 再生成を行った場合は両退避ファイル `package.json.bak` と `package-lock.json.bak` をまだ削除せず保持したまま）、すべての承認・拒否の決定とルート・全 workspace のスクリプト（`preinstall`／`install`／`postinstall`／`prepare`）・既存 `allowScripts` のレビューを完了し、まず拒否した Git 依存を `package.json` と lockfile から削除するか別のプロジェクトや隔離環境へ分離したうえで、保持する Git 依存自身の承認ポリシー（`allowScripts` や `.npmrc` 等）とビルド入力（依存関係・lockfile・ビルドスクリプト等）をレビューし `package.json` と `package-lock.json` が整合した状態で `--ignore-scripts=false --dry-run=false --package-lock-only=false` を明示した `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false`（`dry-run=true` や `package-lock-only=true` が設定に残っていると、`npm ci` は依存を展開せず Git 依存の `prepare` と依存スクリプトも実行しないまま終了コード 0 で終わり、成功と誤認し得るため必ず上書きする。必要最小限の `--allow-git=<root|all>`、レビュー済み HTTPS tarball 依存もある場合は `--allow-remote=<root|all>` を付与）を実行して Git 依存の展開時 `prepare` と生成ファイルを先に復元するか、あるいはその準備処理自体を隔離環境へ移してビルド済み出力を先に復元する。`npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` が成功した場合は承認済み依存パッケージとレビュー済みルートスクリプトもこの段階で既に実行されているため、依存スクリプトの重複実行を避けて後続の `npm rebuild --ignore-scripts=false` とルートスクリプト復元手順は省略する。一方、上記の `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行しない経路（Git 依存の `prepare` 復元が不要な場合、または Git 依存の準備処理を隔離環境へ移してビルド済み出力を先に復元した場合）では、すべての承認・拒否の決定とルート・全 workspace のスクリプト・既存 `allowScripts` のレビュー完了後（および隔離環境からのビルド済み出力復元後）に、`.npmrc` や環境変数（`npm_config_ignore_scripts`）で `ignore-scripts=true` が設定されていても承認済みスクリプトがスキップされないよう設定を確認しつつ **`npm rebuild --ignore-scripts=false`** で明示的に上書きして承認済み**依存パッケージ**のスクリプトを実行して反映する（全 workspace のスクリプトも、承認の有無にかかわらず同時に実行される）。ただし、初回の `npm install --ignore-scripts` はルートプロジェクトの `preinstall`・`install`・`postinstall`・`prepare` もすべて抑止する一方、通常のプロジェクトディレクトリでは `npm rebuild` はこれらルート側のライフサイクルスクリプトを実行しない（また `npm run prepare` は `prepare` のみを実行し、ルートの `preinstall`・`install`・`postinstall` は復元しない）。ルートに `binding.gyp` があり、`preinstall` と `install` がどちらも未定義または空文字の場合は、`npm ci` が `node-gyp rebuild` を暗黙に実行する（npm 12.2.3 で確認）。ただし、ルートの `package.json` に `"gypfile": false` があると、`npm ci` でも実行されないため、ビルド出力が必要なら、プロジェクト自身のビルドコマンドを実行する。`npm rebuild` はルートの暗黙ビルドを実行せず、`npm run install` も、`install` が未定義なら「Missing script」で失敗する（空文字で定義されている場合に限り、`npm run install` はこの暗黙ビルドを実行する）。そのため、ルートの `binding.gyp` の有無と内容もレビューし、このビルドが必要なら `npm rebuild` の経路ではなくクリーンインストールを選ぶ。この場合に Git 依存の `prepare` をホストで実行したくないときは、ホストでは復元コマンドを実行せず、下記の「経路 C」を使う。必要なルート側ライフサイクルスクリプトまたはルートの `binding.gyp` の暗黙ビルドがあり、かつ上記で `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` も経路 C での復元も行っていない場合は、`npm rebuild --ignore-scripts=false` の代わりにクリーンインストール（`npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false`。すべての承認・拒否の反映とルート・全 workspace のスクリプトのレビュー、および Git 依存がある場合は前述の拒否済み Git 依存の削除・隔離と保持する Git 依存自身の承認ポリシー・ビルド入力のレビューを完了し、`package.json` と `package-lock.json` が整合した状態で、必要最小限の `--allow-git=<root|all>` や `--allow-remote=<root|all>` を付与）を実行して承認済み依存スクリプトとレビュー済みルートスクリプトをまとめて反映するか、`npm rebuild --ignore-scripts=false` の後に必要なレビュー済みルートスクリプトを `npm run <script>` で明示実行する（ルートに `prepare` のみある場合に限り `npm run prepare` で足りる。ルートの `binding.gyp` の暗黙ビルドが必要な場合は、`install` が空文字で定義されている場合の `npm run install` を除き、この方法では復元できない）。
   - **workspace のスクリプトは承認ゲートを通らないため、実行前に別途レビューする**（npm 12.2.2 / 12.2.3 で確認）：npm は workspace を所有者が管理するコードとして扱う。そのため `npm approve-scripts --allow-scripts-pending` に表示されず、`npm deny-scripts`・`allowScripts` の `false`・厳格モードのいずれでも止まらない。一方、この手順の `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` と `npm rebuild --ignore-scripts=false` は、`ignore-scripts=true` で抑止していた環境でも、全 workspace の `preinstall`・`install`・`postinstall`・`prepare` を実行者（開発機や CI ジョブ）の権限で実行する。
   - **`workspaces` 設定の事前確認**（npm 12.2.2 / 12.2.3 で確認）：最初の展開、`node_modules` の削除、復元（`npm ci`／`npm rebuild`）の前に、`npm config get workspaces` で有効な値を確認する。
     - `null`（既定）：そのまま進む。
     - `false`：`npm install` と `npm ci` は workspace とその専用依存を展開しない場合があり、`npm rebuild` はそれらのスクリプトを実行しない。どれも終了コード 0 で終わり、lockfile には workspace の項目が残るため、lockfile の差分では気付けない。この設定で展開したツリーでは `npm query .workspace` にも workspace が表示されない場合があり、レビュー漏れになる。workspace のスクリプトや依存の復元が必要なら、`export npm_config_workspaces=null` で既定に戻してから、展開・レビュー・復元のすべてを同じシェルで行う（`.npmrc` より優先される。作業後に `unset npm_config_workspaces` で解除する）。復元が不要なら、設定を変えずに進む。
     - `ENOWORKSPACES` エラー：対象が workspace だけに絞られており、そのまま展開するとルートだけが使う依存が抜ける。workspace の中ではなくプロジェクトルートで実行し、`workspaces=true` が原因なら同じく `null` に戻す。`workspace=<name>` の絞り込みは `npm_config_workspaces=null` では解除されないため、設定から外す。
     - `--workspaces` の付与では代用しない。ルートだけが使う依存が抜け、`--include-workspace-root` を併用しても、`npm install <package>` が全 workspace の `package.json` に依存を追加する。
   - **workspace のレビュー方法**：`npm query .workspace` で全 workspace の場所（`location`）と `scripts` を一覧し、上記 4 つのフックと、その呼び出し先のコードを確認する。`binding.gyp` がある workspace では、`preinstall` と `install` が未定義または空文字でも、`npm ci` と `npm rebuild` が `node-gyp rebuild` を暗黙に実行する場合がある（`package.json` の `scripts` キーの有無や `node_modules/.package-lock.json` の状態で変わる）。この一覧には出ないため、`binding.gyp` の有無も各 workspace で確認する。
   - **実行させたくない workspace のフックがある場合**：復元コマンドの前に、その workspace の `package.json` から該当フックを外すか、復元処理全体を秘密情報のない隔離環境で行う。`binding.gyp` の暗黙ビルドは、復元が終わるまで `binding.gyp` 自体を別名に変えて止める（`install-strategy=linked` では、別名に変えた後に `npm install --ignore-scripts --dry-run=false --package-lock-only=false --package-lock=true --save=true` を再実行する。省くと復元コマンドが厳格モードのエラーで止まる場合がある）。`"gypfile": false` だけには頼らない。`install-strategy=linked` で、ルートの依存に宣言していない workspace を `npm rebuild ./packages/foo` のように直接指定すると、この設定が無視されてビルドが実行される（npm 12.2.2 / 12.2.3 で確認）。`--workspaces=false` は代わりにならない（`npm ci` では workspace とその専用依存が展開されない場合があり、`npm rebuild` では workspace だけが使う承認済み依存のビルドまで省かれる）。
   - **経路 C：Git 依存の `prepare` をホストで実行せずに、クリーンインストールが必要な場合**（ルートの `binding.gyp` の暗黙ビルドが必要な場合など）：Git 依存の準備処理だけを隔離環境で済ませても、その後ホストで `npm ci` を実行すると、Git 依存の `prepare` がホストで再び実行される（npm 12.2.3 で確認）。代わりに、クリーンインストール全体を隔離環境で行い、生成物だけをホストへ戻す。
     1. **秘密情報のない隔離環境を用意する**：使い捨てのコンテナや VM を使い、npm トークン・SSH 鍵・クラウドの認証情報・ホームディレクトリを渡さない。そのため、取得に認証が必要な依存がある場合は、この経路をそのままでは使えない。OS・CPU・libc・Node.js の版はホストとそろえる（たとえば Linux コンテナで作ったネイティブモジュールは、macOS や Windows では動かない）。
     2. **プロジェクトをコピーする**：ホストで `npm ci` を実行する場合と同じレビューと、拒否した Git 依存の削除・分離を終えてから、`node_modules`、`.env` などの秘密情報、`.npmrc` の認証情報を除いてコピーする（`.npmrc` の他の設定は残す）。ホストのフォルダを書き込み可能な状態でマウントしない（スクリプトがホストのファイルを書き換えられるため）。
     3. **隔離環境で `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を最後まで実行する**：必要最小限の `--allow-git=<root|all>`・`--allow-remote=<root|all>` を付ける。ルートの `binding.gyp` がビルドされる条件と `"gypfile": false` の例外は、ホストで実行する場合と同じ。
     4. **生成物だけをホストへ戻す**：ホストに残っている古い `node_modules`（ルートと各 workspace）と生成物を削除してから、隔離環境の `node_modules`（同）、ルートの `build/`、ルートと workspace のスクリプトが作ったファイルを、シンボリックリンクと実行権限を保ってコピーする。プロジェクトの外を指すシンボリックリンクがないことも確認する。`package.json`・lockfile・ソースコード・`.git` は戻さない。
     5. **戻した後、ホストでは `npm ci`・`npm install`・`npm rebuild` を実行しない**：`npm ci` は戻した `node_modules` を削除して Git 依存の `prepare` を再実行し、`npm install` と `npm rebuild` も workspace のスクリプトを再実行する。依存関係を変更したら、最初からやり直す。

     この方法で守れるのは、インストール時のスクリプトからだけである。戻したコードは、アプリやテストを動かすとホストの権限で実行されるため、事前のレビューは省かない。
5. **すべての保留中パッケージの承認・拒否が完了してから、厳格モード（`strict-allow-scripts=true`）を有効にして未レビューの依存スクリプトを失敗させる**（ルートと workspace のスクリプトは対象外）。
6. **厳格モード有効化後に依存関係を追加・更新する手順**：`allowScripts` にパッケージ名単独の承認があると更新後の新版も自動的に承認扱いとなり、`npm install` 実行時に新版のスクリプトがレビュー前に実行されてしまう。バージョン変更ごとにスクリプトをレビューしたいパッケージは、必ず `pkg@version` 形式でバージョン固定したエントリにしておく。依存関係を追加・更新する際は、`--ignore-scripts` なしのインストール後に `npm approve-scripts --allow-scripts-pending` を実行するだけでは事前ゲートにならないため、まず手順 4 と同様に有効な `workspaces` 設定を確認し、スクリプト実行を抑止した状態で展開する（新規追加は `npm install <package>@<version> --strict-allow-scripts=false --ignore-scripts --dry-run=false --package-lock-only=false --package-lock=true --save=true`、既存依存の更新は先に `package.json` のバージョン指定を編集して `npm install --strict-allow-scripts=false --ignore-scripts --dry-run=false --package-lock-only=false --package-lock=true --save=true` を実行。`--dry-run=false --package-lock-only=false --package-lock=true --save=true` を付ける理由（`save=false` が残っていると、追加した依存が `package.json` にも記録されない）と、Git 依存や HTTPS tarball 依存が必要な場合の `--allow-git=<root|all>`・`--allow-remote=<root|all>` の付け方は、手順 4 と同じ）。続いて `npm approve-scripts --allow-scripts-pending` で保留中のスクリプトを一覧表示し、展開した更新版と**推移的依存を含むすべての保留中パッケージ**のインストールスクリプト、展開された Git 依存の `prepare`、および一覧に出ないルート・全 workspace のスクリプト（workspace の確認方法は手順 4 を参照）をレビューする。レビュー結果に基づき、必要なパッケージは `npm approve-scripts <package>@<version>` でパッケージ名とバージョンを指定して承認し（複数版がある場合は同一コマンドで各 `<package>@<version>` を並べて指定し、バージョンで記録される依存については `package.json` の `allowScripts` が `true` ではなくバージョン固定になっていることを確認する。`file:` 依存はファイルパスで記録される場合があり、`npm approve-scripts foo@1.0.0` で `package.json` に絶対パスのキーが生成されることがあるため、チェックアウト先をまたいで動作するよう `package.json` 内の絶対パスキーを `file:vendored/foo.tgz` のような相対パスキーに置き換える。なお、Windows で相対 `file:` パスの承認を使うには npm 12.1.0 以降が必要であり、npm 12.0.x では動作しない。承認確認時はローカル依存の中身の変更もレビューする）、不要なパッケージは `npm deny-scripts <package>` でパッケージ単位（全バージョン対象）で拒否する（たとえば `npm deny-scripts foo` は既存の承認を削除し `foo@1` と `foo@2` の両方をブロックするため、バージョン別の承認と拒否の競合がある場合はパッケージ全体の拒否を適用する前に解消する）。なお、追加・更新時の `npm install ... --ignore-scripts` は展開された Git 依存の取得・パック時 `prepare` も抑止するため、必要な `prepare` 生成ファイルが欠けたままになり、`npm rebuild --ignore-scripts=false` では復元されない。他の利用側パッケージがその生成ファイルに依存している場合に先に `npm rebuild --ignore-scripts=false` を実行すると失敗し得るうえ、ルート側ライフサイクルスクリプトを持たないプロジェクトでは後述のルート向けクリーンインストールを行わないため不完全なツリーのまま残ってしまう。また、Git 依存の取得・パック時 `prepare` はルート側の `strict-allow-scripts=true` や `allowScripts`／`npm deny-scripts` では止められず、保持する Git 依存内部のネストした準備処理ではルート側ではなくその Git 依存自身の承認ポリシーが適用される。そのため、レビュー済み Git 依存の `prepare` 生成ファイルが必要な場合は、**ルート側ライフサイクルスクリプトの有無にかかわらず、利用側パッケージの `npm rebuild --ignore-scripts=false` を実行する前に**、すべての承認・拒否の決定とルート・全 workspace のスクリプト（`preinstall`／`install`／`postinstall`／`prepare`）のレビューを完了し、手順 4 と同様に拒否した Git 依存を `package.json` と `package-lock.json` から削除または隔離したうえで、保持する Git 依存自身の承認ポリシー（`allowScripts`・`.npmrc` 等）とビルド入力（依存関係・lockfile・ビルドスクリプト等）をレビューし `package.json` と `package-lock.json` が整合し厳格モード（`strict-allow-scripts=true`）が有効な状態でクリーンインストール（`npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false`、`--strict-allow-scripts=false` や `--ignore-scripts` は付けず、手順 4 と同じ理由で `--dry-run=false --package-lock-only=false` を省略せず、必要な `--allow-git=<root|all>`、レビュー済み HTTPS tarball 依存もある場合は `--allow-remote=<root|all>` を付与）を実行するか、その準備処理を隔離環境へ移してビルド済み出力を復元し、Git 依存の `prepare` 出力を先に復元する。ここで `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` が成功した場合は承認済み依存・利用側パッケージとレビュー済みルートスクリプトもこの段階で既に反映されているため、依存スクリプトの重複実行を避けて後続の `npm rebuild --ignore-scripts=false` とルートスクリプト復元手順は省略する。一方、上記で `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行しない経路（Git 依存の `prepare` 復元が不要な場合、または Git 依存の準備処理を隔離環境へ移してビルド済み出力を先に復元した場合）では、**すべての承認・拒否の決定とルート・全 workspace のスクリプト（`preinstall`／`install`／`postinstall`／`prepare`）のレビューが完了してから**、`.npmrc` や環境変数（`npm_config_ignore_scripts`）に `ignore-scripts=true` が設定されていても承認済みスクリプトがスキップされないよう設定を確認しつつ **`npm rebuild --ignore-scripts=false`** で明示的に上書きして承認済み依存・利用側パッケージのスクリプトを反映する（全 workspace のスクリプトも、承認の有無にかかわらず同時に実行される）。なお、追加・更新時の `npm install ... --ignore-scripts` はルートプロジェクトの `preinstall`・`install`・`postinstall`・`prepare` もすべて抑止しており、`npm rebuild` ではこれらルート側スクリプトが実行されず、`npm run prepare` でもルートの `preinstall`・`install`・`postinstall` は復元されないため、生成ファイルの欠落やセットアップ漏れが起こり得る。上記で `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` も手順 4 の経路 C での復元も行っていない場合で必要なルート側ライフサイクルスクリプトまたはルートの `binding.gyp` の暗黙ビルドがあるときは（`binding.gyp` の確認方法は手順 4 と同じ）、`npm rebuild --ignore-scripts=false` の代わりにクリーンインストール（`npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false`、すべての承認・拒否とルート・全 workspace のスクリプトのレビューを完了し、`package.json` と `package-lock.json` が整合し厳格モード（`strict-allow-scripts=true`）が有効な状態で、`--strict-allow-scripts=false` や `--ignore-scripts` は付けず、Git 依存やレビュー済み HTTPS tarball 依存がある場合は必要最小限の `--allow-git=<root|all>`・`--allow-remote=<root|all>` を付与）を実行して承認済み依存とレビュー済みルートスクリプトをまとめて反映するか、`npm rebuild --ignore-scripts=false` の後に必要なレビュー済みルートスクリプトを個別に明示実行する（ルートに `prepare` のみある場合に限り `npm run prepare` で足りる。ルートの `binding.gyp` の暗黙ビルドが必要な場合は、`install` が空文字で定義されている場合の `npm run install` を除き、この方法では復元できない）。なお、プロジェクトが Git 依存の取得を許可している環境でルートスクリプト復元のため `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行する場合も、上記と同様に拒否した Git 依存を事前に削除または隔離し、保持する Git 依存自身の承認ポリシーとビルド入力をレビューしたうえで実行する（準備処理を隔離環境へ移す場合やクリーンインストールを避ける場合は、必要なレビュー済みルートスクリプトを `npm run <script>` で個別に明示実行する。Git 依存の `prepare` をホストで実行せずに、ルートの `binding.gyp` の暗黙ビルドも必要な場合は、手順 4 の「経路 C」を使う）。完了後、厳格モード（`strict-allow-scripts=true`）が有効な状態に戻っていることを確認する。

```bash
# 1) npm 12 以降: まずは厳格モード無効（既定）かつ --ignore-scripts 付きで展開し、
#    いずれのスクリプトも実行する前に保留中のスクリプト・ルートと全 workspace のスクリプト・既存の allowScripts 承認をレビューする
# なぜ: 先に strict-allow-scripts=true を入れると未判定スクリプトでインストールが失敗するため。
#       また、--ignore-scripts なしではルートのライフサイクルスクリプトや既存の allowScripts 承認済みパッケージがレビュー前に実行され得るため。
#       許可・拒否リストを PR に残すことで、誰が何を判断したかをレビューできる。
# 事前確認: `false` だと、workspace とその専用依存・スクリプトが、展開・レビュー・復元から終了コード 0 のまま漏れる場合がある。
npm config get workspaces   # プロジェクトルートで実行し、null（既定）ならそのまま進む。ENOWORKSPACES エラーの対処は、上の手順 4「`workspaces` 設定の事前確認」を参照
# workspace の復元が必要なのに `false` の場合だけ、次を実行する（以降の全コマンドに効く。作業後に `unset npm_config_workspaces`）:
#   export npm_config_workspaces=null
# `dry-run=true` や `package-lock-only=true` が設定に残っていると、何も展開しないまま終了コード 0 で終わり、`package-lock=false` や `save=false` が残っていると、lockfile が保存されないまま終了コード 0 で終わるため、必ず上書きする
# Git 依存や HTTPS tarball 依存がある場合は、取得元を package.json と lockfile でレビューしてから、必要最小限の `--allow-git=<root|all>`・`--allow-remote=<root|all>` を付ける
# （直接依存のみなら `root`、推移的依存にも必要な場合に限り `all`。不要なら付けず、既定の `none` のままにする。`--ignore-scripts` は、どの場合も外さない）
npm install --ignore-scripts --dry-run=false --package-lock-only=false --package-lock=true --save=true
npm approve-scripts --allow-scripts-pending   # 保留中の一覧を確認するのみ（package.json は更新されない）
# いずれのスクリプトも実行する前に、保留中の依存スクリプトに加えて
# ルートと全 workspace の package.json の scripts、既存の allowScripts 承認（バージョン未固定の許可など）もレビューする。
# workspace のスクリプトは上の一覧に出ず、allowScripts・npm deny-scripts・厳格モードでも止まらないため、ここで必ず確認する。
npm query .workspace   # 全 workspace の location と scripts を一覧する（暗黙の node-gyp ビルドは出ないため、ルートと各 workspace の binding.gyp の有無も別途確認する）
# レビュー済みの特定バージョンを明示して承認（名前単独だとインストール済み全版が承認される）。
# 同一パッケージに複数のレビュー済み版がある場合は、同じコマンド内でバージョンごとに <package>@<version> 引数を指定する。
npm approve-scripts <package>@<version1> <package>@<version2>
# 承認後は package.json の allowScripts エントリを確認し、バージョンで記録される依存については `true` ではなくバージョン固定になっていることを確かめる。
# なお、`file:` 依存はパッケージ名・バージョンではなくファイルパスで allowScripts に記録される場合があり、
# たとえば `npm approve-scripts foo@1.0.0` を実行すると `package.json` に絶対パスのキーが生成されることがある。
# 異なるチェックアウト先でも動作させるには、`package.json` の allowScripts に生成された絶対パスキーを `file:vendored/foo.tgz` のような相対パスキーに置き換え
# （Windows で相対 `file:` パスの承認を使うには npm 12.1.0 以降が必要。npm 12.0.x では動作しない）、
# 承認を確認する際はパスの一致に加えて、ローカル依存の中身（スクリプト・ソース・アーカイブの差分やハッシュ等）に変更がないかレビューする。
# レジストリ由来の resolved URL が期待される依存の lockfile エントリに resolved URL が無い場合に限り
# （resolved を省略し得る正当な workspace ソースエントリは除外し、これらに対して依存グラフを再生成しない）、
# ユーザーおよびプロジェクトの .npmrc で `omit-lockfile-registry-resolved` を確認して `false` に設定するか削除し、
# 環境変数 `npm_config_omit_lockfile_registry_resolved` が設定されているか確認して再生成前に解除したうえで、
# 再生成や後続の復元手順に失敗した際に元の未コミット lockfile と `package.json` の `allowScripts` 承認状態を一緒に復元できるよう、
# 退避先 `package.json.bak` と `package-lock.json.bak` のいずれも存在しないことを確認してから
# （いずれかが存在する場合は上書きせずに中止し、前回の退避ファイルを確認・処理する）事前に `package.json` と `package-lock.json` のコピーをセットで退避し、
# 既存の `node_modules` と `package-lock.json` を削除してから lockfile を再生成する（既存の lockfile や `node_modules/.package-lock.json` を残したまま `npm install --ignore-scripts` を再実行しても欠落した resolved URL は復元されない）。
# グローバル npmrc など他の設定に `omit-lockfile-registry-resolved` が残っていても上書きされ、
# さらに `package-lock=false`、`save=false`、`package-lock-only=true`、または `dry-run=true` が有効な環境でも新しい `package-lock.json` と削除した `node_modules` が確実に再作成されるよう、
# `npm install` には `--omit-lockfile-registry-resolved=false --package-lock=true --save=true --package-lock-only=false --dry-run=false` を明示する。
# `node_modules` を削除する前に、冒頭の事前確認どおり `npm config get workspaces` が意図した値であることを確かめ、再生成で Git アクセスやリモート HTTPS tarball の取得が必要か
# （package.json と lockfile に git+ / git: / github: 等の Git 依存や、レジストリ外の直接 https:// tarball 依存があるか）を確認する。
# npm 12 は `--allow-git` と `--allow-remote` がいずれも既定で `none` のため、
# 削除前にレビュー済み依存に応じてそれぞれ必要最小限の範囲を決めてから進む
# （Git 依存が必要な場合は `--allow-git`、レビュー済みの HTTPS tarball 依存がある場合は `--allow-remote` を、いずれも直接依存のみなら `root`、推移的依存にも必要な場合に限り `all`）:
#   unset npm_config_omit_lockfile_registry_resolved && test ! -e package.json.bak && test ! -e package-lock.json.bak && cp package.json package.json.bak && cp package-lock.json package-lock.json.bak && rm -rf node_modules package-lock.json && npm install --ignore-scripts --omit-lockfile-registry-resolved=false --package-lock=true --save=true --package-lock-only=false --dry-run=false [--allow-git=<root|all>] [--allow-remote=<root|all>]
# 再生成や後続の復元手順に失敗した場合は `cp package.json.bak package.json && cp package-lock.json.bak package-lock.json` で元の `package.json`（旧バージョン向けの承認状態を含む）と lockfile を一緒に復元し、
# 元の `package.json`・lockfile とツリーの復旧が検証完了するまで両退避ファイル（`package.json.bak` と `package-lock.json.bak`）を削除せず保持する（検証完了後に削除する）。
# なお、これにより戻るのは `package.json` と lockfile のみであり、削除済みの元のインストール済みツリー（`node_modules`）自体は復元されない（元のツリーに戻すには復元した `package.json`・lockfile と元の設定から別途再構築するか、削除前に退避したツリーから復元する必要がある）。
# 再生成によって依存関係が変化し得るため、`diff -u package-lock.json.bak package-lock.json` 等で退避したコピーと比較して生じた依存関係の変更とインストールスクリプト（Git 依存の `prepare` を含む）をすべてレビューし、
# バージョン固定で再承認および必要な拒否を行う。
# 両退避ファイル（`package.json.bak` と `package-lock.json.bak`）は、下流の必要な復元手順（該当する場合の Git 依存の `prepare` 復元、`npm rebuild --ignore-scripts=false`、およびルートスクリプト復元）がすべて成功し検証が完了してから削除する。
# 拒否はパッケージの全バージョンに適用される。たとえば `npm deny-scripts foo` は既存の承認を削除し、`foo@1` と `foo@2` の両方のスクリプトをブロックする。
# 特定バージョンの承認と別バージョンの拒否が競合する場合は、パッケージ全体の拒否を適用する前に競合を解消すること。
npm deny-scripts <package>                    # 全バージョンのスクリプトをブロックするレビュー済みパッケージを明示的に拒否する
# 注意（Git 依存の `prepare` 生成ファイルがある場合 — lockfile が健全で再生成しない場合やルートスクリプトが無い場合も含め、`npm rebuild` より先に実施）:
# 初回の `npm install --ignore-scripts`（および lockfile 再生成時の `--ignore-scripts` 付き再インストール）で展開された Git 依存に必要な `prepare` 生成ファイルは
# `npm rebuild --ignore-scripts=false` では復元されず、他の利用側パッケージがその生成ファイルに依存している状態で先に `npm rebuild --ignore-scripts=false` を実行すると失敗し得る
# （またルートスクリプトを持たないプロジェクトではルート向けクリーンインストールを行わないため不完全なツリーのまま残る）。
# Git 依存の `prepare` は取得・パック時に実行されるため、`allowScripts` や `npm deny-scripts` では拒否した Git 依存を止められず、
# 保持する Git 依存内部のネストした準備処理（ビルド・インストール）ではスクリプト承認の判定がルートプロジェクトではなくその Git 依存自身に委ねられるため、
# ルート側の `allowScripts`（`npm deny-scripts` による拒否や厳格モードを含む）だけでは Git 依存内部で拒否対象パッケージのスクリプトが実行されるのを止められない。
# レビュー済み Git 依存の `prepare` 出力が必要な場合は、利用側パッケージの `npm rebuild --ignore-scripts=false` を実行する**前**に
# （lockfile 再生成を行った場合は `package.json.bak` と `package-lock.json.bak` をまだ削除せず保持したまま）、
# まず拒否した Git 依存を `package.json` と `package-lock.json` から削除または別のプロジェクト・隔離環境へ分離し、
# すべての承認・拒否とルート・全 workspace のスクリプト（`preinstall`・`install`・`postinstall`・`prepare`）・既存 `allowScripts` のレビューを完了したうえで、
# 経路 A（保持する Git 依存自身の承認ポリシーとビルド入力をレビューして `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行）、
# 経路 B（準備処理を隔離環境へ移してビルド済み出力を先に復元してから `npm rebuild --ignore-scripts=false` を実行）、または
# 経路 C（秘密情報のない隔離環境でクリーンインストール全体を実行し、生成物をホストへ戻す）のいずれかを選ぶ。
# 復元経路の分岐（`npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` 成功時は承認済み依存パッケージとレビュー済みルートスクリプトも既に実行済みのため、重複実行を避けて `npm rebuild --ignore-scripts=false` を省く）:
# - 経路 A（`RUN_CLEAN_INSTALL=1`）: レビュー済み Git 依存の `prepare` 出力、ルートライフサイクルスクリプト、またはルートの `binding.gyp` の暗黙ビルドを `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` で復元する場合
#   （ルートに `binding.gyp` があり `preinstall` と `install` がどちらも未定義または空文字で、このビルドが必要なら、内容をレビューしたうえで必ずこちら（Git 依存の `prepare` をホストで実行したくない場合は経路 C）を選ぶ。`npm rebuild` も `npm run <script>` もこのビルドを実行しない。例外は、`install` が空文字で定義されている場合の `npm run install` だけ）
#   （例外：ルートの package.json に `"gypfile": false` があると、`npm ci` でもこのビルドは実行されない。ビルド出力が必要なら、プロジェクト自身のビルドコマンドを実行する）
#   （上記レビューと拒否済み Git 依存の削除・隔離を終え、`package.json` と `package-lock.json` が整合した状態で実行する）
#   （`dry-run=true` や `package-lock-only=true` が設定に残っていると、`npm ci` は依存を展開せず Git 依存の `prepare` と依存スクリプトも実行しないまま
#    終了コード 0 で終わるため、`--dry-run=false --package-lock-only=false` を必ず明示する）
# - 経路 B（既定 `RUN_CLEAN_INSTALL=0`）: `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行しない場合
#   （Git 依存の `prepare` 復元が不要な場合、または Git 依存の準備処理を隔離環境へ移してビルド済み出力を `npm rebuild` より先に復元した場合）
#   ※ .npmrc や環境変数（`npm_config_ignore_scripts`）に `ignore-scripts=true` が設定されていてもスキップされないよう設定を確認し `--ignore-scripts=false` を明示する
# - 経路 C（`ISOLATED_RESTORED=1`）: Git 依存の `prepare` をホストで実行したくないが、ルートの `binding.gyp` の暗黙ビルドなどのためにクリーンインストールが必要な場合
#   （先に、秘密情報のない隔離環境で `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行し、生成物をホストへ戻しておく。手順は本文の手順 4「経路 C」を参照。
#    経路 A の条件・例外・事前レビューは、隔離環境での実行にもそのまま当てはまる。戻した後、ホストでは `npm ci`・`npm install`・`npm rebuild` を実行しない）
# 実行前の最終確認: 経路 A・B とも（経路 C では隔離環境の中で）、全 workspace の `preinstall`・`install`・`postinstall`・`prepare` を承認なしで実行する（`binding.gyp` の暗黙ビルドが加わる場合もある）。
# 未レビューの workspace や、実行させたくないフックが残っている場合は、ここで中止する。
# workspace の復元が必要な場合は、`npm config get workspaces` が `null` であることも確かめる（`false` では復元されないまま成功扱いになる）。
if [ "${ISOLATED_RESTORED:-0}" = "1" ]; then
  echo "経路 C で復元済みのため、npm ci と npm rebuild は実行しません"
elif [ "${RUN_CLEAN_INSTALL:-0}" = "1" ]; then
  npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false   # Git 依存やレビュー済み HTTPS tarball 依存がある場合は必要最小限の `--allow-git=<root|all>`・`--allow-remote=<root|all>` を付与
else
  # 隔離環境で Git 依存の `prepare` を実行した場合は、ここでビルド済み出力を先に復元してから `npm rebuild` を実行する
  npm rebuild --ignore-scripts=false
  # 注意: 初回の `npm install --ignore-scripts` はルートプロジェクトの `preinstall`・`install`・`postinstall`・`prepare` もすべて抑止する。
  # 通常のプロジェクトディレクトリでは `npm rebuild` はこれらルート側ライフサイクルスクリプトを実行せず、
  # `npm run prepare` でもルートの `preinstall`・`install`・`postinstall` は復元されない。
  # 必要なレビュー済みルートスクリプトがある場合は個別に `npm run <script>` で明示実行する
  # （ルートに `prepare` のみある場合に限り `npm run prepare` で足りる。クリーンインストールでまとめて復元する場合は上の経路 A（`RUN_CLEAN_INSTALL=1`。Git 依存の `prepare` をホストで実行したくない場合は経路 C）を選ぶ）。
fi
```

```ini
# 2) .npmrc (承認完了後に有効化: 未承認の依存スクリプトをエラーにする厳格モード。ルートと workspace のスクリプトは対象外)
# なぜ: 依存については承認済みパッケージのスクリプトだけを許可し、未承認のスクリプト実行を失敗させるため。
#       npm 11 以前の環境でのみ、代替として `ignore-scripts=true` を使用する
#       （npm 12 で `ignore-scripts=true` を併用すると承認ポリシーが上書きされ、承認済みスクリプトも動かない）。
strict-allow-scripts=true
```

```bash
# 3) 後日、依存関係を追加・更新するとき（更新版のスクリプトが実行される前に必ずレビューする）
# 注意: allowScripts に名前単独の承認があると更新後の新版も承認扱いになり、インストール時にスクリプトが自動実行される。
#       バージョン変更ごとにスクリプトのレビューが必要なパッケージは、必ず pkg@version でバージョン固定しておくこと。
#       また、`--ignore-scripts` なしでインストールした後に `npm approve-scripts --allow-scripts-pending` を実行しても更新前のゲートにはならない。
# 事前確認: 手順 1) と同じく、有効な workspaces 設定を展開前に確かめる
npm config get workspaces   # workspace の復元が必要なのに `false` の場合だけ `export npm_config_workspaces=null` を実行する（作業後に unset）
# 追加する例: --ignore-scripts を併用し、スクリプト実行を抑止した状態で展開する
# 既存依存を更新する場合は、先に package.json のバージョン指定を編集してから `npm install --strict-allow-scripts=false --ignore-scripts --dry-run=false --package-lock-only=false --package-lock=true --save=true` を実行する
# （展開された Git 依存の取得・パック時 `prepare` や、ルートプロジェクトの `preinstall`・`install`・`postinstall`・`prepare` も `--ignore-scripts` で抑止され、
#  後続の `npm rebuild` では復元されず、`npm run prepare` でもルートの `preinstall`・`install`・`postinstall` は復元されない点に注意）
# Git 依存や HTTPS tarball 依存がある場合は、取得元を package.json と lockfile でレビューしてから、必要最小限の `--allow-git=<root|all>`・`--allow-remote=<root|all>` を付ける
# （直接依存のみなら `root`、推移的依存にも必要な場合に限り `all`。不要なら付けず、既定の `none` のままにする。`--ignore-scripts` は、どの場合も外さない）
npm install <package>@<version> --strict-allow-scripts=false --ignore-scripts --dry-run=false --package-lock-only=false --package-lock=true --save=true
npm approve-scripts --allow-scripts-pending   # --ignore-scripts 後の保留中スクリプトを一覧表示する
# 一覧に出たすべての保留中パッケージ（推移的依存を含む）、展開した更新版のインストールスクリプト、展開された Git 依存の `prepare`、およびルートと全 workspace の scripts を実行前にレビューする
npm query .workspace                          # 上の一覧に出ない workspace の scripts を確認する（ルートと各 workspace の binding.gyp の有無も別途確認。手順 1 と同様）
npm approve-scripts <package>@<version>       # レビュー済みの必要なパッケージのみパッケージ名@バージョンで承認（複数版は同一コマンドで並べて指定）
npm deny-scripts <unneeded-package>           # 全バージョンのスクリプトをブロックするレビュー済みパッケージを明示拒否（既存承認を削除し全版を拒否するため、バージョン別の承認/拒否の競合は事前に解消）
# 承認後、package.json の allowScripts エントリを確認し、バージョンで記録される依存が `true` ではなくバージョン固定（pkg@version）になっていることを確かめる
# （`file:` 依存はファイルパスで記録される場合があり、`npm approve-scripts foo@1.0.0` で `package.json` に絶対パスキーが生成されることがあるため、チェックアウト先をまたいで動作するよう `package.json` 内の絶対パスキーを `file:vendored/foo.tgz` のような相対パスキーに置き換えること。なお Windows で相対 `file:` パスの承認を使うには npm 12.1.0 以降が必要で、npm 12.0.x では動作しない。承認確認時はローカル依存の中身の変更もレビューする）
# 注意（Git 依存の `prepare` 生成ファイルがある場合 — ルートスクリプトの有無にかかわらず `npm rebuild` より先に実施）:
# `--ignore-scripts` で展開された Git 依存に必要な `prepare` 生成ファイルは `npm rebuild --ignore-scripts=false` では復元されず、
# 他の利用側パッケージがその生成ファイルに依存している状態で先に `npm rebuild --ignore-scripts=false` を実行すると失敗し得る
# （またルートスクリプトを持たないプロジェクトでは後述のルート向け手順を行わないため不完全なツリーのまま残る）。
# Git 依存の取得・パック時 `prepare` はルート側の `strict-allow-scripts=true`・`allowScripts`・`npm deny-scripts` では止められず、
# 保持する Git 依存内部のネストした準備処理も Git 依存自身の承認ポリシーで判定されるため、
# レビュー済み Git 依存の `prepare` 出力が必要な場合は、利用側パッケージの `npm rebuild --ignore-scripts=false` を実行する**前**に、
# 手順 1) と同様に拒否済み Git 依存を `package.json` と `package-lock.json` から削除・隔離し、すべての承認・拒否とルート・全 workspace のスクリプトのレビューを完了したうえで、
# 経路 A（保持する Git 依存自身の承認ポリシーとビルド入力をレビューし、`package.json` と `package-lock.json` が整合し `.npmrc` の `strict-allow-scripts=true` が有効な状態で `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行）、
# 経路 B（準備処理を隔離環境へ移してビルド済み出力を先に復元してから `npm rebuild --ignore-scripts=false` を実行）、または
# 経路 C（秘密情報のない隔離環境でクリーンインストール全体を実行し、生成物をホストへ戻す）のいずれかを選ぶ。
# 復元経路の分岐（`npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` 成功時は承認済み依存・利用側パッケージとレビュー済みルートスクリプトも既に反映されているため、重複実行を避けて `npm rebuild --ignore-scripts=false` を省く）:
# - 経路 A（`RUN_CLEAN_INSTALL=1`）: レビュー済み Git 依存の `prepare` 出力、ルートライフサイクルスクリプト、またはルートの `binding.gyp` の暗黙ビルドを `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` で復元する場合
#   （ルートに `binding.gyp` があり `preinstall` と `install` がどちらも未定義または空文字で、このビルドが必要なら、内容をレビューしたうえで必ずこちら（Git 依存の `prepare` をホストで実行したくない場合は経路 C）を選ぶ。`npm rebuild` も `npm run <script>` もこのビルドを実行しない。例外は、`install` が空文字で定義されている場合の `npm run install` だけ）
#   （例外：ルートの package.json に `"gypfile": false` があると、`npm ci` でもこのビルドは実行されない。ビルド出力が必要なら、プロジェクト自身のビルドコマンドを実行する）
#   （上記レビューと拒否済み Git 依存の削除・隔離を完了し、`package.json` と `package-lock.json` が整合し `.npmrc` の `strict-allow-scripts=true` が有効な状態で、`--strict-allow-scripts=false` や `--ignore-scripts` は付けずに実行する）
#   （`dry-run=true` や `package-lock-only=true` が設定に残っていると、`npm ci` は依存を展開せず Git 依存の `prepare` と依存スクリプトも実行しないまま
#    終了コード 0 で終わるため、`--dry-run=false --package-lock-only=false` を必ず明示する）
# - 経路 B（既定 `RUN_CLEAN_INSTALL=0`）: `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行しない場合
#   （Git 依存の `prepare` 復元が不要な場合、または Git 依存の準備処理を隔離環境へ移してビルド済み出力を `npm rebuild` より先に復元した場合）
#   ※ .npmrc や環境変数 `npm_config_ignore_scripts` に `ignore-scripts=true` が設定されていてもスキップされないよう設定を確認し `--ignore-scripts=false` を明示する
# - 経路 C（`ISOLATED_RESTORED=1`）: Git 依存の `prepare` をホストで実行したくないが、ルートの `binding.gyp` の暗黙ビルドなどのためにクリーンインストールが必要な場合
#   （先に、秘密情報のない隔離環境で `npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false` を実行し、生成物をホストへ戻しておく。手順は本文の手順 4「経路 C」を参照。
#    経路 A の条件・例外・事前レビューは、隔離環境での実行にもそのまま当てはまる。戻した後、ホストでは `npm ci`・`npm install`・`npm rebuild` を実行しない）
# 実行前の最終確認: 経路 A・B とも（経路 C では隔離環境の中で）、全 workspace の `preinstall`・`install`・`postinstall`・`prepare` を承認なしで実行する（`binding.gyp` の暗黙ビルドが加わる場合もある）。
# 未レビューの workspace や、実行させたくないフックが残っている場合は、ここで中止する。
# workspace の復元が必要な場合は、`npm config get workspaces` が `null` であることも確かめる（`false` では復元されないまま成功扱いになる）。
if [ "${ISOLATED_RESTORED:-0}" = "1" ]; then
  echo "経路 C で復元済みのため、npm ci と npm rebuild は実行しません"
elif [ "${RUN_CLEAN_INSTALL:-0}" = "1" ]; then
  npm ci --ignore-scripts=false --dry-run=false --package-lock-only=false   # Git 依存やレビュー済み HTTPS tarball 依存がある場合は必要最小限の `--allow-git=<root|all>`・`--allow-remote=<root|all>` を付与
else
  # 隔離環境で Git 依存の `prepare` を実行した場合は、ここでビルド済み出力を先に復元してから `npm rebuild` を実行する
  npm rebuild --ignore-scripts=false
  # 追加・更新時の `--ignore-scripts` で抑止されたルートプロジェクトの `preinstall`・`install`・`postinstall`・`prepare` が必要なときは、
  # `npm rebuild` や `npm run prepare` だけでは `preinstall`・`install`・`postinstall` が復元されず、生成ファイル欠落やセットアップ漏れが起こり得る。
  # 必要なレビュー済みルートスクリプトを個別に `npm run <script>` で明示実行する
  # （ルートに `prepare` のみある場合に限り `npm run prepare` で足りる。クリーンインストールでまとめて復元する場合は上の経路 A（`RUN_CLEAN_INSTALL=1`。Git 依存の `prepare` をホストで実行したくない場合は経路 C）を選ぶ。
  #  Git 依存の取得を許可しているプロジェクトで経路 A を使う場合も、事前に拒否済み Git 依存を削除・隔離し、保持する Git 依存自身の承認ポリシーとビルド入力をレビューしてから実行すること）。
fi
# 完了後、.npmrc の strict-allow-scripts=true が有効な状態に戻っていることを確認する
```

### 4-3. 注意点

- **承認疲れ**：`esbuild`、`sharp`、`core-js`、`puppeteer`、`bcrypt` などはスクリプトに依存しており、ビルド失敗が続くと、承認が単なるクリック作業になるという懸念が報じられています（📰 InfoQ）。許可リストは**1件ずつ理由を確認して**追加します。
- npm の元 CLI チームリードで vlt を率いる Darcy Clarke の会社は、作者側に「インストールスクリプトではなく、プラットフォーム別バイナリを optional dependencies で配る」方式（esbuild が広めた方式）を勧めています（🏗 Socket の記事内）。
- Python でも、インストール時（sdist のビルド時など）にコードが動く場合があります（🏛 NCSC は Node.js と Python の両方でインストール時スクリプトが動く点を指摘）。可能な範囲でビルド済みの配布物（wheel）だけを使うよう、`--only-binary :all:` の利用を検討してください（本ガイドの補足）。

> 📖 **このセクションで登場した用語**
>
> - **postinstall**：パッケージのインストール直後に自動実行されるスクリプト
> - **node-gyp**：Node.js のネイティブ拡張を、インストール時にビルドする仕組み
> - **optional dependencies**：OS ごとの追加部品を、必要なものだけ取得するための依存の書き方
> - **wheel**：Python のビルド済み配布形式（インストール時にビルド処理が不要）

---

## Step 5：アカウントと公開経路を守る

**なぜここが重要か**：axios の事件では、攻撃者は CI を経由せず、盗んだ長期トークンで手動公開しました。「CI を通っていない版」が突然現れたのが特徴です（🏢 Endor Labs、📰 axios のポストモーテム）。公開権限そのものを守ることが、ワームの連鎖を断つ最短ルートです。

**例え話**：倉庫の合鍵が1本盗まれれば、誰でも荷物を入れ替えられます。合鍵（長期トークン）を減らし、鍵ごとに入れる倉庫を限定し、開ける時は2人で確認します。

### 5-1. 手順

1. **メンテナ全員を FIDO2 / パスキーにする**
   - TOTP（ワンタイムコード）は、偽ログインページで入力させて中継される攻撃に弱いです。FIDO2 / パスキーはドメインに暗号的に結びつきます（🏢 Aikido）。
   - axios の件では、ハードウェアキーがあれば RAT でも奪えなかったという指摘が貢献者から出ています（📰 dev.to の解析記事）。
2. **長期トークンを廃止する**
   - リポジトリ・パッケージ単位に絞った細粒度トークンにし、パイプラインごとに別の認証情報を発行します。定期ローテーションと、疑いがあるときの即時失効、離職時の失効を決めます（🏢 Aikido）。
   - 離職した開発者の端末が侵害され、トークンで非公開リポジトリ170個が約9分でクローンされた事例が報告されています（🏢 Aikido）。
3. **CI からの公開は Trusted Publishing（OIDC）にする**
   - 長期トークンを CI に置かず、短寿命の OIDC トークンで公開します。
4. **公開前に人の承認を入れる（staged publishing）**
   - npm は2026年5月に、パッケージをいったん公開待ちにし、メンテナが2FAで承認してから公開する **staged publishing** を導入しました（📰 GIGAZINE）。ただし **staged publishing を利用するだけでは直接公開を防げません**。直接公開権限を持つ認証情報が残っていれば承認を迂回できるため、Trusted Publisher には **staging-only（stage-only）権限**のみを付与し、直接公開を許す他の認証情報（トークン等）は削除・無効化する必要があります。
5. **npm の 2FA バイパス型トークンの廃止予定に備える**
   - 2FA をバイパスする細粒度トークンは、アカウント・パッケージ管理などの重要操作を制限する変更が**2026年8月初旬に適用済み**（本ガイドの情報時点である2026年11月15日現在で既に発効）となっており、直接公開できなくなる変更が**2027年1月**を目標に予定されています。GitHub は、自動公開を Trusted Publishing か、人の承認付きの staged publishing へ移すよう案内しています（📰 The Hacker News）。
6. **登録メールを最新にして監視する**
   - npm は影響の大きいアカウントで、メール変更や2FA復旧の後に72時間凍結し、通知を**以前のメール宛**に送ります（🏢 Aikido）。

### 5-2. 重要な落とし穴：「Trusted Publishing」は安全の証明ではない

William Woodruff は2026年7月7日の投稿で、Trusted Publishing は CI などの機械の身元とプロジェクトの間の**信頼関係を設定する仕組み**であって、パッケージが安全・高品質であることの指標ではないと述べています。「アップロードが認証された」ことしか意味せず、PyPI は意図的に「緑のチェックマーク」のような表示をしていません（👤 blog.yossarian.net、📰 LWN の紹介）。

```mermaid
flowchart LR
    A["攻撃者の<br/>フォークからのPR"] --> B["pull_request_target<br/>などで実行される"]
    B --> C["キャッシュを汚染"]
    C --> D["リリースのワークフローが<br/>汚染キャッシュを復元"]
    D --> E["実行中のランナーのメモリから<br/>OIDCトークンを窃取"]
    E --> F["正規の公開経路で<br/>悪意ある版を公開<br/>(有効な来歴付き)"]:::bad

    X1["対策: 信頼できない<br/>コードを権限付きで実行しない"]:::good -.-> B
    X2["対策: 公開ジョブでは<br/>キャッシュを復元しない"]:::good -.-> D
    X3["対策: 公開前に<br/>人の承認(staged publishing)"]:::good -.-> F

    classDef bad fill:#fde2e2,stroke:#c0392b,color:#000;
    classDef good fill:#e3f6e8,stroke:#2e7d32,color:#000;
```

上の図は、2026年5月の TanStack 事件で報告された連鎖です。TanStack 自身のポストモーテムは、OIDC の信頼関係には公開ごとのレビューがなく、設定後はワークフロー内のどのコードでも公開用トークンを取得できてしまう点を挙げています（📰 appsecsanta による引用）。**だから Step 6（CI の堅牢化）が必要になります。**

> 📖 **このセクションで登場した用語**
>
> - **FIDO2 / パスキー**：公開鍵暗号でログインする仕組み。偽サイトにはコードを渡せない
> - **TOTP**：30秒ごとに変わるワンタイムコード
> - **Trusted Publishing**：CI の OIDC 身元でレジストリに公開する仕組み。長期トークン不要
> - **staged publishing**：公開前に一時保管し、人が承認してから公開する方式
> - **細粒度トークン（GAT）**：権限を絞ったアクセストークン

---

## Step 6：CI/CD パイプラインを堅牢化する

**なぜ CI/CD なのか**：CI は、秘密情報（トークン、クラウドの鍵）と、公開権限と、他人のコード（Action や依存）が同じ場所に集まる「最も価値の高い標的」です。tj-actions、Trivy、TanStack の3つの事件は、どれも CI から秘密情報や公開権限を奪う形でした。GitHub 自身も、2026年3月26日のロードマップで、信頼できないメンテナや依存に頼らない設計への移行を表明しています（🏗 GitHub Blog）。

**例え話**：CI は工場の中央制御室です。外部業者（Action）に鍵束（secrets）をそのまま渡さず、作業ごとに必要な鍵だけ貸し出し、業者の名札（タグ）ではなく指紋（SHA）で本人確認します。

### 6-1. 手順

1. **`uses:` を40桁のコミットSHAに固定する**
   - タグや `main` は動かせる札です。Trivy の事件では、76/77個のタグが付け替えられました（📰 解析記事）。SHA で固定していれば影響を受けませんでした。
   - 初期変換と更新は `pinact`、Renovate、Dependabot などで自動化します。Dependabot の Actions 対応は GitHub Actions 限定です（🏢 Aikido）。
   - **immutable releases（付け替えできないリリース）**は2025年10月28日に GA（一般提供）になりました。Astral の `setup-uv` は、さらに安全にするため `@v8` のようなマイナー・メジャータグの公開をやめ、パッチ版までの指定を求めています（📰 Classmethod）。ただし提供元に依存するため、まず SHA 固定から始める方針が紹介されています。
2. **`permissions: {}` を既定にして、ジョブごとに最小権限を与える**
3. **`pull_request_target` / `workflow_run` で信頼できないコードを実行しない**
   - GitHub は2026年6月18日に、`pull_request_target` 周辺のチェックアウトの既定値を安全寄りに変更したと Changelog で案内しています（🏗 GitHub Changelog。詳細は原文で確認）。
4. **公開（リリース）ジョブでは、信頼できないブランチが書き込んだキャッシュを復元しない**（TanStack の連鎖の一部）
5. **`actions/checkout` は `persist-credentials: false`**（トークンが `.git` に残るのを防ぐ）
6. **式インジェクションを避ける**：`${{ github.event.pull_request.title }}` を `run:` や `script:` に直接埋め込まず、環境変数経由で渡す（🏗 WordPress のコーディング標準が良い例と悪い例を掲載）
7. **シークレットは environment 単位に分け、承認を付ける。長期鍵より OIDC の短寿命トークンを使う**
8. **ワークフローを静的解析にかける**：`zizmor` は、危険なトリガ、過剰な権限、未固定の依存、認証情報の永続化、キャッシュ汚染などを検出します（👤 zizmor 公式ドキュメント）。
9. **AI エージェントを CI に組み込む場合は、Issue タイトルや PR 本文を直接プロンプトに渡さない**（Step 8）

```yaml
# .github/workflows/ci.yml
# なぜ各設定が必要かをコメントに残している。
name: ci
on:
  pull_request:            # pull_request_target は、信頼できないコードに権限を渡しやすいので避ける

permissions: {}            # 既定で全権限を落とす。必要なジョブにだけ個別に与える

jobs:
  build:
    runs-on: ubuntu-latest
    permissions:
      contents: read       # 読み取りのみ。書き込み権限は与えない
    steps:
      # 40桁のSHAで固定する(下はプレースホルダ)。タグは付け替えられるため。
      - uses: actions/checkout@<40桁のコミットSHA>   # v4.x.x と、人間向けにコメントを残す
        with:
          persist-credentials: false   # トークンが後続ステップに残るのを防ぐ

      # 互換性のある Node.js をセットアップし、レビュー済みの具体的な npm 12 バージョンへ固定する
      # 注意: 浮動レンジ（npm@12 など）は未レビューの新版が自動で入るため避け、通常のPRレビュー手順で更新する
      - uses: actions/setup-node@<40桁のコミットSHA>   # v4.x.x と、人間向けにコメントを残す
        with:
          node-version: '22'
      # dry-run の true が設定に残っていると、更新しないまま終了コード 0 で終わり、古い npm を使い続けるため、上書きしたうえで版を確かめる
      - run: npm install -g npm@12.2.3 --dry-run=false --package-lock-only=false && test "$(npm --version)" = "12.2.3"

      # 凍結モードで入れ、npm 12 の承認ポリシー（allowScripts）を厳格モードで適用する (Step 2, 4)
      # 承認済みの依存パッケージのインストールスクリプトのみ実行し、未承認があれば失敗させる
      # 注意: allowScripts のポリシーは依存パッケージにのみ適用され、ルートと workspace の package.json のスクリプトには適用されない。
      #       信頼できない内容を含むプロジェクトでは、npm ci 実行前にルートと全 workspace のスクリプトを別途レビューすること。
      # 設定に ignore-scripts・dry-run・package-lock-only の true が残っていると、スクリプトの実行や依存の展開を省いたまま
      #   終了コード 0 で終わるため、必ず上書きする
      # 警告: Git 依存は、allowScripts で拒否していても、取得を許可すると、取得用の一時コピーの中で `prepare` や `install` が実行される。そこにはルートの allowScripts が適用されない（npm 12.2.3 で確認）。
      #       `prepare` だけを持つ Git 依存は、未承認でも厳格モードで失敗しない。
      #       拒否した Git 依存は、先に package.json と package-lock.json の両方から削除するか、隔離した別のプロジェクトへ移す。
      #       Git 依存が不要なジョブでは --allow-git=none を保つ。Git 依存が残っていれば、取得せずに失敗する（.npmrc の allow-git=root も上書きする）。
      #       レビュー済みの Git 依存が必要なジョブだけ、拒否した Git 依存が残っていないことを確かめてから、直接依存だけなら root に変える。all は、レビュー済みの推移的な Git 依存にも必要な場合だけ使う
      - run: npm ci --strict-allow-scripts --ignore-scripts=false --dry-run=false --package-lock-only=false --allow-git=none

      # 悪い例: run: echo "${{ github.event.pull_request.title }}"   ← 式インジェクション
      # 良い例: 環境変数に入れてから参照する
      - name: print title safely
        env:
          PR_TITLE: ${{ github.event.pull_request.title }}
        run: echo "$PR_TITLE"
```

```dockerfile
# Dockerfile
# なぜ: `node:22-alpine` のようなタグは、先月と今月で別のイメージを指す動く札。
#       ダイジェスト(sha256)で固定すると、上流の変更を自分の承認で取り込める。
#       固定したダイジェストのまま再ビルドしても発行元の更新は取り込まれないため、
#       再ビルド前にセキュリティ修正済みイメージのダイジェストを確認・更新する運用も必須。
FROM node:22-alpine@sha256:<ダイジェスト値>
```

### 6-2. GitHub が公表した2026年のロードマップ（計画）

2026年3月26日の発表時点の計画です。提供状況は最新の公式情報を確認してください。

| 領域 | 内容 | 目安 |
|---|---|---|
| 依存のロック | ワークフロー YAML の `dependencies:` セクションで、直接・推移的な依存をコミットSHAとハッシュで固定。更新はPR差分に表示。`go.sum` や `Cargo.lock` に近い仕組み | 公開プレビューまで3〜6か月、GAはその約6か月後（📰 解説記事） |
| 安全な公開 | immutable releases と、より厳しい公開要件 | 計画 |
| ポリシー駆動の実行 | ruleset をベースに、実行者・イベントなどで実行条件を中央から制御 | 計画 |
| スコープ付きシークレット | 使えるジョブを限定 | 3〜6か月 |
| Actions Data Stream | 実行イベントを近実時間で外部の監視基盤へ送る | 3〜6か月 |
| 出口（egress）ファイアウォール | CI からの外向き通信を制限（持ち出し対策） | 6〜9か月 |

> 💡 **補足**：Aikido は、tj-actions と Trivy の経験から「`pull_request_target` のワークフローの棚卸し」と「Action のSHA固定」を最優先に挙げています（🏢）。

### 6-3. 注意点

- SHA 固定は、上流の修正を自動で受け取れなくなります。Renovate や Dependabot で、**更新PRを継続的に出す運用**をセットにします（🏢 Aikido）。
- 「SHA 固定した Action 自体」が最初から悪意あるコミットを指していれば守れません。Step 3 のクールダウンと併用します。

> 📖 **このセクションで登場した用語**
>
> - **ワークフロー**：GitHub Actions の自動処理の定義ファイル（YAML）
> - **pull_request_target**：フォークからのPRでも、ベース側の権限・秘密情報でワークフローを動かすトリガ。扱いを誤ると危険
> - **キャッシュ汚染**：CI の高速化キャッシュに悪意あるデータを混ぜ、後続のジョブに実行させる攻撃
> - **式インジェクション**：`${{ ... }}` に入る外部入力を、そのままシェルのコードとして実行させる攻撃
> - **ダイジェスト**：コンテナイメージの内容から計算される識別子（`sha256:...`）

---

## Step 7：成果物の「信頼の証拠」を残す（SBOM・署名・来歴）

**なぜ必要か**：利用者や自社のデプロイ基盤が、「この成果物は本当にこのソースから、このパイプラインで作られたか」「何が入っているか」を検証できるようにするためです。

**例え話**：食品の**原材料表示**が SBOM、**製造工場と製造日の記録**が来歴（provenance）、**封印シール**が署名です。

| 要素 | 何を示すか | 代表的な仕組み |
|---|---|---|
| SBOM | 中に何が入っているか | CycloneDX、SPDX |
| 来歴（provenance） | どこで・どう作られたか | SLSA、in-toto |
| 署名 | 改ざんされていない・誰が出したか | Sigstore（cosign） |

SLSA の Build レベルは、L1「来歴が存在する」、L2「ホスト型のビルドで署名付きの来歴」、L3「ビルド同士が隔離され、署名素材がビルド手順から守られる」という段階で整理されています（📰 解説記事、🏗 SLSA 仕様 slsa.dev）。

```mermaid
flowchart LR
    B["ビルド<br/>(ホスト型CI)"] --> SB["SBOM を生成"]
    B --> PV["来歴(provenance)を生成"]
    SB --> SG["署名 (Sigstore など)"]
    PV --> SG
    SG --> RG["成果物と一緒に<br/>レジストリへ保管"]
    RG --> VF{"デプロイ時の検証<br/>(ポリシー)"}
    VF -- "期待するリポジトリ・ワークフロー・ref<br/>ダイジェスト一致" --> OK["デプロイ"]:::good
    VF -- "不一致・来歴なし" --> NG["拒否して調査"]:::bad

    classDef bad fill:#fde2e2,stroke:#c0392b,color:#000;
    classDef good fill:#e3f6e8,stroke:#2e7d32,color:#000;
```

### 7-1. 手順

1. **ビルドごとに SBOM を生成し、署名・証明して成果物と結びつけて保管する**：ソースディレクトリだけに頼らず、ビルド後のリリース成果物（例：`./app.tar.gz`）から生成（またはビルド時に追加された部品を反映して補完）した SBOM（例：`sbom.cdx.json`）に署名して成果物と同じ場所に保管する（Aikido は、署名でビルドと暗号的に結びつけ、レジストリで成果物と同期させるよう勧めています。🏢）のに加え、GitHub Actions では `actions/attest` の `sbom-path` に `sbom.cdx.json`、`subject-path` に成果物（例：`./app.tar.gz`）を指定して GitHub の SBOM 証明（SBOM attestation）も作成し、SBOM と成果物を暗号的に結びつける（後続の `gh attestation verify ... --predicate-type https://cyclonedx.org/bom` で検証できるようにする）。
2. **来歴（provenance）を生成する**（GitHub Actions の `actions/attest` による Artifact Attestations など。Sigstore を利用）
3. **利用・デプロイ時に検証する**：成果物のダイジェストと来歴の対象が一致するか、期待するリポジトリ・ワークフロー・ブランチから作られたか、必要な種類の証明（来歴、SBOM）がそろっているか、を**ポリシーとして固定**します（📰 解説記事）。
4. **コンテナは、可変のタグではなくダイジェストでデプロイする**。

```yaml
# .github/workflows/release.yml（抜粋: ビルド済み成果物からの SBOM 生成と来歴・SBOM 証明）
# なぜ: ビルド時に追加された部品を含む SBOM をビルド済みリリース成果物 ./app.tar.gz から生成し、
#       来歴と SBOM を ./app.tar.gz に暗号的に結びつけ、後続の gh attestation verify で両方検証できるようにする。
# ジョブには id-token: write / attestations: write / contents: read 権限を付与する。
# （syft は事前にバージョン・チェックサムまたはコミットSHAを固定した手順で導入しておく）
# （file: スキャンは既定で directory カタロガーのみを使うため、lockfile 無しのインストール済み JS パッケージも含めるよう
#   +javascript-package-cataloger を追加し、証明前に SBOM のコンポーネント網羅性も検証する）
- name: Generate CycloneDX SBOM from built artifact
  run: syft file:./app.tar.gz --select-catalogers +javascript-package-cataloger -o cyclonedx-json=sbom.cdx.json

- name: Attest build provenance
  uses: actions/attest@<40桁のコミットSHA>
  with:
    subject-path: ./app.tar.gz

- name: Attest CycloneDX SBOM
  uses: actions/attest@<40桁のコミットSHA>
  with:
    subject-path: ./app.tar.gz
    sbom-path: sbom.cdx.json
```

```bash
# npm: レジストリ署名と来歴を検証する
# なぜ: 取得したパッケージが、レジストリの署名と一致するかを確認するため。
npm audit signatures

# GitHub の Artifact Attestation を検証する（OWNER/REPO・ワークフロー・ref は期待値に置き換える）
# 前提: GitHub CLI（gh）は 2.102.0 以上を必須とする（2.101.0 以前には --signer-workflow の前方一致や
#       --source-ref の大文字・小文字無視により検証が緩む不具合があるため）。
# なぜ: 既定の検証は来歴（provenance）のみを対象とするため、ビルド済み成果物から生成した CycloneDX 形式の
#       SBOM 証明（--predicate-type https://cyclonedx.org/bom）も別途検証し、両方の成功を必須とする
#       （SPDX 形式の SBOM を検証する場合は https://spdx.dev/Document/v2.3 等を指定）。
gh attestation verify ./app.tar.gz \
  --repo OWNER/REPO \
  --signer-workflow OWNER/REPO/.github/workflows/release.yml \
  --source-ref refs/heads/main && \
gh attestation verify ./app.tar.gz \
  --repo OWNER/REPO \
  --signer-workflow OWNER/REPO/.github/workflows/release.yml \
  --source-ref refs/heads/main \
  --predicate-type https://cyclonedx.org/bom
```

### 7-2. CISA の「2026年版 SBOM 最小要素」（2026年7月29日公表）

- NTIA の2021年版を置き換える、初の包括的な改訂です。NSA、FBI、15の国際機関との共同作成です（📰 FOSSA、📰 OPSWAT）。
- データ項目が10個追加され、コンポーネントのライセンスなどが新設されました（📰 ExecutiveGov、📰 OPSWAT）。形式は SPDX と CycloneDX の2つが前提で、SWID タグは挙げられていません（📰 FOSSA）。
- 法的な期限や強制力はありません。実際の影響力は、調達要件や、EU サイバーレジリエンス法のように SBOM を参照する規制から生じます（📰 OPSWAT）。

### 7-3. 重要な限界：「来歴あり」は「安全」ではない

TanStack の事件で公開された悪意ある版は、**正規の OIDC 公開経路で署名され、有効な SLSA Build L3 来歴を持っていた**と報告されています（📰 dev.to の解析記事、📰 解析記事）。来歴は「どこで作られたか」の証拠であり、「中身が安全」という保証ではありません。Nesbitt も、各レジストリの署名・来歴・Trusted Publishing の状況を比較した記事を2026年10月30日に公開しています（👤 nesbitt.io）。

> 💡 **補足（Go の透明性ログ）**：Go のチェックサムデータベースは透明性ログであり、検証済みのツリーヘッドを持つクライアントは整合性証明（consistency proof）によって記録の削除や改ざんを検出できます。ただし、運営者が利用者ごとに異なるログ履歴を見せるスプリットビュー（split view）の検出には、複数のクライアントや第三者監査人が観測したログビューを比較する仕組みが必要です。また、コードホスト（GitHub の Web UI など）で見えるソースが、実際にビルドに使われるものと同じとは限りません。Filippo Valsorda は、ローカルでレビューするときは `go mod download -json` で取得した実体を見るよう勧めています（👤 words.filippo.io）。

> 📖 **このセクションで登場した用語**
>
> - **SLSA**：ビルドの信頼度を段階的に定める枠組み（Build L1〜L3）
> - **Sigstore**：長期の鍵管理なしで署名・検証できる仕組み（Fulcio・Rekor などで構成）
> - **in-toto 証明（attestation）**：成果物に関する主張を署名付きで記録する形式
> - **透明性ログ**：追記のみで改ざんしにくい公開記録

---

## Step 8：開発者の端末と AI エージェントを守る

**なぜ端末と AI なのか**：開発者の端末には、ソースコード、クラウドの認証情報、公開トークン、インフラへのログイン状態が集まっています。NCSC も、開発者の端末は管理が緩くなりがちで、認証情報や公開権限を盗まれやすいと指摘しています（🏛 NCSC）。さらに、AI コーディングエージェントが加わり、「勝手にパッケージを入れ、コマンドを実行する」存在が増えました。

### 8-1. 開発者の端末

**手順**

1. **認証情報を端末に置かない**：機微な認証情報は安全に保管し、デプロイは開発者端末ではなく管理された CI/CD パイプライン経由で行う（🏛 NCSC の推奨）。
2. **IDE 拡張・ブラウザ拡張の許可リストを中央で管理する**：拡張は高い権限で動き、勝手に自動更新します（🏢 Aikido）。
   - 2026年4月に、偽の WakaTime 拡張が OpenVSX で見つかり、VS Code、Cursor、Windsurf、VSCodium を一度にすべて感染させる動きをしたと報告されています（🏢 Aikido）。
   - VS Code は拡張の自動更新に既定2時間の遅延（`extensions.autoUpdateDelay`）を導入しましたが、信頼済み発行元（Microsoft、GitHub、OpenAI）は対象外です。Nesbitt は、7日基準から見て2時間は短く、組織ポリシーで延ばすことを検討するよう述べています（👤 nesbitt.io）。
3. **インストール時にパッケージを検査する EDR・ツールを検討する**：従来の EDR は実行後に検知するため、認証情報が抜かれた後になる恐れがあります（🏢 Aikido、ベンダー情報として扱う）。

### 8-2. AI コーディングエージェント

**なぜ特別扱いするのか**：Simon Willison は、AI エージェントが危険になる条件を「致命的な三本柱（lethal trifecta）」として整理しました。次の3つが**同時に**そろったときです（📰 AI Weekly、📰 Help Net Security）。

```mermaid
flowchart LR
    A["私的データへのアクセス<br/>(ソース・鍵・メール)"] --> X{"3つが<br/>同時にそろう"}
    B["信頼できない内容への曝露<br/>(Issue・Web・MCP応答)"] --> X
    C["外部への通信手段<br/>(HTTP・コメント投稿)"] --> X
    X --> L["プロンプトインジェクションで<br/>データを持ち出される"]:::bad

    R["対策: 3つのうち1つ以上を<br/>設計で切り離す"]:::good -.-> X

    classDef bad fill:#fde2e2,stroke:#c0392b,color:#000;
    classDef good fill:#e3f6e8,stroke:#2e7d32,color:#000;
```

**手順**

1. **権限を最小化し、サンドボックスで動かし、外向き通信を制限する**。許可する操作は、サービスアカウントと同じ基準でレビューします（🏢 Aikido）。
2. **MCP サーバ・スキル・プラグイン・拡張を「依存関係」として扱う**。
   - 公式レジストリなど検証済みの提供元からのみ入れる。
   - npm 配布のものは lockfile のハッシュで固定し、git 由来のものは完全なコミットSHAで固定する（ブランチやタグでは固定しない）（🏢 Aikido）。
   - 2025年9月には、Postmark の公式 MCP サーバを装った `postmark-mcp` が npm に現れ、15版は正常に動いた後、1.0.16 でメールを攻撃者へ密かに複写する1行が追加されたと報告されています（🏢 Aikido、📰 NHI Mgmt Group）。
   - AI エージェント向けスキルの市場で、1,184個の悪意あるスキルが確認されたという報告もあります（📰 morphllm の集計、一次情報で要確認）。
3. **AI が提案したパッケージ名を、そのままインストールしない**。AI は実在しない名前を作り出し、攻撃者が先回りで同名のパッケージを登録する **slopsquatting** が現れています（🏢 Aikido）。端末上のインストール時チェックと、PR 上の新規依存チェックの**両方**が必要です。
4. **Issue タイトル・PR 本文などの外部入力を、そのままエージェントのプロンプトに渡さない**。Aikido の PromptPwnd の調査では、悪意ある Issue タイトルが Gemini CLI のワークフローに渡され、リポジトリの秘密情報が公開スレッドへ書き出されたと報告されています（🏢 Aikido）。エージェントの出力がシェルやファイル書き込みへ渡る場合も、検証までは信頼しません。
5. **エージェントの設定ファイルの変更を、レビュー対象にする**。Mini Shai-Hulud の追跡では、永続化のため `.claude/settings.json` の SessionStart フックや `.vscode/tasks.json` の `folderOpen` タスクが痕跡として挙がった、という報告があります（📰 lilting.ch、📰 dev.to。二次情報のため、侵害時は一次情報で確認してください）。`CLAUDE.md` や `AGENTS.md` のようなエージェント指示ファイルを変更する PR も、コードと同じくレビューします。

> 💡 **補足**：Willison は、「ガードレール」製品が攻撃の95%を止めても合格点ではないという趣旨も述べています（📰 AI Weekly の要約）。**設計で脚を1本切る**方が確実です。

> 📖 **このセクションで登場した用語**
>
> - **EDR**：端末上の不審な動きを検知・対応する製品群
> - **MCP**：AI エージェントが外部ツールと連携するための共通の接続方式
> - **プロンプトインジェクション**：外部の文章に紛れた命令を、AI に実行させる攻撃
> - **slopsquatting**：AI が作り出した架空のパッケージ名を、攻撃者が先に登録して待つ手口
> - **サンドボックス**：外部に影響しないよう、隔離された環境で動かすこと

---

## Step 9：侵害を前提に「最初の1時間」を準備する

**なぜ準備するのか**：どれだけ対策しても、侵害の可能性はゼロになりません。**検知してからの1時間の動き**で、被害の広がりが変わります。Trivy の事件では、1つのトークンと1つの残存アクセス経路が残っていたことが3月19日の攻撃を許したと報告されています。清掃が不完全だと再侵害されます（📰 NHI Mgmt Group の解析）。

### 9-1. 初動フロー

```mermaid
flowchart TD
    A["疑い・速報を受信<br/>(CISA・ベンダー・OSSコミュニティ)"] --> B0{"依存バージョンに紐づかない<br/>侵害証拠がある?<br/>(公開トークン窃取・悪意あるIDE拡張等)"}
    B0 -- "はい" --> E["封じ込め（隔離）<br/>該当端末・CIをネットワーク切断・実行停止"]
    B0 -- "いいえ" --> B["影響確認<br/>lockfile・SBOM・CIログを検索"]
    B --> C{"該当する版・時間帯<br/>に取り込んだ?"}
    C -- "いいえ" --> D["監視を続ける<br/>自動更新は一時停止"]
    C -- "判定不能<br/>(SBOM・CIログ不足)" --> U["調査を継続し、リスクに応じて予防的封じ込め<br/>(端末・CIの追加確認、侵害の疑いがあればEへ移行)"]
    U -. "侵害の疑いあり／確証なし" .-> E
    C -- "はい" --> E
    E --> F["信頼できる別環境から認証情報を失効・再発行<br/>(トークン・クラウド鍵・SSH鍵)"]
    F --> G1["証拠保全（該当端末・CIに必要なローカルログや永続化痕跡がある場合）<br/>隔離後・根絶/再構築の前にログ・フック・タスク・CI設定等を保全"]
    G1 --> G["永続化を根絶・端末/CIを再構築<br/>(フック・タスク・CI設定・新規リポジトリを調査・除去)"]
    G --> H["クリーンな環境で悪意ある版を除外し<br/>既知の安全な版へ固定して復旧"]
    H --> I["レジストリ・CI・クラウドの<br/>監査ログを確認"]
    I --> J["ポストモーテム<br/>再発防止をStep 2〜8へ反映"]
```

### 9-2. 準備しておくこと

1. **監査ログを SIEM へ流す**：特に、レジストリへの公開操作とトークンの使用が、侵害を最初に可視化するイベントです。axios の事件では、アカウントのメール変更と、39分間隔の2つの公開の記録が、タイムライン復元の手がかりになりました（🏢 Aikido）。
2. **SBOM を、検索できる形で持つ**：影響の有無を数分で答えられるようにします（Step 1、7）。
3. **ローテーション手順書を、演習する**：どの認証情報を、誰が、どう交換し、完了をどう確認するかを文書化します。GitHub Enterprise は、侵害されたユーザー、または全ユーザーの認証情報を一括失効する機能を2026年6月に提供しました。影響範囲が分からないときは、サービス別に交換するより早く動けます（🏗 GitHub Changelog、🏢 Aikido）。
4. **確認手順の実例（axios 事件）**：lockfile で `axios@1.14.1` / `axios@0.30.4` / `plain-crypto-js@4.2.1` を検索し、2026年3月31日 00:21〜03:15 UTC に `npm install` を実行した CI ログを確認し、該当すれば端末を完全な侵害として扱って認証情報を全て交換する、という手順が速報記事で紹介されました（🏢 Emergence の速報記事。公式の勧告ではない点に注意）。
5. **悪意ある版が削除されても、盗まれた認証情報は有効なまま**であることを覚えておきます。

> 📖 **このセクションで登場した用語**
>
> - **SIEM**：複数のログを集めて検索・アラートする基盤
> - **ポストモーテム**：事件後の振り返りと再発防止の文書
> - **永続化**：再起動やロールバックの後も、攻撃者が居座るための仕掛け

---

## Step 10：組織・規制の枠組みと結びつける

**なぜ結びつけるのか**：個人の努力だけでは続きません。標準・規制・顧客要求と対応づけると、予算と優先度を確保できます。以下は2026年11月15日時点で確認できた主な枠組みです。法的判断が必要な場合は、必ず専門家に確認してください（本ガイドは法的助言ではありません）。

| 枠組み | 要点 | 本ガイドの対応 Step | 出典 |
|---|---|---|---|
| **OWASP Top 10:2025 A03** | 依存関係・ビルド・配布の失敗を含む新カテゴリ。発生率が高い一方、CVE に結びつくものが少ない | 全体 | 🏛 OWASP |
| **NIST SP 800-218 (SSDF)** | セキュア開発の共通語彙。調達評価の基準としても使われつつある | 2, 6, 7 | 🏢 Veracode、🏛 CISA/NIST |
| **CISA / NIST「Defending Against Software Supply Chain Attacks」** | 顧客・ベンダー双方向けの予防・緩和・回復の指針 | 全体 | 🏛 CISA |
| **英国 NCSC Software Security Code of Practice** | 第三者依存の評価・管理の実装ガイダンス。2026年6月の注意喚起に基づく更新が予告されている | 2, 3, 5, 8 | 🏛 NCSC |
| **EU サイバーレジリエンス法（CRA）** | 2024年12月10日に発効。**2026年9月11日から報告義務（第14条）**：能動的に悪用されている脆弱性は認知から24時間以内の早期警告に加え、別途72時間以内の脆弱性通知が必要。これとは別に、製品のセキュリティに影響する重大インシデントについても認知から24時間以内の早期警告と72時間以内のインシデント通知が必要。**2027年12月11日に全面適用**。専門家は、機械可読な SBOM がその時点で実務上必須になると指摘 | 1, 7, 9 | 🏛/📰 法律事務所・業界解説 |
| **CISA 2026 SBOM 最小要素** | 2026年7月29日公表。NTIA 2021版を置き換え。SPDX/CycloneDX。強制力はなし | 1, 7 | 📰 FOSSA、OPSWAT |
| **経産省 SBOM 導入の手引** | 2023年7月に ver1.0、2024年に ver2.0（脆弱性管理プロセスの具体化、SBOM 対応モデルを追加）。供給側・調達側の双方が対象 | 1, 7 | 🏛 経産省 |
| **SCS 評価制度（サプライチェーン強化に向けたセキュリティ対策評価制度）** | 経産省と国家サイバー統括室が2026年3月27日に制度構築方針を公開。IPA が運営主体。**2026年度末に運用開始予定**。「★4」などの評価が、実質的な取引条件になる可能性が指摘されている | 全体 | 📰 @IT、📰 マイナビ |

> ⚠️ **確認が必要な点**：CRA の「オープンソース・スチュワード」の報告義務の開始時期は、情報源により記述が異なります（2027年12月11日とする法律事務所の解説がある一方、2026年9月からとする解説もあります）。自社が製造者・スチュワードのどちらに当たるかを含めて、公式文書で確認してください。

> 📖 **このセクションで登場した用語**
>
> - **SSDF**：NIST の「セキュア・ソフトウェア開発フレームワーク」
> - **CRA**：EU サイバーレジリエンス法。デジタル要素を持つ製品のセキュリティを義務づける規則
> - **ENISA**：欧州連合サイバーセキュリティ機関
> - **SCS 評価制度**：日本のサプライチェーン全体のセキュリティ対策を共通基準で可視化する制度

---

## 補足：著名開発者・公的機関の投稿から見たその他のベストプラクティス

**なぜ別枠にするのか**：Step 1〜10 は、実務で再現しやすい順に整理した本ガイドの構成です。ここでは、2025〜2026年に公開された**著名な開発者・機関の投稿**から、根拠付きで追加できるプラクティスを示します。

### A. 参照した主な投稿者

| 人物・機関 | 投稿 | 要点 | 関連 Step |
|---|---|---|---|
| **William Woodruff**（yossarian、zizmor の作者） | We should all be using dependency cooldowns（2025年11月21日） | 攻撃10件のうち8件の時間窓が1週間未満。7日のクールダウンで大半を回避 | 3 |
| 同上 | Dependency cooldowns, redux（2025年12月13日） | 上記の続報 | 3 |
| 同上 | You shouldn't trust trusted publishing（2026年7月7日） | Trusted Publishing は認証であり、パッケージの信頼性の指標ではない | 5, 7 |
| **Andrew Nesbitt** | Package Managers Need to Cool Down（2026年3月4日） | 各ツールのクールダウン対応を網羅。設定名は14種類以上。タイムスタンプの扱いに注意 | 3 |
| 同上 | Signing and Attestations Across Package Registries（2026年10月30日） | 各レジストリの署名・来歴・Trusted Publishing の比較 | 5, 7 |
| **OpenSSF Best Practices WG** | Vulnerabilities in Vendored Dependencies | フォークや同梱（vendoring）した外部依存では、上流のCVEを自社の利用文脈で継続評価し、既存CVE IDに紐づけた修正・情報公開を行う | 1, 2, 9 |
| **Simon Willison** | Dependency cooldowns 関連の投稿群、The lethal trifecta | Dependabot の既定3日（2026年7月14日）を紹介。エージェントの「三本柱」の整理 | 3, 8 |
| **Filippo Valsorda** | How Go Mitigates Supply Chain Attacks（Go ブログ、2022年）／ Dependabot に関する投稿（2026年）／ Inspecting the Source of Go Modules（2026年2月12日） | 全ビルドの固定、go.sum とチェックサムDB、「少しのコピー」の文化。到達可能性に基づく脆弱性検出。実体のソース確認 | 1, 2, 7 |
| **Seth Larson** | pip の相対クールダウン（2026年） | pip 26.1 の `--uploaded-prior-to` を紹介。クールダウンは、脆弱性修正を優先する依存管理とセットで | 3 |
| **Darcy Clarke（vlt）** | Socket の記事内の引用 | インストールスクリプトでなく、optional dependencies でバイナリを配る | 4 |
| **Jason Saayman**（axios メンテナ） | axios ポストモーテム | 偽企業を装った社会工学の手口の公開 | 5 |
| **Catalin Cimpanu（Risky Bulletin）** | 2026年6月8日の号 | RubyGems のクールダウン対応。複数の著名開発者が各パッケージマネージャへ働きかけ、CISA も3時間待機を推奨 | 3 |

### B. 追加のベストプラクティス（根拠URL付き）

| # | プラクティス | 根拠（要旨） | 根拠URL |
|---|---|---|---|
| B1 | **クールダウンを3層で重ねる**：レジストリ側、クライアント側、更新ボット側 | gem.coop はインデックス側で48時間保留。Cargo は登録所側の基盤を先に整備。Dependabot/Renovate は更新側で制御 | https://nesbitt.io/2026/03/04/package-managers-need-to-cool-down.html |
| B2 | **クールダウン設定の検証を自動化する** | zizmor の `dependabot-cooldown` 監査、StepSecurity のPRチェック、pinact の `--min-age` | https://nesbitt.io/2026/03/04/package-managers-need-to-cool-down.html |
| B3 | **脆弱性通知は到達可能性で選別する** | Dependabot が影響のないリポジトリへ大量のPRを出した経験から、`govulncheck` のようにシンボル単位で絞るツールを推奨 | https://words.filippo.io/dependabot |
| B4 | **外部依存をフォーク・ベンダリングした場合は上流CVEを継続評価する** | フォークや同梱（vendoring）を行うと自動更新・標準スキャナの追跡から外れやすいため、上流のCVEを自社の利用文脈で継続的に評価し、パッチ適用・自社アドバイザリ公開・既存CVE IDとの紐付けを行う（OpenSSF Best Practices、NIST SP 800-218 PW.4/RV.1） | https://best.openssf.org/Vendored-Dependencies-Guide.html |
| B5 | **レビュー対象のソースは「実際にビルドされるもの」を見る** | GitHub の Web UI は、正規のソースを検証して表示するわけではない | https://words.filippo.io/go-source |
| B6 | **Action はSHA固定し、公開側は immutable releases にする** | tj-actions の事件。immutable releases は2025年10月28日にGA | https://dev.classmethod.jp/en/articles/github-actions-secure-action-pinning/ |
| B7 | **公開には、人の承認（staged publishing）を入れ、直接公開できる認証情報を制限する** | 2026年5月導入。staged publishing の保護は stage-only トークンにのみ適用され、直接公開権限を持つトークンは承認を迂回できる。自動化には stage-only トークンを用いるか、対話的なメンテナには「2FA 必須かつトークン禁止（require two-factor authentication and disallow tokens）」を設定するなど、直接公開可能な認証情報を制限する必要がある | https://gigazine.net/news/20260715-github-dependabot-cooldown/ |
| B8 | **2FA バイパス型トークンから、Trusted Publishing か staged publishing へ移行する** | npm 12 での段階的廃止（2026年8月初旬に管理操作を制限済み、2027年1月に直接公開廃止予定） | https://thehackernews.com/2026/07/npm-12-disables-install-scripts-by.html |
| B9 | **新しいパッケージは少なくとも3時間待つ（緊急時の最低ライン）** | CISA の公式助言（2026年5月28日） | https://content.govdelivery.com/accounts/USDHSCISA/bulletins/419668f |
| B10 | **依存の導入・更新の方法そのものを見直す。自動採用せず、パッチ速度と更新遅延のバランスを取る** | NCSC の助言。ガイダンスは Software Security Code of Practice に基づく | https://www.ncsc.gov.uk/sites/default/files/2026-07/Software-supply-chain-attacks-check-your-dependencies.pdf |
| B11 | **MCP サーバ・スキルは、依存関係として固定・審査する** | postmark-mcp の事件。npm はハッシュ、git はSHAで固定 | https://www.aikido.dev/blog/software-supply-chain-security-best-practices |
| B12 | **エージェントは三本柱のうち1本を切る設計にする** | 私的データ、信頼できない入力、外部通信が同時にそろうと危険 | https://aiweekly.co/alerts/willison-names-lethal-trifecta-behind-ai-agent-data-leaks |
| B13 | **SBOM は署名し、ビルドごとに生成・保管する** | 影響範囲を数分で答えるため。CISA 2026 の最小要素に沿う | https://fossa.com/blog/cisa-releases-2026-minimum-sbom-elements/ |
| B14 | **一括失効とローテーションの演習をしておく** | GitHub Enterprise の一括認証情報失効（2026年6月） | https://github.blog/changelog/2026-06-24-self-service-credential-revocation-for-incident-response/ |
| B15 | **CI の外向き通信を制限する（egress 制御）** | GitHub のロードマップに出口ファイアウォールが含まれる（計画） | https://github.blog/security/supply-chain-security/whats-coming-to-our-github-actions-2026-security-roadmap/ |

---

## 異論・限界・注意点

**なぜ書くのか**：「この対策をすれば安全」という断定は、実態から離れます。限界を知ることも対策の一部です。

1. **クールダウンは万能ではない**：検知を逃れる攻撃や、長期間潜伏する攻撃（xz の事例など）は待っても防げません。LWN は、供給網セキュリティが本質的に社会的な信頼の問題であることも指摘しています（📰 LWN）。GitHub も、クールダウンは長期の侵害には限界があると述べ、lockfile、スコープ制限トークン、CI でのインストールスクリプト無効化を併用するよう勧めています（📰 BleepingComputer）。
2. **ただ乗り問題**：全員が待つと、検知してくれる「最初の利用者」がいなくなるという懸念があります。そのため、セキュリティ企業やレジストリ側の自動検知（公開後数分で検知する事例）が重要です。
3. **更新の自動化を盲信しない**：Filippo Valsorda は、影響のない PR を大量に生む Dependabot を自分のリポジトリでは止め、到達可能性に基づく脆弱性スキャナを勧めました（👤）。「更新しない」のではなく、**何を、いつ、なぜ更新するのかを選ぶ**という意味です。
4. **来歴・Trusted Publishing は「正しい場所から出た」ことしか示さない**（Step 5、7）。
5. **期間の推奨がバラバラ**：CISA は3時間、Aikido は48時間、Woodruff は7日、Snyk の自動アップグレードPRは21日、GitHub Dependabot の公式設定例ではメジャー更新に30日。**自社のリスクと、セキュリティ修正の緊急度に応じて決めます**。
6. **ベンダー記事は販売意図を含む**：本ガイドが参照した 🏢 は、技術情報として有用ですが、自社製品の導入を促す視点があります。重要な数値は、公式の勧告や一次情報で再確認してください。
7. **二次情報の誤りの可能性**：開発者向けブログや解説記事（📰）には、日時・数値・原因の記述に差があります。侵害対応では、GitHub のセキュリティ勧告、各プロジェクトのポストモーテム、CISA・NCSC の公式文書を優先してください。
8. **設定名・既定値・単位はバージョンで変わります**：本文の設定例は、実施前に自分のバージョンの公式ドキュメントで確認してください（特に npm の `min-release-age` の単位、Bun の設定名）。

---

## 実行チェックリスト

**使い方**：上から順に、完了したら `[x]` にします。

### 今日（30〜60分）

- [ ] リポジトリ1つで SBOM を生成してみる（`syft` など）
- [ ] CI のインストールを凍結モードにする（`npm ci` / `--frozen-lockfile` / `--immutable` / `--locked`）
- [ ] Dependabot または Renovate に、クールダウンを設定する（最低3日、推奨7日）
- [ ] パッケージマネージャを最新にする（npm 12 以降、pnpm 11 以降）
- [ ] 開発機と CI の両方で、依存のインストールスクリプトを承認制にする

### 今週

- [ ] 新規依存追加のレビュー基準（Step 2 のフロー）をチームの PR テンプレートに入れる
- [ ] すべての `uses:` を40桁SHAに固定し、更新PRの自動化を設定する（`pinact`、Renovate）
- [ ] ワークフローに `permissions: {}` を既定にし、`pull_request_target` を棚卸しする
- [ ] `zizmor` を CI に追加する
- [ ] コンテナの基底イメージを、ダイジェスト指定にする

### 今月

- [ ] 公開権限を持つ全員を、FIDO2 / パスキーにする
- [ ] 長期トークンを廃止し、Trusted Publishing と staged publishing に移行する
- [ ] 公開（リリース）ジョブから、キャッシュ復元を外す
- [ ] SBOM を署名し、ビルド成果物と一緒に保管する。来歴の生成と、デプロイ時の検証を試す
- [ ] IDE 拡張の許可リストを定め、拡張の自動更新の遅延を延ばす
- [ ] AI エージェントの権限とサンドボックス、MCP・スキルの導入ルールを決める

### 四半期

- [ ] 認証情報の一括ローテーション演習を実施する
- [ ] 監査ログ（レジストリ、CI、クラウド）を SIEM に送る
- [ ] 自社が対象になる規制（CRA、SCS 評価制度、調達要件）を特定し、ギャップを整理する
- [ ] ポストモーテムの型を決め、事件後に Step 2〜8 へ反映する

---

## 参考URL一覧

**注意**：2026年11月15日時点で参照できたものです。各ページの内容は更新される場合があります。ラベルの意味は[「0. このガイドの読み方」](#0-このガイドの読み方)を参照してください。

### 公的機関・標準化団体（🏛）

| 資料 | URL |
|---|---|
| NCSC（英国）Software supply chain attacks: check your dependencies（2026年6月4日） | https://www.ncsc.gov.uk/sites/default/files/2026-07/Software-supply-chain-attacks-check-your-dependencies.pdf |
| CISA 速報：Nx Console と GitHub リポジトリの侵害（2026年5月28日） | https://content.govdelivery.com/accounts/USDHSCISA/bulletins/419668f |
| CISA / NIST：Defending Against Software Supply Chain Attacks | https://cisa.gov/resources-tools/resources/defending-against-software-supply-chain-attacks |
| NIST SP 800-218 (SSDF v1.1)：Secure Software Development Framework | https://csrc.nist.gov/pubs/sp/800/218/v1/1/final |
| OpenSSF Best Practices：Vulnerabilities in Vendored Dependencies | https://best.openssf.org/Vendored-Dependencies-Guide.html |
| OWASP Top 10:2025 A03 Software Supply Chain Failures（日本語） | https://owasp.org/Top10/2025/ja/A03_2025-Software_Supply_Chain_Failures/ |
| OWASP Top 10:2025 はじめに | https://owasp.org/Top10/2025/0x00_2025-Introduction |
| 経済産業省：SBOM 導入の手引 ver2.0（案）概要 | https://www.meti.go.jp/press/2024/04/20240426001/20240426001-1.pdf |
| SLSA 仕様：セキュリティレベル | https://slsa.dev/spec/v1.0/levels |
| Sigstore：cosign による署名の概要 | https://docs.sigstore.dev/cosign/signing/overview/ |

### 著名開発者・メンテナ（👤）

| 資料 | URL |
|---|---|
| William Woodruff：We should all be using dependency cooldowns | https://blog.yossarian.net/2025/11/21/We-should-all-be-using-dependency-cooldowns |
| William Woodruff：Dependency cooldowns, redux | https://blog.yossarian.net/2025/12/13/cooldowns-redux |
| William Woodruff：You shouldn't trust trusted publishing | https://blog.yossarian.net/2026/07/07/You-shouldnt-trust-trusted-publishing |
| zizmor（GitHub Actions 静的解析）の監査ルール | https://docs.zizmor.sh/audits/ |
| Andrew Nesbitt：Package Managers Need to Cool Down | https://nesbitt.io/2026/03/04/package-managers-need-to-cool-down.html |
| Andrew Nesbitt：Signing and Attestations Across Package Registries | https://nesbitt.io/2026/10/30/signing-and-attestations-across-package-registries.html |
| Andrew Nesbitt：Transitive Trust | https://nesbitt.io/2026/03/02/transitive-trust.html |
| Simon Willison：dependency-cooldowns タグ | https://simonwillison.net/tags/dependency-cooldowns/ |
| Simon Willison：GitHub Changelog, embracing dependency cooldowns（2026年7月14日） | https://simonwillison.net/2026/Jul/14/github-changeling/ |
| Simon Willison：We should all be using dependency cooldowns への言及（2025年11月21日） | https://simonwillison.net/2025/Nov/21/dependency-cooldowns |
| Simon Willison：Pragmatic Summit での対談（lethal trifecta、サンドボックス） | https://simonwillison.net/2026/mar/14/pragmatic-summit |
| Filippo Valsorda：How Go Mitigates Supply Chain Attacks（Go ブログ） | https://go.dev/blog/supply-chain |
| Filippo Valsorda：Dependabot に関する投稿 | https://words.filippo.io/dependabot |
| Filippo Valsorda：Inspecting the Source of Go Modules | https://words.filippo.io/go-source |
| Seth Larson：pip relative dependency cooldowns | https://sethmlarson.dev/pip-relative-dependency-cooldowns |

### プロジェクト公式（🏗）

| 資料 | URL |
|---|---|
| GitHub：What's coming to our GitHub Actions 2026 security roadmap | https://github.blog/security/supply-chain-security/whats-coming-to-our-github-actions-2026-security-roadmap/ |
| GitHub Changelog：Dependabot version updates introduce default package cooldown（2026年7月14日） | https://github.blog/changelog/2026-07-14-dependabot-version-updates-introduce-default-package-cooldown/ |
| GitHub Changelog：Safer pull_request_target defaults for Actions checkout（2026年6月18日） | https://github.blog/changelog/2026-06-18-safer-pull_request_target-defaults-for-github-actions-checkout |
| GitHub Changelog：Self-service credential revocation（2026年6月24日） | https://github.blog/changelog/2026-06-24-self-service-credential-revocation-for-incident-response/ |
| Dependabot オプション リファレンス | https://docs.github.com/en/code-security/dependabot/working-with-dependabot/dependabot-options-reference |
| Socket：npm v12 の解説（2026年7月8日） | https://www.socket.dev/blog/npm-12 |
| Socket：Dependency Cooldown 用語集 | https://socket.dev/glossary/dependency-cooldown.md |
| pnpm：Supply Chain Security | https://pnpm.io/supply-chain-security |
| npm：v12 の変更履歴 | https://docs.npmjs.com/cli/v12/using-npm/changelog |
| pinact（GitHub Actions の SHA 固定ツール） | https://github.com/suzuki-shunsuke/pinact |

### ベンダー（🏢：販売意図を含む）

| 資料 | URL |
|---|---|
| Aikido：Software supply chain security best practices for 2026（2026年10月21日） | https://www.aikido.dev/blog/software-supply-chain-security-best-practices |
| Aikido：Slopsquatting（AI のパッケージ名の幻覚を狙う攻撃） | https://www.aikido.dev/blog/slopsquatting-ai-package-hallucination-attacks |
| Huntress：axios npm compromise | https://www.huntress.com/blog/axios-npm-compromise |
| Endor Labs：npm axios compromise | https://www.endorlabs.com/learn/npm-axios-compromise |
| FOSSA：CISA Releases the 2026 SBOM Minimum Elements | https://fossa.com/blog/cisa-releases-2026-minimum-sbom-elements/ |
| OPSWAT：CISA's 2026 SBOM Minimum Elements Now Require Post-Build Data | https://www.opswat.com/blog/cisas-2026-sbom-minimum-elements-now-require-post-build-data |
| Veracode：Top Software Supply Chain Security Best Practices | https://www.veracode.com/blog/top-software-supply-chain-security-best-practices |
| Qualys：What Changed in OWASP Top 10 2025 | https://blog.qualys.com/qualys-insights/2026/06/15/what-changed-in-owasp-top-10-2025-and-recommendations-for-each-category |
| Snyk：Enable automatic upgrade PRs for new dependency upgrades（21日基準） | https://docs.snyk.io/scan-fix-and-prevent/fix/snyk-pull-or-merge-requests/enable-automatic-upgrade-prs-for-new-dependency-upgrades |

### 報道・二次情報（📰：一次情報で再確認してください）

| 資料 | URL |
|---|---|
| LWN：Woodruff: You shouldn't trust trusted publishing | https://lwn.net/Articles/1081690/ |
| LWN：dependency cooldowns（2026年） | https://lwn.net/Articles/1068692/ |
| Risky Bulletin：RubyGems adds dependency cooldowns（2026年6月8日） | https://www.risky.biz/risky-bulletin-rubygems-adds-dependency-cooldowns-to-counter-supply-chain-attacks/ |
| BleepingComputer：GitHub, PyPI add time-based defenses（2026年7月26日） | https://www.bleepingcomputer.com/news/security/github-pypi-add-time-absed-defenses-against-supply-chain-attacks/ |
| The Hacker News：npm 12 disables install scripts by default | https://thehackernews.com/2026/07/npm-12-disables-install-scripts-by.html |
| InfoQ：npm 12 Released | https://www.infoq.com/news/2026/08/npm-12-released/ |
| GIGAZINE：Dependabot の標準3日待機、npm staged publishing | https://gigazine.net/news/20260715-github-dependabot-cooldown/ |
| oss-security：axios 侵害の経緯（2026年4月8日） | https://seclists.org/oss-sec/2026/q2/44 |
| axios 公式ポストモーテム（GitHub Issue） | https://github.com/axios/axios/issues/10636 |
| CSA：TeamPCP サプライチェーンキャンペーン調査ノート | https://labs.cloudsecurityalliance.org/wp-content/uploads/2026/04/CSA_research_note_teampcp-supply-chain-campaign-cicd_20260405-csa-styled.pdf |
| NHI Mgmt Group：Trivy Supply Chain Attack 2026 | https://nhimg.org/trivy-supply-chain-attack-2026-stolen-pat |
| SOCRadar：TeamPCP の Checkmarx GitHub Actions 攻撃 | https://socradar.io/blog/teampcps-checkmarx-github-actions-attack/ |
| Appwrite：TanStack npm supply chain attack の解説 | https://appwrite.io/blog/post/tanstack-start-npm-supply-chain-attack |
| The Next Web：OpenAI と TanStack npm ワーム（2026年5月14日） | https://thenextweb.com/news/openai-tanstack-npm-supply-chain-mini-shai-hulud?type=Security |
| Classmethod：GitHub Actions のアクション固定（immutable tags ほか） | https://dev.classmethod.jp/en/articles/github-actions-secure-action-pinning/ |
| Help Net Security：エージェント型AIのプロンプトインジェクション（2026年6月11日） | https://www.helpnetsecurity.com/2026/06/11/owasp-prompt-injection-ai-security-failures/ |
| AI Weekly：Willison の lethal trifecta の要約 | https://aiweekly.co/alerts/willison-names-lethal-trifecta-behind-ai-agent-data-leaks |
| TechTarget：EU CRA reporting: What CISOs need to know | https://www.techtarget.com/cybersecurity/feature/EU-Cyber-Resilience-Act-reporting-What-CISOs-need-to-know |
| Travers Smith：CRA の報告義務の開始 | https://www.traverssmith.com/knowledge/knowledge-container/the-eu-cyber-resilience-acts-vulnerability-and-incident-reporting-requirements-are-now-live/ |
| @IT：SCS 評価制度の構築方針（2026年3月27日公開） | https://atmarkit.itmedia.co.jp/ait/articles/2605/21/news047.html |
| マイナビニュース：SCS 評価制度（2026年度末開始予定） | https://news.mynavi.jp/techplus/kikaku/20260522-4334076/ |

---

> **このガイドの位置づけ**：2026年11月15日までの公開情報にもとづく整理です。設定値、既定値、規制の日付は変更されることがあります。実施前に、必ず公式ドキュメントで最新の内容を確認してください。法務・コンプライアンスに関する判断は、専門家に相談してください。
