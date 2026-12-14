// The "annoying tasks" you roll for when you want out early.
// No AI: each one is checked by the app itself. Nothing from the camera
// challenge is recorded or saved.
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ChallengeId = "shake" | "type" | "math" | "hold" | "chase" | "mirror";
export type Level = 1 | 2 | 3;

export type ChallengeItem = { id: ChallengeId; title: string };

const ALL: ChallengeItem[] = [
  { id: "shake", title: "Shake it" },
  { id: "type", title: "Type it out" },
  { id: "math", title: "Mental math" },
  { id: "hold", title: "Hold on" },
  { id: "chase", title: "Chase the dot" },
  { id: "mirror", title: "Face yourself" }, // only rolled when the camera setting is on
];

const CAMERA_KEY = "chip:cameraChallenge";

export async function getCameraChallengeOn(): Promise<boolean> {
  return (await AsyncStorage.getItem(CAMERA_KEY)) === "true";
}

export async function setCameraChallengeOn(on: boolean) {
  await AsyncStorage.setItem(CAMERA_KEY, String(on));
}

// The tasks that can come up right now. Every one has the same chance.
export async function getRollable(): Promise<ChallengeItem[]> {
  const camera = await getCameraChallengeOn();
  return ALL.filter((c) => c.id !== "mirror" || camera);
}

export const challengeTitle = (id: ChallengeId) => ALL.find((c) => c.id === id)?.title ?? "";

// Equal odds: a plain random pick from the list.
export function pickChallenge(items: ChallengeItem[]): ChallengeId {
  return items[Math.floor(Math.random() * items.length)].id;
}

// The earlier you quit, the harder it gets. `short` is the share of the goal
// you have NOT done yet (0 to 1).
export function levelFor(short: number): Level {
  if (short > 0.5) return 3;
  if (short > 0.2) return 2;
  return 1;
}

export const SHAKE_TARGET: Record<Level, number> = { 1: 40, 2: 70, 3: 110 };
export const HOLD_SECONDS: Record<Level, number> = { 1: 30, 2: 45, 3: 60 };
export const CHASE_TAPS: Record<Level, number> = { 1: 25, 2: 40, 3: 60 };
export const MATH_COUNT: Record<Level, number> = { 1: 5, 2: 8, 3: 12 };
export const MIRROR_SECONDS = 30;

// What the mirror says to you, one line every few seconds.
export const MIRROR_LINES = [
  "Look at yourself.",
  "This is the person who is quitting.",
  "Is this who you wanted to be today?",
  "You picked this goal. Nobody made you.",
  "Almost. Don’t look away.",
];

// ---- Prompts for "Type it out" -------------------------------------------
// Short ones are easy to type. The longer ones make it hurt a little more.
const SENTENCES: Record<Level, string[]> = {
  1: [
    "I chose to start this, so I will finish it.",
    "Future me is counting on me right now.",
    "I said I would do this and I meant it.",
    "Quitting now means I wasted what I already did.",
    "I made a promise to myself today.",
    "This is the part where it gets easy to give up.",
    "I do not stop when it gets boring.",
    "Nobody is making me stay, which is why it counts.",
  ],
  2: [
    "The urge to quit passes in a few minutes, but the work I skip stays undone.",
    "Pleasure should come after effort, and I have not earned it yet today.",
    "I am about to break a promise I made to myself an hour ago.",
    "Every time I quit early, I teach myself that my goals are optional.",
    "The version of me who finishes would be disappointed in me right now.",
    "I am trading the person I want to become for a few minutes on my phone.",
    "My goal did not change. Only my willpower did, and it can change back.",
    "I could have been done by now if I had just kept going.",
  ],
  3: [
    "I am choosing a few minutes of comfort over the person I told myself I would become, and I know exactly what that trade costs me.",
    "Every time I stop before I planned to, it gets easier to stop next time, so I am going to make this one slow and annoying.",
    "I set this goal when I was thinking clearly, and I am quitting it while I am distracted, so I should ask which of those two is the real me.",
    "The people I admire do not leave in the middle, and I am leaving in the middle, and I should be honest with myself about what that says.",
    "Nobody will ever know that I quit early except me, and that is exactly why it matters that I did the hard part when nobody was watching.",
    "I am about to spend the time I promised to my goals on something that will not matter tomorrow, and I will remember that I chose it.",
    "Discipline is doing it when I do not feel like it, and right now I do not feel like it, which means this is the exact moment that counts.",
    "I wanted to be someone who follows through, and this is what following through feels like, so I should stay a little longer instead of leaving.",
  ],
};

export function pickSentence(level: Level): string {
  const list = SENTENCES[level];
  return list[Math.floor(Math.random() * list.length)];
}

// ---- Guilt lines on the roll screen --------------------------------------
export function guiltLine(shortMin: number, goalMin: number): string {
  const lines = [
    `You said ${goalMin} minutes. You’re ${shortMin} short.`,
    `${shortMin} more minutes and this would have been a win.`,
    "This is the exact moment most people quit. Be the exception.",
    "Your streak, your score and your future self all want you to stay.",
    "You were doing so well. Why stop now?",
    "Ending early costs you points, and it costs you this.",
  ];
  return lines[Math.floor(Math.random() * lines.length)];
}

export type MathProblem = { text: string; answer: number };

const rand = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;

export function makeProblems(level: Level): MathProblem[] {
  return Array.from({ length: MATH_COUNT[level] }, () => {
    if (level === 1) {
      const a = rand(12, 89);
      const b = rand(12, 89);
      return { text: `${a} + ${b}`, answer: a + b };
    }
    if (level === 2) {
      if (Math.random() < 0.5) {
        const a = rand(12, 49);
        const b = rand(3, 9);
        return { text: `${a} × ${b}`, answer: a * b };
      }
      const a = rand(120, 480);
      const b = rand(23, 99);
      return { text: `${a} − ${b}`, answer: a - b };
    }
    if (Math.random() < 0.5) {
      const a = rand(13, 39);
      const b = rand(6, 19);
      return { text: `${a} × ${b}`, answer: a * b };
    }
    const a = rand(300, 899);
    const b = rand(120, 299);
    return { text: `${a} + ${b}`, answer: a + b };
  });
}