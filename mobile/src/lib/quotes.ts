// Short lines shown around the app. Home gets one a day, the start screen
// gets a "get going" line, and the stop screen gets a "don't stop now" line.
import { dayKey } from "./format";

const pick = <T,>(list: T[]): T => list[Math.floor(Math.random() * list.length)];

const DAILY = [
  "Good call using Chip. Your future self will thank you.",
  "Small focused hours add up to a different life.",
  "Pleasure tastes better after effort.",
  "You don’t need more time. You need fewer distractions.",
  "Every minute you protect is a minute you keep.",
  "Discipline is choosing what you want most over what you want now.",
  "The scroll will still be there later. Your goals won’t wait forever.",
  "Be the person who started, not the person who meant to.",
  "Boring now, proud later.",
  "Your attention is the most valuable thing you own. Spend it on purpose.",
  "Progress is quiet. Distraction is loud. Pick quiet today.",
  "One focused session beats ten good intentions.",
  "You’re building a habit, not chasing a mood.",
  "The best time to put the phone down was an hour ago. The next best is now.",
  "Future you is watching what you do today.",
  "Done is a better feeling than scrolled.",
  "Show up even when it’s boring. That’s where the progress hides.",
  "Your streak is just proof you kept your word to yourself.",
  "Focus now, relax later. It feels better that way round.",
  "You are closer than you think. Keep going.",
];

const START = [
  "Time to earn your free time. Let’s go.",
  "Start small. Momentum will do the rest.",
  "The hardest part is starting. You’re already doing it.",
  "Future you is already grateful.",
  "Phone down, goals up.",
  "Do the work first. The rewards taste better.",
  "You only have to beat the next few minutes.",
  "This is the hour that moves you forward.",
  "Make this session count.",
  "Focus is a skill, and you’re training it right now.",
];

const DONT_STOP = [
  "Don’t stop now. You were doing so well.",
  "The urge to quit passes. The regret doesn’t.",
  "You’re closer to the finish than the start.",
  "Quitting now means starting over later.",
  "Just a little longer. Future you is cheering.",
  "This is the moment that decides it. Stay.",
  "You set this goal when you were thinking clearly. Trust that version of you.",
  "Every extra minute counts. Keep going.",
];

const WELL_DONE = [
  "You hit your goal. Stopping now is earned.",
  "Goal reached. That’s a promise kept.",
  "You did what you said you would. Well done.",
  "Strong finish. Every extra minute from here is a bonus.",
];

// The same quote all day, so it doesn't change every time you open the app.
export function dailyQuote(now = Date.now()): string {
  const key = dayKey(now);
  let hash = 0;
  for (let i = 0; i < key.length; i++) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return DAILY[hash % DAILY.length];
}

export const startQuote = () => pick(START);
export const dontStopQuote = () => pick(DONT_STOP);
export const wellDoneQuote = () => pick(WELL_DONE);

// Very short lines for the lock screen card, which has room for one line only.
// Keep every one under about 40 characters or iOS will cut it off.
const LOCK_SCREEN = [
  "Phone down, goals up.",
  "Boring now, proud later.",
  "Make this session count.",
  "Future you is already grateful.",
  "Done is better than scrolled.",
  "Keep going. You’re closer than you think.",
  "One focused session beats ten intentions.",
  "Stay with it. It’s worth it.",
  "Protect your attention.",
  "Small hours add up.",
  "You said you would. So do it.",
  "This hour moves you forward.",
  "The urge to quit passes.",
  "Focus is a skill. Train it.",
];

// Same line for the whole session, even if the card is shown again.
export function lockScreenQuote(seed: number): string {
  return LOCK_SCREEN[Math.abs(Math.floor(seed / 1000)) % LOCK_SCREEN.length];
}