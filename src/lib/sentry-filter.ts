const ETHICAL_ADS_PATTERNS = [
  "https://media.ethicalads.io/media/client/ethicalads.min.js",
  "media.ethicalads.io/media/client/ethicalads.min.js",
  "ethicalads.min.js",
];
const TRANSITION_ERROR_MESSAGES = [
  "InvalidStateError: Transition was aborted because of invalid state",
  "AbortError: Transition was skipped",
];

interface EventLike {
  message?: unknown;
  culprit?: unknown;
  request?: {
    url?: unknown;
  };
  logentry?: {
    message?: unknown;
    formatted?: unknown;
  };
  tags?: {
    mechanism?: unknown;
  };
  exception?: {
    values?: Array<{
      type?: unknown;
      value?: unknown;
      stacktrace?: {
        frames?: Array<{
          filename?: unknown;
          abs_path?: unknown;
          module?: unknown;
          function?: unknown;
        }>;
      };
    }>;
  };
}

function hasEthicalAdsPattern(value: unknown): boolean {
  if (typeof value !== "string") {
    return false;
  }

  return ETHICAL_ADS_PATTERNS.some((pattern) => value.includes(pattern));
}

function isAbortedTransitionError(event: EventLike): boolean {
  const isUnhandledRejection =
    event.tags?.mechanism ===
    "auto.browser.global_handlers.onunhandledrejection";

  return (
    isUnhandledRejection &&
    event.exception?.values?.some(
      (exceptionValue) =>
        exceptionValue.type === "Error" &&
        typeof exceptionValue.value === "string" &&
        TRANSITION_ERROR_MESSAGES.includes(exceptionValue.value),
    ) === true
  );
}

// Injected by third-party tooling (browser extensions / headless crawlers),
// not shipped by this site. It throws inside eval'd `<anonymous>` code while
// snapshotting the page, which has no effect on the blog itself.
const INJECTED_SNAPSHOT_FUNCTIONS = ["giveSnapshot", "handlePageLoad"];

function isInjectedSnapshotError(event: EventLike): boolean {
  return (
    event.exception?.values?.some(
      (exceptionValue) =>
        exceptionValue.stacktrace?.frames?.some(
          (frame) =>
            frame.filename === "<anonymous>" &&
            typeof frame.function === "string" &&
            INJECTED_SNAPSHOT_FUNCTIONS.includes(frame.function),
        ) === true,
    ) === true
  );
}

export function shouldDropSentryEvent(event: unknown): boolean {
  const candidateEvent = event as EventLike;
  const candidates: unknown[] = [
    candidateEvent.message,
    candidateEvent.culprit,
    candidateEvent.request?.url,
    candidateEvent.logentry?.message,
    candidateEvent.logentry?.formatted,
  ];

  for (const exceptionValue of candidateEvent.exception?.values ?? []) {
    candidates.push(exceptionValue.value);

    for (const frame of exceptionValue.stacktrace?.frames ?? []) {
      candidates.push(frame.filename, frame.abs_path, frame.module);
    }
  }

  return (
    isAbortedTransitionError(candidateEvent) ||
    isInjectedSnapshotError(candidateEvent) ||
    candidates.some(hasEthicalAdsPattern)
  );
}
