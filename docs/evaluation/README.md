# モデレーションプロンプト評価システム

AIモデレーション（OpenAI GPT-4o-mini）の精度を測定・改善するためのシステムです。
人間が判定した投稿データとAIの判定を比較し、プロンプトの精度を評価します。

## プロンプトバージョンについて

- **v1, v2**: レガシーフラグ（8種類）を使用
- **v3以降**: デフォルトフラグ（11種類、人間のカテゴリに合わせた）を使用
  - v3: ベースライン
  - v4: v3をベースに、v2の誤判定パターンを改善（**推奨**）

詳細な評価結果は [RESULTS.md](./RESULTS.md) を参照してください。

## ファイル構成

### 入力データ

- `scripts/evaluation/data/gedokun_posts_with_judgment.csv`: 人間が判定したラベル付き投稿データ
  - columns: id, nickname, content, createdAt, hasIssue, category, judgedAt

### 評価システム

- `scripts/evaluation/run.ts`: 評価実行スクリプト
- `scripts/evaluation/evaluator.ts`: 評価ロジック
- `scripts/evaluation/prompts.ts`: プロンプトバージョン管理
- `scripts/evaluation/config.ts`: 設定（並列数、API遅延など）
- `scripts/evaluation/moderator.ts`: OpenAI API呼び出し

### 出力ファイル（`docs/evaluation/results/`）

- `evaluation_v{N}_YYYY-MM-DDTHH-mm-ss-SSSZ.json`: 詳細な評価結果
- `summary_v{N}_YYYY-MM-DDTHH-mm-ss-SSSZ.json`: サマリー（混同行列、精度指標）
- `errors_v{N}_YYYY-MM-DDTHH-mm-ss-SSSZ.csv`: 誤判定リスト（分析用）
- `checkpoint.json`: 処理の途中経過（再開用）

## 評価の実行方法

### 環境設定

```bash
# 環境変数の設定（初回のみ）
echo "OPENAI_API_KEY=sk-xxxx" > .env
```

### 基本的な使い方

```bash
# デフォルト（先頭から100件）で評価
pnpm tsx scripts/evaluation/run.ts

# プロンプトバージョンを指定
pnpm tsx scripts/evaluation/run.ts --version v4

# 件数を指定して評価
pnpm tsx scripts/evaluation/run.ts --limit 50

# 全件評価（レート制限に注意）
pnpm tsx scripts/evaluation/run.ts --all

# 中断した評価を再開
pnpm tsx scripts/evaluation/run.ts --resume
```

### データ選択モード

常に同じデータセットで評価すると偏りが出るため、以下のモードが利用可能です：

#### ランダムモード（推奨）

データセットからランダムに投稿を選択します。多様なデータで評価できるため、偏りを防げます。

```bash
# ランダムに100件を選択
pnpm tsx scripts/evaluation/run.ts --random

# ランダムに50件を選択
pnpm tsx scripts/evaluation/run.ts --random --limit 50

# v4でランダムに100件を評価
pnpm tsx scripts/evaluation/run.ts --version v4 --random
```

#### 範囲指定モード

特定の範囲の投稿を評価します。データセットの特定部分を集中的に評価したい場合に便利です。

```bash
# 100件目から200件目まで評価
pnpm tsx scripts/evaluation/run.ts --range 100-200

# 500件目から600件目まで評価
pnpm tsx scripts/evaluation/run.ts --range 500-600
```

#### オフセットモード

開始位置を指定して評価します。

```bash
# 100件目から100件評価（100-200件目）
pnpm tsx scripts/evaluation/run.ts --offset 100 --limit 100

# 500件目から残り全件評価
pnpm tsx scripts/evaluation/run.ts --offset 500 --all
```

### 推奨される評価方法

1. **初期評価**: デフォルト（先頭100件）で素早く確認
2. **詳細評価**: ランダムモードで複数回評価し、平均的な精度を測定
3. **偏り確認**: 範囲を変えて評価し、データセット全体での一貫性を確認

```bash
# 推奨フロー
# 1. 先頭100件で素早く確認
pnpm tsx scripts/evaluation/run.ts --version v4

# 2. ランダム100件で3回評価
pnpm tsx scripts/evaluation/run.ts --version v4 --random
pnpm tsx scripts/evaluation/run.ts --version v4 --random
pnpm tsx scripts/evaluation/run.ts --version v4 --random

# 3. 異なる範囲で確認
pnpm tsx scripts/evaluation/run.ts --version v4 --range 0-100
pnpm tsx scripts/evaluation/run.ts --version v4 --range 500-600
pnpm tsx scripts/evaluation/run.ts --version v4 --range 1000-1100
```

### ヘルプの表示

```bash
pnpm tsx scripts/evaluation/run.ts --help
```

### 実行の流れ

1. `scripts/evaluation/data/gedokun_posts_with_judgment.csv` から投稿データを読み込む
2. 各投稿に対してOpenAI APIでモデレーション判定を実行（並列: 10件）
3. 人間の判定とAIの判定を比較
4. 100件ごとにcheckpoint.jsonを保存（中断・再開対応）
5. 完了後、評価結果を3つのファイルに保存

## 結果の見方

### summary_*.json の主要指標

```json
{
  "promptVersion": "v4",
  "totalPosts": 100,
  "hasIssueAccuracy": 95,      // 全体精度（95%）
  "truePositives": 94,          // 正しく検知（TP）
  "trueNegatives": 1,           // 正しく非検知（TN）
  "falsePositives": 4,          // 誤検知（FP: 問題ないのに問題ありと判定）
  "falseNegatives": 1,          // 見逃し（FN: 問題あるのに問題なしと判定）
  "precision": 95.9,            // 適合率 = TP/(TP+FP) - 検知したもののうち正解の割合
  "recall": 98.9,               // 再現率 = TP/(TP+FN) - 問題ある投稿のうち検知できた割合
  "f1Score": 97.4,              // F1スコア = 2*P*R/(P+R) - 精度とリコールの調和平均
  "categoryBreakdown": {...},   // カテゴリ別の検出率
  "aiFlags": {...}              // AIが検出したフラグの集計
}
```

