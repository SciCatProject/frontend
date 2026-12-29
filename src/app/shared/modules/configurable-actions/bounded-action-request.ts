/** Bounds the whole operation, including reading/parsing the response body. */
export const ACTION_REQUEST_TIMEOUT_MS = 60_000;

export async function boundedActionRequest<T>(
  operation: (signal: AbortSignal) => Promise<T>,
  controller: AbortController,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  let onAbort: () => void;
  let timedOut = false;
  const aborted = new Promise<never>((_, reject) => {
    onAbort = () =>
      reject(
        new Error(
          timedOut
            ? "Action timed out after 60 seconds. Its server outcome is unknown."
            : "Action cancelled. Its server outcome is unknown.",
        ),
      );
    controller.signal.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, ACTION_REQUEST_TIMEOUT_MS);
    if (controller.signal.aborted) onAbort();
  });
  try {
    return await Promise.race([aborted, operation(controller.signal)]);
  } finally {
    clearTimeout(timer!);
    controller.signal.removeEventListener("abort", onAbort!);
  }
}
