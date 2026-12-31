/**
 * @file tuner.ts
 * @description Tunes beside the page, so that nothing stands still while somebody turns a knob. It answers only the last question.
 */
import { answer, type Question } from "./piece";
const self_ = self as unknown as { onmessage: ((event: MessageEvent<{ id: number; question: Question; known?: Float64Array }>) => void) | null; postMessage(message: unknown): void };
self_.onmessage = ({ data: { id, question, known } }) => self_.postMessage({ id, answer: answer(question, known) });
