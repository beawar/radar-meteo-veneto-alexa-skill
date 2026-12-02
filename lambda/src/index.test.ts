import fetch from "cross-fetch";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { REPORT_FETCH_TIMEOUT_MS } from "./constants";
import {
  TEST_API_ACCESS_TOKEN,
  TEST_DEVICE_ID,
  TEST_PERSON_ID,
  TEST_USER_ID,
  intentRequest,
  launchRequest,
  sessionEndedRequest,
  unhandledRequest,
} from "./test/envelope";
import { invokeSkill } from "./test/invoke";
import { reportWithWarningXml, reportXml } from "./test/report-fixture";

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
    RadarRenderDocument | undefined;
  return directive?.datasources.radarImagesData.properties.images.map(
    ({ url }) => url.split("?")[0],
  );
}

interface ReportRenderDocument {
  type: string;
  datasources: {
    reportReaderData: {
      properties: {
        headerTitle: string;
        headerSubtitle: string;
        headerAttributionImage: string;
        attributionName: string;
        attributionWebsite: string;
        images: (string | undefined)[];
        content: { titleText: string; contentText: string }[];
      };
    };
  };
}

/** Pulls the weather-report APL directive's datasource out of the response. */
function reportViewerDataOf(response: Awaited<ReturnType<typeof invokeSkill>>) {
  const directive = response.response.directives?.[0] as
    ReportRenderDocument | undefined;
  return directive?.datasources.reportReaderData.properties;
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

  it.each(["AMAZON.StopIntent", "AMAZON.CancelIntent"])(
    "says a clean Italian goodbye with no empty name on %s",
    async (intent) => {
      const response = await invokeSkill(intentRequest(intent));
      const speech = speechOf(response);

      expect(speech).not.toContain("{{");
      expect(speech).not.toMatch(/\s!/); // no stray space (or comma + space) before "!"
      expect(speech).toMatch(/(A presto|Ciao|Arrivederci|A dopo)!/);
    },
  );

  it("never speaks an internal intent name back to the user", async () => {
    const response = await invokeSkill(
      intentRequest("AMAZON.NavigateHomeIntent"),
    );
    const speech = speechOf(response);

    expect(speech).not.toContain("AMAZON.NavigateHomeIntent");
    expect(speech).not.toContain("{{");
  });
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

  it("speaks the report without stray commas or empty sentences", async () => {
    respondWithReport(reportXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );
    const speech = speechOf(response);

    expect(speech).not.toContain("</p> , <p>");
    expect(speech).not.toMatch(/<s>\s*<\/s>/);
  });

  it("keeps decimal numbers in a single sentence", async () => {
    respondWithReport(
      reportXml.replace(
        "Cielo generalmente sereno",
        "Temperatura minima di 1.5 gradi",
      ),
    );

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );
    const speech = speechOf(response);

    expect(speech).toContain("1.5 gradi");
    expect(speech).not.toMatch(/1<\/s>\s*<s>5/);
  });

  it("escapes XML special characters from the feed so the SSML stays valid", async () => {
    respondWithReport(
      reportXml.replace(
        "Cielo generalmente sereno",
        "sole &amp; nebbia con visibilità &lt; 500 m",
      ),
    );

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );
    const speech = speechOf(response);

    expect(speech).toContain("sole &amp; nebbia");
    expect(speech).toContain("visibilità &lt; 500 m");
    // Strip the SSML tags the code/SDK add themselves; no raw "<" or
    // unescaped "&" from the feed may survive.
    const textOnly = speech.replace(/<\/?(speak|p|s)>/g, "");
    expect(textOnly).not.toContain("<");
    expect(textOnly).not.toMatch(/&(?!amp;|lt;|gt;)/);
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

  it("titles the report viewer with the Report Entry's title and name", async () => {
    respondWithReport(reportXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent", { supportsAPL: true }),
    );

    const data = reportViewerDataOf(response);
    expect(data?.headerTitle).toBe("Bollettino del  1 dicembre");
    expect(data?.headerSubtitle).toBe("Meteo Veneto");
  });

  it("credits ARPAV with its logo in the report viewer", async () => {
    respondWithReport(reportXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent", { supportsAPL: true }),
    );

    const data = reportViewerDataOf(response);
    expect(data?.attributionName).toBe("ARPAV");
    expect(data?.attributionWebsite).toBe("www.arpa.veneto.it");
    expect(data?.headerAttributionImage).toBe(
      "https://www.arpa.veneto.it/logo_arpav.png",
    );
  });

  it("shows today's forecast map in the report viewer", async () => {
    respondWithReport(reportXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent", { supportsAPL: true }),
    );

    expect(reportViewerDataOf(response)?.images).toEqual([
      "https://meteo.arpa.veneto.it/meteo/bollettini/it/images/map_MV_0.png.jpg",
    ]);
  });

  it("omits the empty warning and particular-phenomena sections", async () => {
    respondWithReport(reportXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent", { supportsAPL: true }),
    );

    const data = reportViewerDataOf(response);
    expect(data?.content.map((section) => section.titleText)).toEqual([
      "Evoluzione generale",
      "Il tempo oggi",
    ]);
  });

  it("lists every section in order when the report carries a warning", async () => {
    respondWithReport(reportWithWarningXml);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent", { supportsAPL: true }),
    );

    const data = reportViewerDataOf(response);
    expect(data?.content.map((section) => section.titleText)).toEqual([
      "Evoluzione generale",
      "Avviso",
      "Fenomeni particolari",
      "Il tempo oggi",
    ]);
    expect(data?.content[1]?.contentText).toContain(
      "Avviso di criticità idrogeologica",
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

describe("falling back on unrecognised intents", () => {
  it("answers the fallback intent with the fallback message and keeps the session open", async () => {
    const response = await invokeSkill(intentRequest("AMAZON.FallbackIntent"));

    expect(speechOf(response)).toContain("penso di non aver capito bene");
    expect(response.response.shouldEndSession).toBe(false);
  });

  it("answers an intent with no specific handler like the fallback intent", async () => {
    const response = await invokeSkill(intentRequest("SomeMysteryIntent"));
    const speech = speechOf(response);

    expect(speech).toContain("penso di non aver capito bene");
    expect(speech).not.toContain("SomeMysteryIntent");
    expect(response.response.reprompt?.outputSpeech).toBeDefined();
    expect(response.response.shouldEndSession).toBe(false);
  });
});

describe("ending the session and handling errors", () => {
  it("returns an empty response on a SessionEndedRequest", async () => {
    const response = await invokeSkill(sessionEndedRequest());

    expect(response.response.outputSpeech).toBeUndefined();
    expect(response.response.directives ?? []).toHaveLength(0);
  });

  it("apologises via the error handler when no handler can serve the request", async () => {
    const response = await invokeSkill(unhandledRequest());

    expect(speechOf(response)).toContain("Scusa, c'è stato un errore");
  });
});

describe("handling an unexpected error", () => {
  it("logs the error details and still speaks the error message", async () => {
    // Valid XML the parser accepts but that lacks the expected report
    // structure, so building the Report Entry throws a TypeError that no
    // handler catches and the ErrorHandler takes over.
    respondWithReport("<data><x>1</x></data>");
    const logSpy = vi.spyOn(console, "log").mockReturnValue(undefined);

    const response = await invokeSkill(
      intentRequest("ReadWeatherReportIntent"),
    );

    const logged = logSpy.mock.calls.map((call) => String(call[0])).join("\n");
    expect(logged).toContain("TypeError");
    expect(logged).toContain("Cannot read properties of undefined");
    expect(speechOf(response)).toContain("Scusa, c'è stato un errore");

    logSpy.mockRestore();
  });
});

describe("request logging", () => {
  it("never writes the api access token or any personal id to the logs", async () => {
    const logSpy = vi.spyOn(console, "log").mockImplementation(() => undefined);

    try {
      await invokeSkill(intentRequest("AMAZON.HelpIntent"));

      const logged = logSpy.mock.calls
        .map((args) => args.map(String).join(" "))
        .join("\n");

      expect(logged).not.toContain(TEST_API_ACCESS_TOKEN);
      expect(logged).not.toContain(TEST_USER_ID);
      expect(logged).not.toContain(TEST_DEVICE_ID);
      expect(logged).not.toContain(TEST_PERSON_ID);
      // still keeps what is useful for debugging
      expect(logged).toContain("AMAZON.HelpIntent");
      expect(logged).toContain("IntentRequest");
    } finally {
      logSpy.mockRestore();
    }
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
