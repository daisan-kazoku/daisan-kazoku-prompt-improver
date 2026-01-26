// 評価設定

export const config = {
  // OpenAI API呼び出しの間隔（ミリ秒）- レート制限対策
  apiDelayMs: 50,

  // 並列実行数
  concurrency: 10,

  // デフォルトの評価件数（rate limit対策）
  defaultLimit: 100,

  // 評価対象のCSVファイルパス
  inputCsvPath: 'document/gedokun_posts_with_judgment.csv',

  // 結果を保存するディレクトリ
  outputDir: 'document/evaluation_results',

  // 途中経過を保存するファイル（中断・再開対応）
  checkpointFile: 'document/evaluation_results/checkpoint.json',
};
