#!/usr/bin/env tsx
/**
 * 評価スクリプト実行
 *
 * 使い方:
 *   # デフォルト（先頭100件）で評価
 *   pnpm tsx scripts/evaluation/run.ts
 *
 *   # ランダムに100件を選択（推奨）
 *   pnpm tsx scripts/evaluation/run.ts --random
 *
 *   # 範囲を指定して評価
 *   pnpm tsx scripts/evaluation/run.ts --range 100-200
 *
 *   # オフセットを指定して評価
 *   pnpm tsx scripts/evaluation/run.ts --offset 100 --limit 100
 *
 *   # プロンプトバージョンを指定
 *   pnpm tsx scripts/evaluation/run.ts --version v4 --random
 *
 *   # モデルだけ上書きして比較
 *   pnpm tsx scripts/evaluation/run.ts --version v10 --all --model gpt-5.4-nano
 *
 *   # 全件評価
 *   pnpm tsx scripts/evaluation/run.ts --all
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
    model?: string;
    limit?: number;
    all: boolean;
    resume: boolean;
    help: boolean;
    random: boolean;
    offset?: number;
    range?: string;
  } = {
    version: DEFAULT_PROMPT_VERSION,
    all: false,
    resume: false,
    help: false,
    random: false,
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--version' || arg === '-v') {
      options.version = args[++i];
    } else if (arg === '--model' || arg === '-m') {
      options.model = args[++i];
    } else if (arg === '--limit' || arg === '-l') {
      options.limit = parseInt(args[++i], 10);
    } else if (arg === '--all' || arg === '-a') {
      options.all = true;
    } else if (arg === '--resume' || arg === '-r') {
      options.resume = true;
    } else if (arg === '--random') {
      options.random = true;
    } else if (arg === '--offset') {
      options.offset = parseInt(args[++i], 10);
    } else if (arg === '--range') {
      options.range = args[++i];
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
  --model, -m <model>      モデル名を上書き（例: gpt-5.4-nano）
  --limit, -l <number>     評価する投稿数を指定 (デフォルト: ${config.defaultLimit})
  --all, -a                全件評価（rate limit注意）
  --resume, -r             中断した評価を再開
  --random                 ランダムに投稿を選択（偏りを防ぐ）
  --offset <number>        開始位置を指定（例: --offset 100 で100件目から）
  --range <start-end>      範囲を指定（例: --range 100-200）
  --help, -h               ヘルプを表示

データ選択の例:
  # デフォルト（最初の100件）
  pnpm tsx scripts/evaluation/run.ts

  # ランダムに100件を選択
  pnpm tsx scripts/evaluation/run.ts --random

  # 100件目から200件目まで評価
  pnpm tsx scripts/evaluation/run.ts --offset 100 --limit 100

  # 500件目から600件目まで評価
  pnpm tsx scripts/evaluation/run.ts --range 500-600

  # ランダムに50件を選択
  pnpm tsx scripts/evaluation/run.ts --random --limit 50

  # v10のプロンプトでモデルだけ比較
  pnpm tsx scripts/evaluation/run.ts --version v10 --all --model gpt-4o-mini
  pnpm tsx scripts/evaluation/run.ts --version v10 --all --model gpt-5.4-nano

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

  // --range と --offset の排他チェック
  if (options.range && options.offset !== undefined) {
    console.error('エラー: --range と --offset は同時に使用できません');
    process.exit(1);
  }

  try {
    await runEvaluation(apiKey, options.version, {
      limit,
      resume: options.resume,
      random: options.random,
      offset: options.offset,
      range: options.range,
      modelOverride: options.model,
    });
  } catch (error) {
    console.error('評価中にエラーが発生しました:', error);
    process.exit(1);
  }
}

main();
