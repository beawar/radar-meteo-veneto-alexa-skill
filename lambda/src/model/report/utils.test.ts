import { describe, expect, it, vi } from "vitest";
import { reportXml } from "../../test/report-fixture";
import { findReportEntry, parseReportXmlToObj } from "./utils";

describe("report parsing", () => {
  it("finds the Veneto entry in the real feed", async () => {
    const report = await parseReportXmlToObj(reportXml);

    const entry = report && findReportEntry(report, "MV");

    expect(entry?._name).toBe("Meteo Veneto");
    expect(entry?.evoluzionegenerale).toContain("stabilità");
  });

  it("finds no entry for an unknown id", async () => {
    const report = await parseReportXmlToObj(reportXml);

    expect(report && findReportEntry(report, "XX")).toBeUndefined();
  });

  it("returns undefined for invalid XML", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    expect(await parseReportXmlToObj("<previsioni><oops>")).toBeUndefined();
  });
});
