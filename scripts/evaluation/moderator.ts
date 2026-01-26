// OpenAI APIを使った判定ロジック

import OpenAI from 'openai';
import { ModerationResult, PromptConfig } from './types';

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

  async moderate(content: string): Promise<ModerationResult | null> {
    try {
      const systemPrompt = this.promptConfig.systemPrompt.replace(
        '{{content}}',
        content
      );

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
      console.error('Moderation API error:', error);
      return null;
    }
  }
}
