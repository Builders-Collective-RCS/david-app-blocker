// NEW: src/lib/tasks.ts
import AsyncStorage from "@react-native-async-storage/async-storage";
import { cancelReminders, scheduleDeadlineReminders } from "./notifications";

const TASKS_KEY = "chip:tasks";
export const URGENT_MS = 24 * 60 * 60 * 1000; // due within 24 hours = urgent

export type Task = {
  id: string;
  title: string;
  deadline: number | null; // timestamp in ms, or null for no deadline
  createdAt: number;
  done: boolean;
  reminderIds: string[];
};

export async function getTasks(): Promise<Task[]> {
  const raw = await AsyncStorage.getItem(TASKS_KEY);
  return raw ? (JSON.parse(raw) as Task[]) : [];
}

async function saveTasks(tasks: Task[]) {
  await AsyncStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
}

export async function addTask(
  title: string,
  deadline: number | null,
  remind: boolean,
): Promise<Task> {
  const name = title.trim();
  const reminderIds = deadline && remind ? await scheduleDeadlineReminders(name, deadline) : [];
  const task: Task = {
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    title: name,
    deadline,
    createdAt: Date.now(),
    done: false,
    reminderIds,
  };
  await saveTasks([...(await getTasks()), task]);
  return task;
}

export async function completeTask(id: string) {
  const tasks = await getTasks();
  const task = tasks.find((t) => t.id === id);
  if (task) await cancelReminders(task.reminderIds);
  await saveTasks(tasks.map((t) => (t.id === id ? { ...t, done: true, reminderIds: [] } : t)));
}

export async function deleteTask(id: string) {
  const tasks = await getTasks();
  const task = tasks.find((t) => t.id === id);
  if (task) await cancelReminders(task.reminderIds);
  await saveTasks(tasks.filter((t) => t.id !== id));
}

const byDeadline = (a: Task, b: Task) => (a.deadline ?? 0) - (b.deadline ?? 0);

// Suggestion order:
// 1. Anything due within 24 hours (overdue included), earliest first.
// 2. Tasks with no deadline, oldest first.
// 3. Everything else by nearest deadline.
export function orderTasks(tasks: Task[], now = Date.now()): Task[] {
  const open = tasks.filter((t) => !t.done);
  const urgent = open
    .filter((t) => t.deadline !== null && t.deadline <= now + URGENT_MS)
    .sort(byDeadline);
  const none = open
    .filter((t) => t.deadline === null)
    .sort((a, b) => a.createdAt - b.createdAt);
  const later = open
    .filter((t) => t.deadline !== null && t.deadline > now + URGENT_MS)
    .sort(byDeadline);
  return [...urgent, ...none, ...later];
}

// The task with the closest deadline, for the countdown on the home screen.
export function nextDeadlineTask(tasks: Task[]): Task | null {
  return tasks.filter((t) => !t.done && t.deadline !== null).sort(byDeadline)[0] ?? null;
}

export function formatCountdown(ms: number): string {
  if (ms <= 0) return "Overdue";
  const mins = Math.floor(ms / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${m}m`;
  return `${Math.max(1, m)}m`;
}

export function dueInfo(
  task: Task,
  now = Date.now(),
): { text: string; tone: "late" | "soon" | "normal" | "none" } {
  if (task.deadline === null) return { text: "No deadline", tone: "none" };
  const left = task.deadline - now;
  if (left <= 0) return { text: "Overdue", tone: "late" };
  return { text: `Due in ${formatCountdown(left)}`, tone: left <= URGENT_MS ? "soon" : "normal" };
}