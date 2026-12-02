import type { HandlerInput } from "ask-sdk-core";
import type { services } from "ask-sdk-model";
import he from "he";
import xml2js from "xml2js";

export function callDirectiveService(handlerInput: HandlerInput, msg: string) {
  // Call Alexa Directive Service.
  const { requestEnvelope } = handlerInput;
  const directiveServiceClient =
    handlerInput.serviceClientFactory?.getDirectiveServiceClient();
  const requestId = requestEnvelope.request.requestId;
  // build the progressive response directive
  const directive: services.directive.SendDirectiveRequest = {
    header: {
      requestId,
    },
    directive: {
      type: "VoicePlayer.Speak",
      speech: msg,
    },
  };
  // send directive
  return directiveServiceClient?.enqueue(directive);
}

export async function parseXml<TObj>(text: string) {
  const decodedText = he.decode(text);
  return (await xml2js.parseStringPromise(decodedText, {
    trim: true,
    explicitArray: false,
    mergeAttrs: true,
    attrNameProcessors: [
      function addPrefix(name: string) {
        return `_${name}`;
      },
    ],
  })) as Promise<TObj>;
}

function htmlToString(html: string) {
  return html ? html.replace(/(<([^>]+)>)/gi, "").replace(/\s+/gim, " ") : "";
}

// XML-escape feed text before it goes into SSML. "&" is replaced first so the
// "&" we introduce for "<"/">" is not escaped again. The SSML tags the code
// adds itself are appended afterwards, so they are never touched by this.
function escapeXml(text: string) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function buildSentence(...str: string[]) {
  return ` <s>${escapeXml(htmlToString(str.join(" ").trim()))}</s> `;
}

export function buildParagraph(...str: string[]) {
  return ` <p>${str.join(" ").trim()}</p> `;
}
