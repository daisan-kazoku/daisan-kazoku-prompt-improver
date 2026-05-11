// OpenAI APIを使った判定ロジック

import OpenAI from 'openai';
import { ModerationResult, PromptConfig } from './types';

// "1s", "200ms", "1m30s" のようなduration文字列をミリ秒に変換
function parseDurationMs(duration: string): number {
  let ms = 0;
  const minutes = duration.match(/(\d+)m/);
  const seconds = duration.match(/(\d+(?:\.\d+)?)s/);
  const milliseconds = duration.match(/(\d+)ms/);
  if (minutes) ms += parseInt(minutes[1], 10) * 60 * 1000;
  if (seconds) ms += parseFloat(seconds[1]) * 1000;
  if (milliseconds) ms += parseInt(milliseconds[1], 10);
  return ms || 1000;
}

// フラグリストからJSON Schemaを動的に生成
function buildJsonSchema(flags: string[]) {
  const properties: Record<string, { type: string }> = {};
  for (const flag of flags) {
    properties[flag] = { type: 'boolean' };
  }

  return {
    type: 'object',
    properties,
    required: flags,
    additionalProperties: false,
  };
}

// 結果を検証
function validateResult(
  data: unknown,
  flags: string[]
): ModerationResult | null {
  if (typeof data !== 'object' || data === null) {
    return null;
  }

  const result: ModerationResult = {};
  for (const flag of flags) {
    const value = (data as Record<string, unknown>)[flag];
    if (typeof value !== 'boolean') {
      return null;
    }
    result[flag] = value;
  }

  return result;
}

export class Moderator {
  private openai: OpenAI;
  private promptConfig: PromptConfig;
  private jsonSchema: ReturnType<typeof buildJsonSchema>;

  constructor(apiKey: string, promptConfig: PromptConfig) {
    this.openai = new OpenAI({ apiKey });
    this.promptConfig = promptConfig;
    this.jsonSchema = buildJsonSchema(promptConfig.flags);
  }

  async moderate(content: string, maxRetries = 5): Promise<ModerationResult | null> {
    const systemPrompt = this.promptConfig.systemPrompt.replace(
      '{{content}}',
      content
    );

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await this.openai.chat.completions.create({
          model: this.promptConfig.model,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'moderation_result',
              strict: true,
              schema: this.jsonSchema,
            },
          },
          messages: [
            {
              role: 'system',
              content: systemPrompt,
            },
          ],
        });

        const messageContent = response.choices[0]?.message.content;
        if (!messageContent) {
          return null;
        }

        const parsed = JSON.parse(messageContent);
        const result = validateResult(parsed, this.promptConfig.flags);

        if (!result) {
          console.error('Failed to validate moderation result');
          return null;
        }

        return result;
      } catch (error) {
        if (error instanceof OpenAI.RateLimitError && attempt < maxRetries) {
          const resetRequests = error.headers?.get('x-ratelimit-reset-requests') ?? undefined;
          const resetTokens = error.headers?.get('x-ratelimit-reset-tokens') ?? undefined;
          const resetDuration = resetRequests ?? resetTokens;

          const baseWaitMs = resetDuration
            ? parseDurationMs(resetDuration)
            : Math.pow(2, attempt) * 1000;
          const waitMs = Math.min(baseWaitMs, 60_000) + Math.random() * 1000; // 最大60秒 + ジッター(0〜1s)

          console.warn(`\nRate limit (429). Waiting ${(waitMs / 1000).toFixed(1)}s before retry (${attempt + 1}/${maxRetries})...`);
          await new Promise((resolve) => setTimeout(resolve, waitMs));
          continue;
        }

        console.error('Moderation API error:', error);
        return null;
      }
    }

    return null;
  }
}
