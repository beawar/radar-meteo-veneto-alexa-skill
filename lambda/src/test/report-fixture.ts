import { readFileSync } from "node:fs";
import path from "node:path";

/** Real ARPAV bulletin XML recorded on 2026-12-01. Re-record it if ARPAV changes the feed. */
export const reportXml = readFileSync(
  path.join(__dirname, "fixtures", "bollettino_utenti.xml"),
  "utf-8",
);
