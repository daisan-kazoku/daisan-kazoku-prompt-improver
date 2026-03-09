# 評価用データ

このディレクトリには、プロンプト評価システムで使用する入力データが含まれています。

## gedokun_posts_with_judgment.csv

人間が判定したラベル付き投稿データ。評価システムの正解データとして使用されます。

### カラム構成

- `id`: 投稿ID
- `nickname`: ニックネーム
- `content`: 投稿内容
- `createdAt`: 投稿日時
- `hasIssue`: 問題があるか（true/false）
- `category`: カテゴリ（replying, suicideExpression, sexual, offTopic, etc.）
- `judgedAt`: 判定日時

### データ件数

1176件（2026-03-09時点）

### データの更新

新しいラベル付きデータを追加する場合は、このCSVファイルに追記してください。
評価システムは自動的に更新されたデータを読み込みます。

### 使用方法

評価スクリプト（`scripts/evaluation/run.ts`）が自動的にこのファイルを読み込みます。
パスは `config.ts` で設定されています。

```typescript
// config.ts
export const config = {
  inputCsvPath: 'scripts/evaluation/data/gedokun_posts_with_judgment.csv',
  // ...
};
```
