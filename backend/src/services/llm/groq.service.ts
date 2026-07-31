import Groq from 'groq-sdk';
import { appConfig } from '../../config/app.config';
import { GroqError } from '../../errors';
import { ILLMService } from '../../interfaces';
import logger from '../../logger';

/**
 * Groq LLM service — wraps the Groq SDK for text generation and streaming.
 * Model is fully configurable via environment variable.
 */
export class GroqService implements ILLMService {
  private readonly client: Groq;
  private model: string;
  private temperature: number;

  constructor() {
    this.client = new Groq({ apiKey: appConfig.groq.apiKey });
    this.model = appConfig.groq.model;
    this.temperature = appConfig.groq.temperature;
  }

  /**
   * Generate a complete response (non-streaming).
   */
  async generate(prompt: string, systemPrompt?: string): Promise<string> {
    try {
      logger.debug(`Generating response with model: ${this.model}`);

      const messages: Groq.Chat.ChatCompletionMessageParam[] = [];
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
      }
      messages.push({ role: 'user', content: prompt });

      const completion = await this.client.chat.completions.create({
        model: this.model,
        messages,
        temperature: this.temperature,
        max_tokens: 4096,
      });

      const content = completion.choices[0]?.message?.content;
      if (!content) {
        throw new GroqError('Empty response from Groq');
      }

      logger.debug('Groq generation complete', {
        usage: completion.usage,
        model: completion.model,
      });

      return content;
    } catch (error) {
      if (error instanceof GroqError) throw error;
      logger.error('Groq generate error', { error });
      throw new GroqError(error instanceof Error ? error.message : 'Generation failed', error);
    }
  }

  /**
   * Stream generation via SSE — calls onChunk for each token delta.
   * Returns the complete assembled response.
   */
  async streamGenerate(
    prompt: string,
    systemPrompt?: string,
    onChunk?: (chunk: string) => void,
  ): Promise<string> {
    try {
      logger.debug(`Streaming response with model: ${this.model}`);

      const messages: Groq.Chat.ChatCompletionMessageParam[] = [];
      if (systemPrompt) {
        messages.push({ role: 'system', content: systemPrompt });
      }
      messages.push({ role: 'user', content: prompt });

      const stream = await this.client.chat.completions.create({
        model: this.model,
        messages,
        temperature: this.temperature,
        max_tokens: 4096,
        stream: true,
      });

      let fullContent = '';

      for await (const chunk of stream) {
        const delta = chunk.choices[0]?.delta?.content ?? '';
        if (delta) {
          fullContent += delta;
          onChunk?.(delta);
        }
      }

      return fullContent;
    } catch (error) {
      if (error instanceof GroqError) throw error;
      logger.error('Groq stream error', { error });
      throw new GroqError(error instanceof Error ? error.message : 'Streaming failed', error);
    }
  }

  /**
   * Update runtime settings (temperature, model) without restarting.
   */
  updateSettings(model?: string, temperature?: number): void {
    if (model) this.model = model;
    if (temperature !== undefined) this.temperature = temperature;
  }
}
