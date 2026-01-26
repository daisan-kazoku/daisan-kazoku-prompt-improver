// 評価ロジック

import * as fs from 'fs';
import * as path from 'path';
import { config } from './config';
import { Moderator } from './moderator';
import { prompts } from './prompts';
import {
  EvaluationResult,
  EvaluationSummary,
  HumanJudgment,
  ModerationResult,
  PostData,
} from './types';

// CSVパーサー
function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"') {
      const next = line[i + 1];
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current);

  return fields.map((f) => f.replace(/^"|"$/g, ''));
}

// CSVファイルを読み込んでPostDataの配列を返す
export function loadPostsFromCsv(csvPath: string): PostData[] {
  const absolutePath = path.isAbsolute(csvPath)
    ? csvPath
    : path.join(process.cwd(), csvPath);

  const raw = fs.readFileSync(absolutePath, 'utf8');
  const lines = raw.split(/\r?\n/).filter((line) => line.trim().length > 0);

  // ヘッダーをスキップ
  const dataLines = lines.slice(1);

  return dataLines.map((line) => {
    const fields = parseCsvLine(line);
    // CSV columns: id, nickname, content, createdAt, hasIssue, category, judgedAt
    return {
      id: fields[0],
      nickname: fields[1],
      content: fields[2],
      createdAt: fields[3],
      judgment: {
        hasIssue: fields[4] === 'true',
        category: fields[5] || '',
      },
    };
  });
}

// AIの結果からhasIssueを判定
export function determineAiHasIssue(
  result: ModerationResult,
  hasIssueFlags: string[]
): boolean {
  return hasIssueFlags.some((flag) => result[flag]);
}

// 評価サマリーを計算
export function calculateSummary(
  results: EvaluationResult[],
  promptVersion: string,
  flags: string[]
): EvaluationSummary {
  let truePositives = 0;
  let trueNegatives = 0;
  let falsePositives = 0;
  let falseNegatives = 0;

  const categoryBreakdown: EvaluationSummary['categoryBreakdown'] = {};

  // フラグリストから動的に初期化
  const aiFlags: EvaluationSummary['aiFlags'] = {};
  for (const flag of flags) {
    aiFlags[flag] = 0;
  }

  for (const result of results) {
    const humanHasIssue = result.humanJudgment.hasIssue;
    const aiHasIssue = result.aiHasIssue;

    if (humanHasIssue && aiHasIssue) {
      truePositives++;
    } else if (!humanHasIssue && !aiHasIssue) {
      trueNegatives++;
    } else if (!humanHasIssue && aiHasIssue) {
      falsePositives++;
    } else {
      falseNegatives++;
    }

    // カテゴリ別の集計
    const category = result.humanJudgment.category || 'none';
    if (!categoryBreakdown[category]) {
      categoryBreakdown[category] = { total: 0, detected: 0, detectionRate: 0 };
    }
    categoryBreakdown[category].total++;
    if (aiHasIssue) {
      categoryBreakdown[category].detected++;
    }

    // AIフラグの集計
    for (const [key, value] of Object.entries(result.aiResult)) {
      if (value && key in aiFlags) {
        aiFlags[key]++;
      }
    }
  }

  // カテゴリ別の検出率を計算
  for (const category of Object.keys(categoryBreakdown)) {
    const data = categoryBreakdown[category];
    data.detectionRate =
      data.total > 0 ? Math.round((data.detected / data.total) * 1000) / 10 : 0;
  }

  const total = results.length;
  const precision =
    truePositives + falsePositives > 0
      ? truePositives / (truePositives + falsePositives)
      : 0;
  const recall =
    truePositives + falseNegatives > 0
      ? truePositives / (truePositives + falseNegatives)
      : 0;
  const f1Score =
    precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

  return {
    promptVersion,
    totalPosts: total,
    evaluated: total,
    hasIssueAccuracy:
      Math.round(((truePositives + trueNegatives) / total) * 1000) / 10,
    truePositives,
    trueNegatives,
    falsePositives,
    falseNegatives,
    precision: Math.round(precision * 1000) / 10,
    recall: Math.round(recall * 1000) / 10,
    f1Score: Math.round(f1Score * 1000) / 10,
    categoryBreakdown,
    aiFlags,
    timestamp: new Date().toISOString(),
  };
}

