# Data Swipe

Next.js + TypeScript + Supabase で構築された Web アプリケーション

## セットアップ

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

## 技術スタック

- **フレームワーク**: Next.js 15 (App Router)
- **言語**: TypeScript
- **スタイリング**: Tailwind CSS
- **データベース**: Supabase
- **デプロイ**: Vercel
