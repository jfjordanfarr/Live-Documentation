/** Runs code beside the page once: hands it one message and gives what it answers. */
import { codeOf } from "../worker-block";

/** Runs a worker made from this code, as text or as the build packed it (gzip, in base64). */
export async function beside<T>(code: string, message: unknown, hear: (worker: Worker, news: MessageEvent, done: (value: T) => void, fail: (error: Error) => void) => void, signal: AbortSignal): Promise<T> {
  const text = await codeOf(code); if (signal.aborted) throw new Error("Stopped.");
  return new Promise((done, fail) => {
    const url = URL.createObjectURL(new Blob([text], { type: "text/javascript" })), worker = new Worker(url), end = (): void => { worker.terminate(); URL.revokeObjectURL(url); }, refuse = (error: Error): void => { end(); fail(error); };
    signal.addEventListener("abort", () => refuse(new Error("Stopped."))); worker.onerror = event => { event.preventDefault(); refuse(new Error(event.message || "A worker stopped.")); }; worker.onmessage = news => hear(worker, news, value => { end(); done(value); }, refuse); worker.postMessage(message);
  });
}