// チェックポイントの保存
export function saveCheckpoint(
  results: EvaluationResult[],
  processedIds: Set<string>
): void {
  const checkpointDir = path.dirname(
    path.join(process.cwd(), config.checkpointFile)
  );
  if (!fs.existsSync(checkpointDir)) {
    fs.mkdirSync(checkpointDir, { recursive: true });
  }

  fs.writeFileSync(
    path.join(process.cwd(), config.checkpointFile),
    JSON.stringify(
      {
        results,
        processedIds: Array.from(processedIds),
        savedAt: new Date().toISOString(),
      },
      null,
      2
    ),
    'utf8'
  );
}

// チェックポイントの読み込み
export function loadCheckpoint(): {
  results: EvaluationResult[];
  processedIds: Set<string>;
} | null {
  const checkpointPath = path.join(process.cwd(), config.checkpointFile);
  if (!fs.existsSync(checkpointPath)) {
    return null;
  }

  try {
    const data = JSON.parse(fs.readFileSync(checkpointPath, 'utf8'));
    return {
      results: data.results || [],
      processedIds: new Set(data.processedIds || []),
    };
  } catch {
    return null;
  }
}

// 結果をファイルに保存
export function saveResults(
  results: EvaluationResult[],
  summary: EvaluationSummary,
  promptVersion: string
): void {
  const outputDir = path.join(process.cwd(), config.outputDir);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  // 詳細結果をJSON形式で保存
  const detailPath = path.join(
    outputDir,
    `evaluation_${promptVersion}_${timestamp}.json`
  );
  fs.writeFileSync(
    detailPath,
    JSON.stringify({ summary, results }, null, 2),
    'utf8'
  );

  // サマリーを別ファイルでも保存
  const summaryPath = path.join(
    outputDir,
    `summary_${promptVersion}_${timestamp}.json`
  );
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');

  // 誤判定のリストをCSVで保存（分析用）
  const errorsCsvPath = path.join(
    outputDir,
    `errors_${promptVersion}_${timestamp}.csv`
  );
  const errorLines = [
    '"type","id","content","humanHasIssue","humanCategory","aiHasIssue","aiFlags"',
  ];

  for (const result of results) {
    if (result.match) continue;

    const type =
      result.humanJudgment.hasIssue && !result.aiHasIssue
        ? 'FN' // False Negative
        : 'FP'; // False Positive

    const aiFlags = Object.entries(result.aiResult)
      .filter(([, v]) => v)
      .map(([k]) => k)
      .join(';');

    const escapedContent = result.content
      .replace(/"/g, '""')
      .replace(/\n/g, '\\n');

    errorLines.push(
      `"${type}","${result.postId}","${escapedContent}","${result.humanJudgment.hasIssue}","${result.humanJudgment.category}","${result.aiHasIssue}","${aiFlags}"`
    );
  }

  fs.writeFileSync(errorsCsvPath, errorLines.join('\n'), 'utf8');

  console.log(`\n結果を保存しました:`);
  console.log(`  詳細: ${detailPath}`);
  console.log(`  サマリー: ${summaryPath}`);
  console.log(`  誤判定リスト: ${errorsCsvPath}`);
}

// 遅延関数
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// バッチを並列処理する関数
async function processBatch(
  batch: PostData[],
  moderator: Moderator,
  processedIds: Set<string>,
  hasIssueFlags: string[]
): Promise<EvaluationResult[]> {
  const tasks = batch.map(async (post) => {
    if (processedIds.has(post.id)) {
      return null;
    }

    const aiResult = await moderator.moderate(post.content);

    if (!aiResult) {
      return null;
    }

    const aiHasIssue = determineAiHasIssue(aiResult, hasIssueFlags);
    const match = post.judgment.hasIssue === aiHasIssue;

    return {
      postId: post.id,
      content: post.content,
      humanJudgment: post.judgment,
      aiResult,
      aiHasIssue,
      match,
    } as EvaluationResult;
  });

  const results = await Promise.all(tasks);
  return results.filter((r): r is EvaluationResult => r !== null);
}

// メイン評価関数
export async function runEvaluation(
  apiKey: string,
  promptVersion: string,
  options: {
    limit?: number;
    resume?: boolean;
  } = {}
): Promise<EvaluationSummary> {
  const promptConfig = prompts[promptVersion];
  if (!promptConfig) {
    throw new Error(`Unknown prompt version: ${promptVersion}`);
  }

  // hasIssueFlagsを取得（指定がなければ全フラグ）
  const hasIssueFlags = promptConfig.hasIssueFlags || promptConfig.flags;

  console.log(`\n=== 評価開始 ===`);
  console.log(`プロンプトバージョン: ${promptVersion}`);
  console.log(`モデル: ${promptConfig.model}`);
  console.log(`フラグ数: ${promptConfig.flags.length}`);
  console.log(`並列数: ${config.concurrency}`);

  // データ読み込み
  const posts = loadPostsFromCsv(config.inputCsvPath);
  console.log(`\n総投稿数: ${posts.length}`);

  // 評価対象を制限（オプション）
  const targetPosts = options.limit ? posts.slice(0, options.limit) : posts;
  console.log(`評価対象: ${targetPosts.length} 件`);

  // チェックポイントから再開
  let results: EvaluationResult[] = [];
  let processedIds = new Set<string>();

  if (options.resume) {
    const checkpoint = loadCheckpoint();
    if (checkpoint) {
      results = checkpoint.results;
      processedIds = checkpoint.processedIds;
      console.log(`\nチェックポイントから再開: ${processedIds.size} 件処理済み`);
    }
  }

  // 未処理の投稿をフィルタリング
  const remainingPosts = targetPosts.filter((p) => !processedIds.has(p.id));
  console.log(`未処理: ${remainingPosts.length} 件`);

  // Moderatorインスタンス作成
  const moderator = new Moderator(apiKey, promptConfig);

  // バッチに分割して並列処理
  const batchSize = config.concurrency;
  const totalBatches = Math.ceil(remainingPosts.length / batchSize);
  let processedCount = 0;

  const startTime = Date.now();

  for (let i = 0; i < remainingPosts.length; i += batchSize) {
    const batch = remainingPosts.slice(i, i + batchSize);
    const batchNum = Math.floor(i / batchSize) + 1;

    const batchResults = await processBatch(batch, moderator, processedIds, hasIssueFlags);

    // 結果を追加
    for (const result of batchResults) {
      results.push(result);
      processedIds.add(result.postId);
    }

    processedCount += batchResults.length;

    // 進捗表示
    const elapsed = (Date.now() - startTime) / 1000;
    const rate = processedCount / elapsed;
    const remaining = remainingPosts.length - processedCount;
    const eta = remaining / rate;

    process.stdout.write(
      `\r[${batchNum}/${totalBatches}] 処理済み: ${processedCount}/${remainingPosts.length} (${rate.toFixed(1)}件/秒, 残り約${Math.ceil(eta)}秒)    `
    );

    // 定期的にチェックポイントを保存（100件ごと）
    if (results.length % 100 < batchSize) {
      saveCheckpoint(results, processedIds);
    }

    // レート制限対策（バッチ間のみ）
    if (i + batchSize < remainingPosts.length) {
      await delay(config.apiDelayMs);
    }
  }

  console.log(`\n\n評価完了: ${results.length} 件`);

  // サマリー計算
  const summary = calculateSummary(results, promptVersion, promptConfig.flags);

  // 結果表示
  console.log(`\n=== 評価結果 ===`);
  console.log(`hasIssue 判定精度: ${summary.hasIssueAccuracy}%`);
  console.log(`\n混同行列:`);
  console.log(`  True Positives (TP):  ${summary.truePositives}`);
  console.log(`  True Negatives (TN):  ${summary.trueNegatives}`);
  console.log(`  False Positives (FP): ${summary.falsePositives}`);
  console.log(`  False Negatives (FN): ${summary.falseNegatives}`);
  console.log(`\nPrecision: ${summary.precision}%`);
  console.log(`Recall:    ${summary.recall}%`);
  console.log(`F1 Score:  ${summary.f1Score}%`);

  console.log(`\nカテゴリ別検出率:`);
  const sortedCategories = Object.entries(summary.categoryBreakdown).sort(
    (a, b) => b[1].total - a[1].total
  );
  for (const [category, data] of sortedCategories) {
    const categoryName = category || '(なし)';
    console.log(
      `  ${categoryName}: ${data.detected}/${data.total} (${data.detectionRate}%)`
    );
  }

  console.log(`\nAIフラグの検出数:`);
  for (const [flag, count] of Object.entries(summary.aiFlags)) {
    if (count > 0) {
      console.log(`  ${flag}: ${count}`);
    }
  }

  // 結果を保存
  saveResults(results, summary, promptVersion);

  return summary;
}
