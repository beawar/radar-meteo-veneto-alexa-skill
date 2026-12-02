import { describe, expect, it } from "vitest";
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

    expect(await parseReportXmlToObj("<previsioni><oops>")).toBeUndefined();
  });

  it("keeps today's section when the Veneto entry has a single day", async () => {
    const xml = reportXml.replace(
      /(<bollettino bollettinoid="MV"[\s\S]*?<\/giorno>)[\s\S]*?(<\/bollettino>)/,
      "$1$2",
    );

    const report = await parseReportXmlToObj(xml);
    const entry = report && findReportEntry(report, "MV");

    expect(entry?.giorno).toHaveLength(1);
    expect(entry?.giorno[0]?.text).toBeTruthy();
  });

  it("finds the entry when the feed has a single bulletin", async () => {
    const xml = reportXml.replace(
      /(<bollettini[^>]*>\s*)[\s\S]*?(<bollettino bollettinoid="MV"[\s\S]*?<\/bollettino>)[\s\S]*?(<\/bollettini>)/,
      "$1$2$3",
    );

    const report = await parseReportXmlToObj(xml);

    expect(report && findReportEntry(report, "MV")?._name).toBe(
      "Meteo Veneto",
    );
  });
});
