import fetch from "cross-fetch";
import { REPORT_FETCH_TIMEOUT_MS, REPORT_XML_URL } from "../../constants";
import { parseXml } from "../../utils";
import type { Report } from "./types";

function toArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

// xml2js (explicitArray: false) turns a lone child element into an object, so
// restore the arrays the Report types promise.
function normaliseReport(report: Report) {
  const bollettini = report.previsioni.bollettini;
  bollettini.bollettino = toArray(bollettini.bollettino);
  for (const bollettino of bollettini.bollettino) {
    bollettino.giorno = toArray(bollettino.giorno);
  }
  return report;
}

export async function parseReportXmlToObj(reportXml: string) {
  let report: Report;
  try {
    report = await parseXml<Report>(reportXml);
  } catch (error) {
    console.error(error);
    return undefined;
  }
  return normaliseReport(report);
}

export function findReportEntry(reportObj: Report, entryId: string) {
  return reportObj.previsioni.bollettini.bollettino.find(
    (bollettino) => bollettino._bollettinoid === entryId,
  );
}

export async function fetchReport() {
  const controller = new AbortController();
  const timeout = setTimeout(() => {
    controller.abort();
  }, REPORT_FETCH_TIMEOUT_MS);
  try {
    const response = await fetch(REPORT_XML_URL, { signal: controller.signal });
    if (!response.ok) {
      console.log(
        `Unexpected report response status: ${String(response.status)}`,
      );
      return null;
    }
    return await response.text();
  } catch (error) {
    console.log(error);
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

export async function getReportObj(reportEntryId: string) {
  const reportText = await fetchReport();
  if (reportText) {
    const reportObj = await parseReportXmlToObj(reportText);
    return reportObj && findReportEntry(reportObj, reportEntryId);
  }
  return undefined;
}
