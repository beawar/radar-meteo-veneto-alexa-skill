import fetch from "cross-fetch";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REPORT_FETCH_TIMEOUT_MS } from "./constants";
import { intentRequest, launchRequest } from "./test/envelope";
import { invokeSkill } from "./test/invoke";
import { reportXml } from "./test/report-fixture";

vi.mock("cross-fetch", () => ({ default: vi.fn() }));
const fetchMock = vi.mocked(fetch);

function respondWithReport(xml: string) {
  fetchMock.mockResolvedValue({
    ok: true,
    text: () => Promise.resolve(xml),
  } as Response);
}

function speechOf(response: Awaited<ReturnType<typeof invokeSkill>>) {
  const { outputSpeech } = response.response;
  return outputSpeech?.type === "SSML" ? outputSpeech.ssml : "";
}

interface RadarRenderDocument {
  type: string;
  datasources: {
    radarImagesData: { properties: { images: { url: string }[] } };
  };
}

/** Pulls the radar image URLs out of the APL directive, dropping the cache-busting timestamp. */
function radarImageUrlsOf(response: Awaited<ReturnType<typeof invokeSkill>>) {
  const directive = response.response.directives?.[0] as
    | RadarRenderDocument
    | undefined;
  return directive?.datasources.radarImagesData.properties.images.map(
    ({ url }) => url.split("?")[0],
  );
}

beforeEach(() => {
  fetchMock.mockReset();
});

describe("launch, help and stop", () => {
  it("welcomes the user on launch and keeps the session open", async () => {
    const response = await invokeSkill(launchRequest());

    expect(speechOf(response)).toContain("Benvenuto in ArpaV Radar Veneto");
    expect(response.response.shouldEndSession).toBe(false);
  });

  it("explains what the skill can do on help", async () => {
    const response = await invokeSkill(intentRequest("AMAZON.HelpIntent"));

    expect(speechOf(response)).toContain("mostrarti il radar");
    expect(response.response.shouldEndSession).toBe(false);
  });

  it.each(["AMAZON.StopIntent", "AMAZON.CancelIntent"])(
    "says goodbye and ends the session on %s",
    async (intent) => {
      const response = await invokeSkill(intentRequest(intent));

      expect(response.response.shouldEndSession).toBe(true);
    },
  );
});

describe("reading the weather report", () => {
  it("reads the Veneto report entry aloud", async () => {
    respondWithReport(reportXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );

    // "stabilità" is HTML-escaped (&agrave;) in the feed, so this also covers decoding
    expect(speechOf(response)).toContain("stabilità");
    expect(speechOf(response)).toContain("Cielo generalmente sereno");
    expect(response.response.directives ?? []).toHaveLength(0);
  });

  it("also shows the report on devices with a screen", async () => {
    respondWithReport(reportXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent", { supportsAPL: true }),
    );

    expect(response.response.directives?.[0]?.type).toBe(
      "Alexa.Presentation.APL.RenderDocument",
    );
  });

  it("apologises when the report cannot be downloaded", async () => {
    fetchMock.mockRejectedValue(new Error("network down"));

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );

    expect(speechOf(response)).toContain("Scusa, c'è stato un errore");
  });

  it("apologises when the report is not valid XML", async () => {
    respondWithReport("<previsioni><oops>");

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );

    expect(speechOf(response)).toContain("Scusa, c'è stato un errore");
  });

  it("apologises when ARPAV answers with a non-2xx status", async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 503,
      text: () => Promise.resolve(reportXml),
    } as Response);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );

    expect(speechOf(response)).toContain("Scusa, c'è stato un errore");
  });

  it("apologises when the download times out", async () => {
    vi.useFakeTimers();
    // A fetch that never settles on its own but rejects when its request is
    // aborted, like the real cross-fetch does.
    fetchMock.mockImplementation(
      (_url, options) =>
        new Promise<Response>((_resolve, reject) => {
          options?.signal?.addEventListener("abort", () => {
            reject(new Error("The operation was aborted"));
          });
        }),
    );

    try {
      const pending = invokeSkill(intentRequest("ReadWeatherReportIntent"));
      // Drive the handler forward until it starts the download and registers
      // its abort timer, then fast-forward to the timeout so the abort fires.
      for (let tick = 0; tick < 1000 && !fetchMock.mock.calls.length; tick++) {
        await vi.advanceTimersByTimeAsync(1);
      }
      await vi.advanceTimersByTimeAsync(REPORT_FETCH_TIMEOUT_MS);
      const response = await pending;

      expect(speechOf(response)).toContain("Scusa, c'è stato un errore");
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("showing the radar", () => {
  // Oldest to newest: the ARPAV teolo radar frames run from 6 (oldest) down to 1 (newest).
  const expectedRadarImageUrls = [
    "https://www.arpa.veneto.it/bollettini/meteo/radar/imgs/teolo/6_BASE.jpg",
    "https://www.arpa.veneto.it/bollettini/meteo/radar/imgs/teolo/5_BASE.jpg",
    "https://www.arpa.veneto.it/bollettini/meteo/radar/imgs/teolo/4_BASE.jpg",
    "https://www.arpa.veneto.it/bollettini/meteo/radar/imgs/teolo/3_BASE.jpg",
    "https://www.arpa.veneto.it/bollettini/meteo/radar/imgs/teolo/2_BASE.jpg",
    "https://www.arpa.veneto.it/bollettini/meteo/radar/imgs/teolo/1_BASE.jpg",
  ];

  it("plays the six radar images oldest to newest on a device with a screen", async () => {
    const response = await invokeSkill(
      intentRequest("ShowRadarIntent", { supportsAPL: true }),
    );

    expect(response.response.directives?.[0]?.type).toBe(
      "Alexa.Presentation.APL.RenderDocument",
    );
    expect(radarImageUrlsOf(response)).toEqual(expectedRadarImageUrls);
  });

  it("tells the user the feature is unavailable on a device without a screen", async () => {
    const response = await invokeSkill(intentRequest("ShowRadarIntent"));

    expect(speechOf(response)).toContain(
      "Questa funzionalità non è disponibile su questo dispositivo.",
    );
    expect(response.response.directives ?? []).toHaveLength(0);
  });
});

describe("repeating", () => {
  it("repeats the last thing the skill said", async () => {
    respondWithReport(reportXml);
    const first = await invokeSkill(intentRequest("ReadWeatherReportIntent"));

    const repeated = await invokeSkill(
      intentRequest("AMAZON.RepeatIntent", {
        sessionAttributes: first.sessionAttributes ?? {},
      }),
    );

    expect(speechOf(repeated)).toBe(speechOf(first));
  });

  it("says there is nothing to repeat at the start of a session", async () => {
    const response = await invokeSkill(intentRequest("AMAZON.RepeatIntent"));

    expect(speechOf(response)).toContain("non ho nulla da ripetere");
  });
});
