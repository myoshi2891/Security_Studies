# ソフトウェア開発 セキュリティ完全ガイド（2026年11月版）HTML移行確認表

最終更新日: 2026-12-20

確認URL: `/docs/secdev-guide`（既存の2026年3月版から置換）。目視はユーザー担当・未確認です。

自動検証: 全体 **3,485 pass / 0 skip / 0 fail**（382ファイル、590,981 expect）。専用 **163 pass / 0 fail**（11ファイル、3,721 expect）。原本なし隔離環境 **89 pass / 74 skip / 0 fail**（11ファイル、2,337 expect）。Playwright Chromium 375/768/1024/1025/1440px × 明暗10条件で各2,337要素の計算済みスタイル・`::before`疑似要素（7px丸点・28px丸囲み番号・30チェック番号・目次/チェックリスト点非表示）および全1,273セルのホバー背景/文字/罫線を原本と照合し差分0。375/1440px × 明暗では全11図の実SVG描画・自然幅・中央寄せ・左右スクロール到達、全30チェック項目の状態変化、モバイル目次・共通ナビ・検索・`prefers-reduced-motion` を検証し `pageErrors: []`。`npm run lint`・`npm run types:check` ともに 0 エラー。

- [ ] 全56節（第0章〜第9章・情報の確度に関する注意・参考文献）・99見出しの末尾まで表示を確認
- [ ] 全58表（うち番号列付き `table.num` 8件）・1,273セルの文字、横スクロール、縞模様、ホバー時の配色を確認
- [ ] 通常箇条書き（19件）の7px藍色丸点、番号付きリスト（2件）の28px藍色丸囲み数字（`counter(n)`）、目次（10 `ul` / 44項目）の非表示マーカーを確認
- [ ] 2つのチェックリスト（`s15` 20問 + `s32` 10問 = 計30項目）の独立丸数字（`counter(c)`）、チェックマーク、完了時の緑背景・枠線・打ち消し線を確認
- [ ] 全11 Mermaid図（`d1`〜`d11`）の文字可読性、下余白（`d7` シーケンス図の110px含む）、狭い図の中央寄せ、幅広図（`d2`/`d3`/`d11` 等）の左端からの横スクロール到達を確認
- [ ] 全8コードブロック（TypeScript 1 / Python 3 / Bash 2 / JSON 1 / YAML 1）の空白・改行・GitHub Light 構文配色と、ローカル `Source Serif 4` 見出し書体を確認
- [ ] 全12コールアウト（補足8・実践3・ソース1）の左アクセント線・背景色・ローカルSVGアイコンを確認
- [ ] モバイル目次の開閉・Escape・背景クリック・Tab/Shift+Tab循環・リンク移動・現在位置ハイライト・長い目次の自動スクロールを確認
- [ ] 共通ヘッダー「ガイド一覧」の `Secure SDLC Guide`（`/docs/secdev-guide`）および検索モーダル（「致命的三位一体」等、全99見出し対象）から到達できるか確認
- [ ] 375px / 1440px、明暗テーマ、`prefers-reduced-motion` 設定で確認

原本HTMLとMarkdownは `archive/security-guides/Software-security-complete-guide-2026-11.html` / `.md` にバイト不変で保存（Git管理外。既存の `archive/security-guides/secdev-guide.html` は未変更で保持）。両SHA-256、全件数、全60構造・100 CSSルール・3メディア条件・11図定義を [台帳](secdev-guide.json) に固定。情報基準日「2026年11月7日」は原本どおりです。アイコン（`lucide-react`）、書体（`@fontsource-variable/source-serif-4`）、構文配色（専用 `core.newInstance()` 5言語登録＋ローカルGitHub Light CSS）、Mermaid（11.17.2・図別設定）はすべてローカル依存を利用し、CDN・レガシースクリプトは不使用です。

TDDコミット履歴: 台帳 `ef58d3b`、基盤 Red `1500589`/`2120d09` → Green `c628858`、前半 `s1`〜`s20` Red `e1f9b76` → Green `34534ef`、中盤 `s21`〜`s40` Red `ad48d62` → Green `8f9e9af`、後半 `s41`〜`s56` Red `83b0ac2` → Green `9b8fc93`、スタイル/Hydration/操作/Runtime/検索 Red `4700efb` → Green `a889589`、Playwright検証 `d3b9c6d`、アーカイブ Red `bbc8cb9` → Green `5c307da`。テスト・実装・仕様書を完全分割コミット。npm使用・ビルド禁止/未実行・スクリーンショット未取得。push・公開未実施。
