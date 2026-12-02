import type { RequestEnvelope, ResponseEnvelope } from "ask-sdk-model";
import { handler } from "../index";

/** Runs the skill's Lambda handler, which is callback based, as a promise. */
export function invokeSkill(event: RequestEnvelope) {
  return new Promise<ResponseEnvelope>((resolve, reject) => {
    handler(event, {}, (error: Error | null, response: ResponseEnvelope) => {
      if (error) {
        reject(error);
      } else {
        resolve(response);
      }
    });
  });
}
