import type { RequestEnvelope } from "ask-sdk-model";

interface EnvelopeOptions {
  sessionAttributes?: Record<string, unknown>;
  supportsAPL?: boolean;
}

function baseEnvelope(
  request: RequestEnvelope["request"],
  { sessionAttributes = {}, supportsAPL = false }: EnvelopeOptions,
): RequestEnvelope {
  return {
    version: "1.0",
    session: {
      new: false,
      sessionId: "amzn1.echo-api.session.test",
      application: { applicationId: "amzn1.ask.skill.test" },
      attributes: sessionAttributes,
      user: { userId: "amzn1.ask.account.test" },
    },
    context: {
      System: {
        application: { applicationId: "amzn1.ask.skill.test" },
        user: { userId: "amzn1.ask.account.test" },
        // empty on purpose: progressive-response calls then fail fast and locally instead of reaching Alexa
        apiEndpoint: "",
        device: {
          deviceId: "amzn1.ask.device.test",
          supportedInterfaces: supportsAPL
            ? {
                "Alexa.Presentation.APL": { runtime: { maxVersion: "2023.3" } },
              }
            : {},
        },
      },
    },
    request,
  };
}

const requestBase = {
  requestId: "amzn1.echo-api.request.test",
  timestamp: "2026-12-01T12:00:00Z",
  locale: "it-IT",
};

export function launchRequest(options: EnvelopeOptions = {}) {
  return baseEnvelope({ type: "LaunchRequest", ...requestBase }, options);
}

export function intentRequest(name: string, options: EnvelopeOptions = {}) {
  return baseEnvelope(
    {
      type: "IntentRequest",
      ...requestBase,
      dialogState: "COMPLETED",
      intent: { name, confirmationStatus: "NONE" },
    },
    options,
  );
}

export function sessionEndedRequest(options: EnvelopeOptions = {}) {
  return baseEnvelope(
    { type: "SessionEndedRequest", ...requestBase, reason: "USER_INITIATED" },
    options,
  );
}

/**
 * A request type no handler claims. The SDK then fails to find a handler, which
 * is the error the ErrorHandler is there to catch.
 */
export function unhandledRequest(options: EnvelopeOptions = {}) {
  return baseEnvelope(
    { type: "SessionResumedRequest", ...requestBase },
    options,
  );
}
