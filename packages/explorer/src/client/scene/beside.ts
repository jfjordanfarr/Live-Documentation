/** Runs a worker made from this code once: hands it one message and gives what it answers. */
export function beside<T>(code: string, message: unknown, hear: (worker: Worker, news: MessageEvent, done: (value: T) => void, fail: (error: Error) => void) => void, signal: AbortSignal): Promise<T> {
  return new Promise((done, fail) => {
    const url = URL.createObjectURL(new Blob([code], { type: "text/javascript" })), worker = new Worker(url), end = (): void => { worker.terminate(); URL.revokeObjectURL(url); }, refuse = (error: Error): void => { end(); fail(error); };
    signal.addEventListener("abort", () => refuse(new Error("Stopped."))); worker.onerror = event => { event.preventDefault(); refuse(new Error(event.message || "A worker stopped.")); }; worker.onmessage = news => hear(worker, news, value => { end(); done(value); }, refuse); worker.postMessage(message);
  });
}
