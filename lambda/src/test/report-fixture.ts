import { readFileSync } from "node:fs";
import path from "node:path";

/** Real ARPAV bulletin XML recorded on 2026-12-01. Re-record it if ARPAV changes the feed. */
export const reportXml = readFileSync(
  path.join(__dirname, "fixtures", "bollettino_utenti.xml"),
  "utf-8",
);

/**
 * Trimmed, hand-built variant whose Veneto Report Entry has a non-empty
 * warning (avviso) and particular-phenomena (fenomeniparticolari) section,
 * which the recorded real feed happens to leave empty.
 */
export const reportWithWarningXml = readFileSync(
  path.join(__dirname, "fixtures", "bollettino_con_avviso.xml"),
  "utf-8",
);
