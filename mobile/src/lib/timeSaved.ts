// "Time saved" is the total time your apps were blocked in sessions and
// scheduled locks. The comparisons are rough estimates, just for perspective.
import { Session } from "./sessions";

export function totalSavedMin(sessions: Session[]): number {
  return sessions.reduce((sum, s) => sum + Math.max(0, s.durationMin), 0);
}

// Each line only shows once the number is at least 1.
export function comparisons(min: number): string[] {
  const out: string[] = [];
  const reels = Math.round(min * 2); // about 30 seconds each
  if (reels >= 1) out.push(`About ${reels.toLocaleString()} short videos you didn’t scroll`);
  const episodes = Math.floor(min / 22); // a sitcom episode
  if (episodes >= 1) out.push(`${episodes} sitcom episode${episodes === 1 ? "" : "s"} of time back`);
  const movies = Math.floor(min / 120);
  if (movies >= 1) out.push(`${movies} full movie${movies === 1 ? "" : "s"}`);
  const books = Math.floor(min / 360); // roughly a short book
  if (books >= 1) out.push(`Enough time to read ${books} short book${books === 1 ? "" : "s"}`);
  return out;
}