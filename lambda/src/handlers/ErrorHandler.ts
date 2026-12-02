import type { ErrorHandler as AskErrorHandler } from "ask-sdk-core";

/**
 * Generic error handling to capture any syntax or routing errors. If you receive an error
 * stating the request handler chain is not found, you have not implemented a handler for
 * the intent being invoked or included it in the skill builder below
 * */
export const ErrorHandler: AskErrorHandler = {
  canHandle() {
    return true;
  },
  handle(handlerInput, error) {
    const speechText = handlerInput.t("ERROR_MSG");
    // JSON.stringify(error) is `{}` for an Error instance (its properties are
    // non-enumerable), which hides the cause. Log name, message and stack
    // instead, and a readable form for anything else that was thrown.
    const details =
      error instanceof Error
        ? `${error.name}: ${error.message}\n${error.stack ?? ""}`
        : String(error);
    console.log(`~~~~ Error handled: ${details}`);

    return handlerInput.responseBuilder
      .speak(speechText)
      .reprompt(handlerInput.t("REPROMPT_MSG"))
      .getResponse();
  },
};
