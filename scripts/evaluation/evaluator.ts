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

// CSVパーサー（複数行フィールド対応）
function parseCsv(csvContent: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < csvContent.length; i++) {
    const char = csvContent[i];
    const nextChar = csvContent[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        // エスケープされたダブルクォート
        currentField += '"';
        i++;
      } else {
        // クォートの開始/終了
        inQuotes = !inQuotes;
      }
    } else if (char === ',' && !inQuotes) {
      // フィールドの区切り
      currentRow.push(currentField);
      currentField = '';
    } else if ((char === '\n' || (char === '\r' && nextChar === '\n')) && !inQuotes) {
      // 行の終わり（クォート外の場合のみ）
      currentRow.push(currentField);
      if (currentRow.some((f) => f.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
      if (char === '\r') {
        i++; // \r\n の場合は \n もスキップ
      }
    } else if (char === '\r' && !inQuotes) {
      // \r のみの改行（クォート外の場合のみ）
      currentRow.push(currentField);
      if (currentRow.some((f) => f.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      // 通常の文字（改行もクォート内なら含める）
      currentField += char;
    }
  }

  // 最後のフィールド/行を追加
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    if (currentRow.some((f) => f.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

// CSVファイルを読み込んでPostDataの配列を返す
export function loadPostsFromCsv(csvPath: string): PostData[] {
  const absolutePath = path.isAbsolute(csvPath)
    ? csvPath
    : path.join(process.cwd(), csvPath);

  const raw = fs.readFileSync(absolutePath, 'utf8');
  const rows = parseCsv(raw);

  // ヘッダーをスキップ
  const dataRows = rows.slice(1);

  return dataRows.map((fields) => {
    // CSV columns: id, nickname, content, createdAt, hasIssue, category, judgedAt
    return {
      id: fields[0] || '',
      nickname: fields[1] || '',
      content: fields[2] || '',
      createdAt: fields[3] || '',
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
  model: string,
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
    model,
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
  promptVersion: string,
  model: string
): void {
  const outputDir = path.join(process.cwd(), config.outputDir);
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const modelSlug = model.replace(/[^a-zA-Z0-9._-]+/g, '-');

  // 詳細結果をJSON形式で保存
  const detailPath = path.join(
    outputDir,
    `evaluation_${promptVersion}_${modelSlug}_${timestamp}.json`
  );
  fs.writeFileSync(
    detailPath,
    JSON.stringify({ summary, results }, null, 2),
    'utf8'
  );

  // サマリーを別ファイルでも保存
  const summaryPath = path.join(
    outputDir,
    `summary_${promptVersion}_${modelSlug}_${timestamp}.json`
  );
  fs.writeFileSync(summaryPath, JSON.stringify(summary, null, 2), 'utf8');

  // 誤判定のリストをCSVで保存（分析用）
  const errorsCsvPath = path.join(
    outputDir,
    `errors_${promptVersion}_${modelSlug}_${timestamp}.csv`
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
    random?: boolean;
    offset?: number;
    range?: string;
    modelOverride?: string;
  } = {}
): Promise<EvaluationSummary> {
  const basePromptConfig = prompts[promptVersion];
  if (!basePromptConfig) {
    throw new Error(`Unknown prompt version: ${promptVersion}`);
  }
  const promptConfig = options.modelOverride
    ? { ...basePromptConfig, model: options.modelOverride }
    : basePromptConfig;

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

  // 評価対象を選択
  let targetPosts: PostData[];

  if (options.range) {
    // 範囲指定モード
    const [start, end] = options.range.split('-').map(n => parseInt(n, 10));
    if (isNaN(start) || isNaN(end) || start < 0 || end > posts.length || start >= end) {
      throw new Error(`不正な範囲: ${options.range} (有効範囲: 0-${posts.length})`);
    }
    targetPosts = posts.slice(start, end);
    console.log(`評価対象: ${start}件目〜${end}件目 (${targetPosts.length} 件)`);
  } else if (options.offset !== undefined) {
    // オフセット指定モード
    const start = options.offset;
    const end = options.limit ? start + options.limit : posts.length;
    if (start < 0 || start >= posts.length) {
      throw new Error(`不正なオフセット: ${start} (有効範囲: 0-${posts.length - 1})`);
    }
    targetPosts = posts.slice(start, end);
    console.log(`評価対象: ${start}件目から${targetPosts.length}件`);
  } else if (options.random) {
    // ランダムモード
    const count = options.limit || config.defaultLimit;
    if (count > posts.length) {
      throw new Error(`ランダム選択数が総投稿数を超えています: ${count} > ${posts.length}`);
    }
    // Fisher-Yatesシャッフルでランダムに選択
    const shuffled = [...posts];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    targetPosts = shuffled.slice(0, count);
    console.log(`評価対象: ランダムに${targetPosts.length}件を選択`);
  } else {
    // デフォルトモード（先頭から）
    targetPosts = options.limit ? posts.slice(0, options.limit) : posts;
    console.log(`評価対象: 先頭から${targetPosts.length}件`);
  }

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
  const summary = calculateSummary(
    results,
    promptVersion,
    promptConfig.model,
    promptConfig.flags
  );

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
  saveResults(results, summary, promptVersion, promptConfig.model);

  return summary;
}
