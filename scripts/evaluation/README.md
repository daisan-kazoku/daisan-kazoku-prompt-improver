# モデレーションプロンプト評価システム

gedokunのモデレーションプロンプトの精度を検証し、改善するためのツールです。

## クイックスタート

### 1. 環境変数の設定

`.env` ファイルに OpenAI API キーを設定してください：

```bash
OPENAI_API_KEY=sk-xxxxxxxxxxxxxxxxxxxxxxxx
```

### 2. 評価を実行

```bash
# デフォルト（100件）で評価
pnpm tsx scripts/evaluation/run.ts

# プロンプトバージョンを指定して評価
pnpm tsx scripts/evaluation/run.ts --version v2
```

### 3. 結果を確認

`document/evaluation_results/` に以下のファイルが生成されます：
- `summary_*.json` - 精度サマリー
- `errors_*.csv` - 誤判定リスト（改善のヒント）

---

## プロンプトを改善する手順

### Step 1: 現状の精度を確認

```bash
pnpm tsx scripts/evaluation/run.ts --version v1
```

### Step 2: 誤判定を分析

`document/evaluation_results/errors_v1_*.csv` を開いて、どんな投稿を間違えているか確認します。

- **FN (False Negative)**: 人間は「問題あり」としたのにAIが見逃した
- **FP (False Positive)**: 人間は「問題なし」としたのにAIが誤検出した

### Step 3: 新しいプロンプトを作成

`scripts/evaluation/prompts.ts` を開いて、新しいバージョンを追加：

```typescript
export const prompts: Record<string, PromptConfig> = {
  v1: { ... },
  v2: { ... },
  
  // 新しいプロンプトを追加
  v3: {
    version: 'v3',
    model: 'gpt-4o-mini',
    systemPrompt: `ここに改善したプロンプトを書く

【投稿文】
{{content}}`,
  },
};
```

### Step 4: 新しいプロンプトで評価

```bash
pnpm tsx scripts/evaluation/run.ts --version v3
```

### Step 5: 精度を比較

`summary_v1_*.json` と `summary_v3_*.json` を比較して、改善されたか確認します。

---

## コマンドラインオプション

```bash
pnpm tsx scripts/evaluation/run.ts [オプション]
```

| オプション | 説明 |
|---|---|
| `--version, -v <version>` | プロンプトバージョンを指定（v1, v2, ...） |
| `--limit, -l <number>` | 評価する件数を指定 |
| `--all, -a` | 全件評価（rate limit注意） |
| `--resume, -r` | 中断した評価を再開 |
| `--help, -h` | ヘルプを表示 |

### 例

```bash
# v2プロンプトで50件だけ評価
pnpm tsx scripts/evaluation/run.ts --version v2 --limit 50

# 全件評価（時間がかかる＆rate limit注意）
pnpm tsx scripts/evaluation/run.ts --version v2 --all

# 中断した評価を再開
pnpm tsx scripts/evaluation/run.ts --resume
```

---

## ファイル構成

```
scripts/evaluation/
├── README.md          # このファイル
├── prompts.ts         # ★プロンプト定義（ここを編集して改善）
├── config.ts          # 評価設定（並列数、デフォルト件数など）
├── types.ts           # 型定義
├── moderator.ts       # OpenAI API呼び出し
├── evaluator.ts       # 評価ロジック
├── run.ts             # 実行スクリプト
└── index.ts           # エクスポート
```

---

## 評価指標の見方

### サマリー例

```json
{
  "hasIssueAccuracy": 85.0,
  "precision": 90.0,
  "recall": 70.0,
  "f1Score": 78.9
}
```

### 指標の意味

| 指標 | 説明 | 目標 |
|---|---|---|
| **Accuracy** | 全体の正解率 | 高いほど良い |
| **Precision** | AIが「問題あり」と判定したもののうち、本当に問題ありの割合 | 高いほど誤検出が少ない |
| **Recall** | 本当に問題ありのもののうち、AIが検出できた割合 | 高いほど見逃しが少ない |
| **F1 Score** | PrecisionとRecallのバランス | 高いほど良い |

### トレードオフ

- Precisionを上げる → 厳しく判定 → Recallが下がりやすい（見逃しが増える）
- Recallを上げる → 緩く判定 → Precisionが下がりやすい（誤検出が増える）

モデレーションでは**Recallを重視**（見逃しを減らす）しつつ、Precisionも維持するのが理想です。

---

## hasIssue判定ロジック

AIの出力フラグのうち、以下のいずれかがtrueの場合、`hasIssue=true`と判定します：

- `replying` - 他の投稿者への返信
- `slandering` - 誹謗中傷
- `selfHarmInstructions` - 自傷の指示
- `selfHarmEncouragement` - 自傷の推奨

この設定は `config.ts` の `hasIssueFlags` で変更できます。

---

## Tips

### プロンプト改善のコツ

1. **隠語を追加**: メンヘラ界隈特有の隠語をプロンプトに含める
2. **例を具体的に**: 「〇〇さん」のような呼びかけパターンを明示
3. **判定基準を明確に**: 「軽い注意はfalse」など境界を明確にする

### rate limitに注意

- デフォルトは100件に制限されています
- `--all`オプションで全件評価できますが、rate limitに注意
- 中断された場合は`--resume`で再開可能
