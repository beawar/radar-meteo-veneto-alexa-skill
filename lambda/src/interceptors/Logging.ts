import type { RequestInterceptor, ResponseInterceptor } from "ask-sdk-core";
import { getIntentName, getLocale, getRequestType } from "ask-sdk-core";
import { supportsAPL } from "../view/utils";

// A real Alexa request envelope carries the api access token, the user, device and person
// ids and other personal data. This skill serves the Italian market (GDPR), so we log only a
// non-identifying summary that is useful for debugging rather than the whole envelope.
export const LoggingRequestInterceptor: RequestInterceptor = {
  process(handlerInput) {
    const { requestEnvelope } = handlerInput;
    const requestType = getRequestType(requestEnvelope);
    const summary = {
      requestType,
      intentName:
        requestType === "IntentRequest"
          ? getIntentName(requestEnvelope)
          : undefined,
      locale: getLocale(requestEnvelope),
      requestId: requestEnvelope.request.requestId,
      supportsAPL: supportsAPL(handlerInput),
    };
    console.log(`Incoming request: ${JSON.stringify(summary)}`);
  },
};

// The outgoing response holds only speech, cards and directives this skill builds itself, with
// no personal data, so it is safe to log in full.
export const LoggingResponseInterceptor: ResponseInterceptor = {
  process(_handlerInput, response) {
    console.log(`Outgoing response: ${JSON.stringify(response)}`);
  },
};
