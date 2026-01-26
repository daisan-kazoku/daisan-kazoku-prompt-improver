#!/usr/bin/env tsx
/**
 * 評価スクリプト実行
 *
 * 使い方:
 *   # デフォルト（100件）で評価
 *   pnpm tsx scripts/evaluation/run.ts
 *
 *   # 全件評価
 *   pnpm tsx scripts/evaluation/run.ts --all
 *
 *   # 件数を指定して評価
 *   pnpm tsx scripts/evaluation/run.ts --limit 50
 *
 *   # 別のプロンプトバージョンで評価
 *   pnpm tsx scripts/evaluation/run.ts --version v2
 *
 *   # 中断した評価を再開
 *   pnpm tsx scripts/evaluation/run.ts --resume
 *
 * 環境変数:
 *   .env ファイルに OPENAI_API_KEY を設定してください
 */

import 'dotenv/config';
import { config } from './config';
import { runEvaluation } from './evaluator';
import { DEFAULT_PROMPT_VERSION, prompts } from './prompts';

async function main() {
  // コマンドライン引数をパース
  const args = process.argv.slice(2);
  const options: {
    version: string;
    limit?: number;
    all: boolean;
    resume: boolean;
    help: boolean;
  } = {
    version: DEFAULT_PROMPT_VERSION,
    all: false,
    resume: false,
    help: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--version' || arg === '-v') {
      options.version = args[++i];
    } else if (arg === '--limit' || arg === '-l') {
      options.limit = parseInt(args[++i], 10);
    } else if (arg === '--all' || arg === '-a') {
      options.all = true;
    } else if (arg === '--resume' || arg === '-r') {
      options.resume = true;
    } else if (arg === '--help' || arg === '-h') {
      options.help = true;
    }
  }

  if (options.help) {
    console.log(`
評価スクリプト - gedokunモデレーションプロンプトの精度を検証します

使い方:
  pnpm tsx scripts/evaluation/run.ts [オプション]

オプション:
  --version, -v <version>  プロンプトバージョン (デフォルト: ${DEFAULT_PROMPT_VERSION})
  --limit, -l <number>     評価する投稿数を指定 (デフォルト: ${config.defaultLimit})
  --all, -a                全件評価（rate limit注意）
  --resume, -r             中断した評価を再開
  --help, -h               ヘルプを表示

利用可能なプロンプトバージョン:
${Object.keys(prompts)
  .map((v) => `  - ${v}`)
  .join('\n')}

環境変数:
  OPENAI_API_KEY           OpenAI APIキー（.envファイルに設定）
`);
    process.exit(0);
  }

  // APIキーの確認
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    console.error('エラー: OPENAI_API_KEY が設定されていません');
    console.error('.env ファイルに OPENAI_API_KEY=xxx を追加してください');
    process.exit(1);
  }

  // プロンプトバージョンの確認
  if (!prompts[options.version]) {
    console.error(
      `エラー: 不明なプロンプトバージョン "${options.version}"`
    );
    console.error(
      `利用可能なバージョン: ${Object.keys(prompts).join(', ')}`
    );
    process.exit(1);
  }

  // 件数制限を決定（--all なら無制限、--limit 指定があればその値、なければデフォルト）
  const limit = options.all ? undefined : (options.limit ?? config.defaultLimit);

  try {
    await runEvaluation(apiKey, options.version, {
      limit,
      resume: options.resume,
    });
  } catch (error) {
    console.error('評価中にエラーが発生しました:', error);
    process.exit(1);
  }
}

main();
