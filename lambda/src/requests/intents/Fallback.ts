import type { RequestHandler } from "ask-sdk-core";
import { getRequestType } from "ask-sdk-core";

/**
 * AMAZON.FallbackIntent fires when the user says something that maps to no intent.
 * Being the last handler in the chain, this also catches any other IntentRequest that
 * no specific handler served, so every unhandled intent gets the same friendly
 * "I didn't understand" answer instead of leaking the internal intent name back to the user.
 */
export const FallbackIntentHandler: RequestHandler = {
  canHandle(handlerInput) {
    return getRequestType(handlerInput.requestEnvelope) === "IntentRequest";
  },
  handle(handlerInput) {
    const speechText = handlerInput.t("FALLBACK_MSG");

    return handlerInput.responseBuilder
      .speak(speechText)
      .reprompt(handlerInput.t("REPROMPT_MSG"))
      .getResponse();
  },
};
