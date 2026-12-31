import { z } from 'zod';

export const categorySuggestionSchema = z
  .object({
    merchant: z.string().trim().min(1).max(80).optional(),
    category: z.string().trim().min(1).max(40),
    confidence: z.coerce.number().min(0).max(1),
    reason: z.string().trim().min(1).max(280).optional(),
    explanation: z.string().trim().min(1).max(280).optional(),
  })
  .refine((value) => Boolean(value.reason || value.explanation), { message: 'The AI reply needs an explanation' });
export type CategorySuggestion = z.infer<typeof categorySuggestionSchema>;

export const chatReplySchema = z.object({
  reply: z.string().trim().min(1).max(2000),
  language: z.enum(['en', 'fil', 'ceb']).optional(),
});
export type ChatReply = z.infer<typeof chatReplySchema>;

/** Pull the first JSON object out of a model reply, including fenced blocks. */
export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced?.[1]?.trim() ?? trimmed;
  const start = source.indexOf('{');
  const end = source.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('The AI reply did not contain JSON');
  try {
    return JSON.parse(source.slice(start, end + 1));
  } catch {
    throw new Error('The AI reply was not valid JSON');
  }
}

export function parseCategorySuggestion(text: string, allowedCategories: string[]): CategorySuggestion {
  const parsed = categorySuggestionSchema.parse(extractJsonObject(text));
  const match = allowedCategories.find((name) => name.toLowerCase() === parsed.category.toLowerCase());
  if (!match) {
    throw new Error('The AI suggested a category that is not in your list');
  }
  const explanation = parsed.explanation ?? parsed.reason ?? '';
  return {
    merchant: parsed.merchant ?? '',
    category: match,
    confidence: parsed.confidence,
    reason: explanation,
  };
}

export function parseChatReply(text: string): ChatReply {
  try {
    return chatReplySchema.parse(extractJsonObject(text));
  } catch {
    const reply = text.replace(/```[\s\S]*?```/g, '').trim();
    if (!reply) throw new Error('The AI returned an empty reply');
    return { reply: reply.slice(0, 2000) };
  }
}

export function readCompletionText(payload: unknown): string {
  const schema = z.object({
    choices: z
      .array(
        z.object({
          message: z.object({ content: z.union([z.string(), z.null()]).optional() }).optional(),
          text: z.string().optional(),
        }),
      )
      .min(1),
  });
  const parsed = schema.safeParse(payload);
  if (!parsed.success) throw new Error('The AI server returned an unexpected response');
  const choice = parsed.data.choices[0]!;
  const content = choice.message?.content ?? choice.text ?? '';
  if (!content.trim()) throw new Error('The AI server returned an empty completion');
  return content;
}
