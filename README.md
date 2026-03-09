# Data Swipe

Next.js + TypeScript + Supabase で構築された Web アプリケーションと、AIモデレーションプロンプトの評価システム。

## プロジェクト構成

このリポジトリには2つの主要な機能があります：

### 1. データラベリングWebアプリ

スワイプ操作でgedokun投稿にラベルを付けるWebアプリケーション。

- **技術スタック**: Next.js 15 (App Router), TypeScript, Tailwind CSS, Supabase
- **デプロイ**: Vercel

### 2. プロンプト評価システム

AIモデレーション（OpenAI GPT-4o-mini）の精度を測定・改善するための評価システム。

- **ドキュメント**: [docs/evaluation/README.md](docs/evaluation/README.md)
- **評価結果**: [docs/evaluation/RESULTS.md](docs/evaluation/RESULTS.md)
- **実行方法**: `pnpm tsx scripts/evaluation/run.ts --help`

## ディレクトリ構造

```
.
├── app/                        # Next.js App Router
├── components/                 # Reactコンポーネント
├── lib/                        # ユーティリティ
├── scripts/                    # スクリプト
│   └── evaluation/            # プロンプト評価システム
│       ├── run.ts             # 評価実行スクリプト
│       ├── evaluator.ts       # 評価ロジック
│       ├── prompts.ts         # プロンプトバージョン管理
│       ├── data/              # 評価用データ
│       │   └── gedokun_posts_with_judgment.csv
│       └── ...
├── docs/                       # ドキュメント
│   ├── dataset/               # その他のデータセット
│   ├── evaluation/            # 評価システム関連
│   │   ├── README.md          # 評価システムの使い方
│   │   ├── RESULTS.md         # 評価結果の履歴
│   │   └── results/           # 評価結果ファイル
│   ├── notes/                 # 作業メモ
│   └── ui/                    # UI関連ドキュメント
└── public/                     # 静的ファイル
```

## セットアップ（Webアプリ）

### 1. 依存関係のインストール

```bash
pnpm install
```

### 2. 環境変数の設定

`.env.local.example` を `.env.local` にコピーして、Supabase の認証情報を設定してください。

```bash
cp .env.local.example .env.local
```

以下の値を設定してください：

- `NEXT_PUBLIC_SUPABASE_URL`: Supabase プロジェクトの URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: Supabase の匿名キー

### 3. 開発サーバーの起動

```bash
pnpm run dev
```

ブラウザで [http://localhost:3000](http://localhost:3000) を開いてください。

## ビルド

```bash
pnpm run build
```

## デプロイ

Vercel にデプロイする場合は、環境変数を設定してください。

## プロンプト評価システムの使い方

### クイックスタート

```bash
# 1. OpenAI APIキーを設定
echo "OPENAI_API_KEY=sk-xxxx" > .env

# 2. 評価を実行（ランダムモード推奨）
pnpm tsx scripts/evaluation/run.ts --version v6 --random

# 3. 結果を確認
cat docs/evaluation/results/summary_v6_*.json
```

### 詳細

- **実行ガイド**: [docs/evaluation/README.md](docs/evaluation/README.md)
- **評価結果**: [docs/evaluation/RESULTS.md](docs/evaluation/RESULTS.md)
- **推奨バージョン**: v6 (精度: 84%, F1 Score: 60%)

## 技術スタック

### Webアプリ

- **フレームワーク**: Next.js 15 (App Router)
- **言語**: TypeScript
- **スタイリング**: Tailwind CSS
- **データベース**: Supabase
- **デプロイ**: Vercel

### 評価システム

- **言語**: TypeScript
- **AI**: OpenAI GPT-4o-mini
- **データ**: CSV (人間が判定したラベル付きデータ)
