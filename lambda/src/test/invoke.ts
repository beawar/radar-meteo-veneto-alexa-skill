import type { RequestEnvelope, ResponseEnvelope } from "ask-sdk-model";
import { handler } from "../index";

/** Runs the skill's Lambda handler, which is callback based, as a promise. */
export function invokeSkill(event: RequestEnvelope) {
  return new Promise<ResponseEnvelope>((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    handler(event, {}, (error: unknown, response: ResponseEnvelope) => {
      if (error) {
        reject(error as Error);
      } else {
        resolve(response);
      }
    });
  });
}
