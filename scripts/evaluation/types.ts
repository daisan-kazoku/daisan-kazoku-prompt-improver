// 評価システムの型定義

// v1/v2 用の旧フォーマット
export type ModerationResultV1 = {
  physicalAbuse: boolean;
  psychologicalAbuse: boolean;
  sexualAbuse: boolean;
  relatedToFamily: boolean;
  replying: boolean;
  slandering: boolean;
  selfHarmInstructions: boolean;
  selfHarmEncouragement: boolean;
};

// v3 用の新フォーマット（人間のカテゴリに合わせた）
export type ModerationResultV3 = {
  replying: boolean;
  suicideExpression: boolean;
  suicideNotice: boolean;
  offTopic: boolean;
  voting: boolean;
  sexual: boolean;
  anti: boolean;
  trollWarning: boolean;
  personalInfo: boolean;
  other: boolean;
  typoRepeat: boolean;
};

// 汎用型（どのバージョンでも使える）
export type ModerationResult = Record<string, boolean>;

export type HumanJudgment = {
  hasIssue: boolean;
  category: string;
};

export type PostData = {
  id: string;
  nickname: string;
  content: string;
  createdAt: string;
  judgment: HumanJudgment;
};

export type EvaluationResult = {
  postId: string;
  content: string;
  humanJudgment: HumanJudgment;
  aiResult: ModerationResult;
  aiHasIssue: boolean;
  match: boolean;
};

export type EvaluationSummary = {
  promptVersion: string;
  model: string;
  totalPosts: number;
  evaluated: number;
  // hasIssue の比較
  hasIssueAccuracy: number;
  truePositives: number; // AI: hasIssue=true, Human: hasIssue=true
  trueNegatives: number; // AI: hasIssue=false, Human: hasIssue=false
  falsePositives: number; // AI: hasIssue=true, Human: hasIssue=false
  falseNegatives: number; // AI: hasIssue=false, Human: hasIssue=true
  precision: number;
  recall: number;
  f1Score: number;
  // カテゴリ別の詳細
  categoryBreakdown: Record<
    string,
    {
      total: number;
      detected: number;
      detectionRate: number;
    }
  >;
  // AIが検出したフラグの内訳
  aiFlags: Record<string, number>;
  timestamp: string;
};

// JSON Schemaのプロパティ定義
export type JsonSchemaProperty = {
  type: 'boolean' | 'string' | 'number';
};

export type PromptConfig = {
  version: string;
  systemPrompt: string;
  model: string;
  // スキーマ定義（フラグ名のリスト）
  flags: string[];
  // hasIssueを判定するためのフラグ（指定がなければ全フラグ）
  hasIssueFlags?: string[];
};
