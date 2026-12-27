import { describe, expect, it } from "vitest";
import { shouldDropSentryEvent } from "./sentry-filter";

describe("shouldDropSentryEvent", () => {
  it("drops events for EthicalAds script errors", () => {
    const event = {
      exception: {
        values: [
          {
            stacktrace: {
              frames: [
                {
                  filename:
                    "https://media.ethicalads.io/media/client/ethicalads.min.js",
                },
              ],
            },
          },
        ],
      },
    };

    expect(shouldDropSentryEvent(event)).toBe(true);
  });

  it("drops aborted transition unhandled rejections", () => {
    const event = {
      tags: {
        mechanism: "auto.browser.global_handlers.onunhandledrejection",
      },
      exception: {
        values: [
          {
            type: "Error",
            value:
              "InvalidStateError: Transition was aborted because of invalid state",
          },
        ],
      },
    };

    expect(shouldDropSentryEvent(event)).toBe(true);
  });

  it("keeps aborted transition errors from other mechanisms", () => {
    const event = {
      tags: {
        mechanism: "generic",
      },
      exception: {
        values: [
          {
            type: "Error",
            value:
              "InvalidStateError: Transition was aborted because of invalid state",
          },
        ],
      },
    };

    expect(shouldDropSentryEvent(event)).toBe(false);
  });

  it("drops errors thrown by injected page-snapshot scripts", () => {
    const event = {
      tags: { mechanism: "auto.browser.browserapierrors.setTimeout" },
      exception: {
        values: [
          {
            type: "TypeError",
            value: "Failed to construct 'URL': Invalid URL",
            stacktrace: {
              frames: [
                {
                  filename: "https://tkdodo.eu/blog/_astro/page.AE2QAkTt.js",
                  function: "r",
                },
                { filename: "<anonymous>", function: "handlePageLoad" },
                { filename: "<anonymous>", function: "giveSnapshot" },
                { filename: "<anonymous>", function: "NodeList.forEach" },
                { filename: "<anonymous>", function: "?" },
              ],
            },
          },
        ],
      },
    };

    expect(shouldDropSentryEvent(event)).toBe(true);
  });

  it("keeps Invalid URL errors thrown by site code", () => {
    const event = {
      exception: {
        values: [
          {
            type: "TypeError",
            value: "Failed to construct 'URL': Invalid URL",
            stacktrace: {
              frames: [
                {
                  filename: "https://tkdodo.eu/blog/_astro/page.AE2QAkTt.js",
                  function: "isInternalNavigationLink",
                },
              ],
            },
          },
        ],
      },
    };

    expect(shouldDropSentryEvent(event)).toBe(false);
  });

  it("keeps unrelated events", () => {
    const event = {
      exception: {
        values: [
          {
            stacktrace: {
              frames: [
                {
                  filename: "https://example.com/app/main.js",
                },
              ],
            },
          },
        ],
      },
    };

    expect(shouldDropSentryEvent(event)).toBe(false);
  });
});
