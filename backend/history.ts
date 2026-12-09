import type { Content } from '@google/genai';
import { checksum } from '../core/packages/domain/src/index.js';
import { toolResponse } from './agent.js';
type Exchange = { round: number; status: string; response_content: unknown };
type Receipt = { call_id: string; body_hash: string; content: unknown; status: string };
export function nativeTurn(message: string, exchanges: Exchange[], receipts: Receipt[]): Content[] {
  const contents: Content[] = [{ role: 'user', parts: [{ text: message }] }];
  for (const exchange of [...exchanges].sort((a, b) => a.round - b.round)) {
    if (exchange.status !== 'RECEIVED') continue;
    const content = exchange.response_content as Content;
    if (content.role !== 'model' || !Array.isArray(content.parts))
      throw new Error('GEMINI_HISTORY_INVALID');
    contents.push(structuredClone(content));
    const parts: NonNullable<Content['parts']> = [];
    const calls = content.parts.flatMap((p) => (p.functionCall ? [p.functionCall] : []));
    for (const [index, call] of calls.entries()) {
      const id = call.id ?? `${exchange.round}-${index}`;
      const receipt = receipts.find((r) => r.call_id === id);
      if (
        !receipt ||
        (receipt.status !== 'SUCCESS' &&
          !(
            receipt.status === 'REJECTED' &&
            ['respond_to_participant', 'update_itinerary'].includes(call.name ?? '')
          )) ||
        receipt.body_hash !== checksum({ name: call.name ?? '', args: call.args ?? {} })
      )
        throw new Error('GEMINI_HISTORY_INCOMPLETE');
      parts.push(...toolResponse(call.name ?? '', id, receipt.content).parts!);
    }
    if (parts.length) contents.push({ role: 'user', parts });
  }
  return contents;
}
export function boundedHistory(turns: Content[][], maximumChars: number): Content[] {
  const selected: Content[][] = [];
  let chars = 0;
  for (const turn of [...turns].reverse()) {
    const length = JSON.stringify(turn).length;
    if (chars + length > maximumChars) break;
    selected.unshift(turn);
    chars += length;
  }
  return selected.flat();
}
