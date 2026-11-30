/**
 * @file dev-day.ts
 * @description Where a maintainer command writes dated evidence: the open dev day's directory in the agent session
 * history. Written for the layout lab, and shared since 2026-11-30 with the motion sheet, so that the two find the day
 * one way.
 */
import { readdirSync } from "node:fs";
import path from "node:path";

const HISTORY = path.resolve(__dirname, "../../AI-Agent-Workspace/AgentSessionHistory");

/**
 * The open dev day's directory in the agent session history: the newest day directory that holds a session's record,
 * or today's (UTC) when none does. A dev day runs past midnight, so the clock does not choose it; the record names it.
 */
export const openDevDay = (): string => {
  const directories = (dir: string): string[] => {
    try { return readdirSync(dir, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name); } catch { return []; }
  };
  const days = directories(HISTORY).filter(year => /^\d{4}$/u.test(year))
    .flatMap(year => directories(path.join(HISTORY, year)).filter(month => /^\d{2}$/u.test(month))
      .flatMap(month => directories(path.join(HISTORY, year, month)).filter(day => /^\d{4}-\d{2}-\d{2}$/u.test(day))
        .map(day => path.join(HISTORY, year, month, day))));
  const open = days.filter(day => readdirSync(day).some(name => name.endsWith(".record.md")))
    .sort((a, b) => path.basename(b).localeCompare(path.basename(a)))[0];
  if (open) return open;
  const today = new Date().toISOString().slice(0, 10);
  return path.join(HISTORY, today.slice(0, 4), today.slice(5, 7), today);
};