### errors_*.csv の使い方

誤判定のみを抽出したCSVファイル。分析の起点になる重要なファイルです。

| type                | 意味   | 対策の方向性                                             |
| ------------------- | ------ | -------------------------------------------------------- |
| FP (False Positive) | 誤検知 | プロンプトが過剰に反応している。条件を厳しくする         |
| FN (False Negative) | 見逃し | プロンプトが検知できていない。条件を広げる or 例示を追加 |

**columns:**

- type: FP or FN
- id: 投稿ID
- content: 投稿内容
- humanHasIssue: 人間の判定（true/false）
- humanCategory: 人間が付けたカテゴリ
- aiHasIssue: AIの判定（true/false）
- aiFlags: AIが検出したフラグ（`;`区切り）

## 精度向上のための分析フロー

### Step 1: errors_*.csv を分析する

最新の評価結果の`errors_*.csv`を開き、誤判定のパターンを分析します。

#### 分析観点

1. **False Positive（誤検知）の分析**
   - どのフラグが過剰に反応しているか？
   - 隠語の誤解釈はないか？
   - 文脈を理解できていないケースは？

2. **False Negative（見逃し）の分析**
   - どのカテゴリの見逃しが多いか？
   - 隠語や表現のバリエーションに対応できていないか？
   - プロンプトに例示が足りない表現は？

### Step 2: プロンプトを改善する

`scripts/evaluation/prompts.ts` に新しいバージョンを追加します。

#### 改善の方針

1. **誤検知（FP）を減らす**
   - 条件をより明確にする
   - 除外条件を強調する
   - 文脈判断の基準を追加

2. **見逃し（FN）を減らす**
   - 隠語リストを拡充
   - 検出パターンの例示を追加
   - カテゴリ定義を明確化

3. **トレードオフに注意**
   - FPを減らすとFNが増えることがある（逆も然り）
   - Precision（精度）とRecall（再現率）のバランスを見る
   - F1スコアで総合的に判断

#### プロンプト改善の例

```typescript
// prompts.ts に追加
export const prompts: Record<string, PromptConfig> = {
  // ... v1, v2, v3

  v5: {
    version: 'v5',
    model: 'gpt-4o-mini',
    flags: DEFAULT_FLAGS,
    hasIssueFlags: DEFAULT_FLAGS,
    systemPrompt: `
      // 改善内容:
      // 1. v4のエラー分析に基づいた改善
      // 2. 新しい隠語の追加
      // 3. 判定基準の明確化
      ...
    `,
  },
};
```

### Step 3: 再評価する

新しいプロンプトバージョンで評価を実行します。

```bash
# 新バージョンで評価
pnpm tsx scripts/evaluation/run.ts --version v5
```

### Step 4: 結果を比較する

複数バージョンのsummary_*.jsonを比較し、改善効果を確認します。

#### 比較観点

| 指標                 | 重視するケース                         |
| -------------------- | -------------------------------------- |
| **Precision**        | 誤検知を減らしたい（ユーザー体験優先） |
| **Recall**           | 見逃しを減らしたい（安全性優先）       |
| **F1 Score**         | バランスを重視                         |
| **Category別検出率** | 特定カテゴリの精度を上げたい           |

### Step 5: エラー分析を繰り返す

改善したバージョンでも残っているエラーを分析し、さらなる改善を行います。

## よくある改善パターン

### パターン1: 隠語の追加

- **症状**: 特定の表現が検出されない（FN）
- **対策**: プロンプトの隠語リストに追加
- **例**: v2で「節句」が未定義 → v3で追加

### パターン2: 文脈判断の強化

- **症状**: 同じ単語でも文脈によって判定が変わるべきなのに一律判定される
- **対策**: 条件分岐を明確にする
- **例**: 「自分の自傷 vs 他人への推奨」の区別

### パターン3: カテゴリ定義の見直し

- **症状**: カテゴリの検出率が極端に低い or 高い
- **対策**: カテゴリ定義を見直す、フラグを再設計
- **例**: v1/v2の複雑なフラグ → v3で人間のカテゴリに合わせた

### パターン4: モデルの変更

- **症状**: プロンプト改善だけでは限界がある
- **対策**: より高性能なモデルに変更（gpt-4o-mini → gpt-4o）
- **注意**: コストが増加する

## Tips

### 評価データの質

人間の判定（`gedokun_posts_with_judgment.csv`）の質が評価の精度に直結します。
定期的に人間の判定基準を見直し、一貫性を保つことが重要です。

### チェックポイントの活用

評価中にエラーで中断しても `--resume` で再開できます。
長時間の評価（全件など）では必須機能です。

### レート制限

- OpenAI APIのレート制限に注意
- `config.ts` の `apiDelayMs` と `concurrency` で調整
- エラーが出る場合は並列数を減らす

### コスト管理

- gpt-4o-miniは安価ですが、全件評価を繰り返すとコストがかかります
- 開発中は `--limit 50` などで件数を絞る
- 確信が持てたら `--all` で全件評価

## まとめ

精度向上のサイクル:

```
1. 評価実行
   ↓
2. errors.csvを分析
   ↓
3. 問題パターンを特定
   ↓
4. プロンプト改善
   ↓
5. 再評価
   ↓
6. 結果比較
   ↓
(繰り返し)
```

このサイクルを回すことで、継続的にモデレーション精度を向上させることができます。
