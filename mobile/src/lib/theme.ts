// UPDATED: src/lib/theme.ts (replace the whole file)
// Uses iOS system colors, so every screen follows the phone's light/dark mode.
import { DynamicColorIOS, PlatformColor, useColorScheme } from "react-native";

const dyn = (light: string, dark: string) => DynamicColorIOS({ light, dark });

export const colors = {
  // System surfaces and text
  bg: PlatformColor("systemGroupedBackground"),
  card: PlatformColor("secondarySystemGroupedBackground"),
  fill: PlatformColor("tertiarySystemFill"),
  separator: PlatformColor("separator"),
  label: PlatformColor("label"),
  secondary: PlatformColor("secondaryLabel"),
  tertiary: PlatformColor("tertiaryLabel"),

  // Status colors
  good: PlatformColor("systemGreen"),
  bad: PlatformColor("systemRed"),
  warn: PlatformColor("systemOrange"),

  // Chip's brand: navy in light mode, amber in dark mode
  accent: dyn("#14304A", "#F2B544"),
  onAccent: dyn("#FFFFFF", "#14304A"),
  segmentOn: dyn("#FFFFFF", "#636366"),

  // The card shown while a session is running
  hero: dyn("#14304A", "#1E4467"),
  onHero: "#F3EBDD",
  onHeroMuted: "#9DB4C8",
  heroAccent: "#F2B544",
};

// Plain hex values for things that can't take dynamic colors (like icons).
export function useHex() {
  const dark = useColorScheme() === "dark";
  return {
    accent: dark ? "#F2B544" : "#14304A",
    chevron: dark ? "#48484A" : "#C7C7CC",
    muted: "#8E8E93",
  };
}

// Kept so any older import of `palette` still works.
export const palette = {
  navy: "#14304A",
  navyLight: "#1E4467",
  sand: "#F3EBDD",
  sandDark: "#E4D9C4",
  amber: "#F2B544",
  mutedBlue: "#9DB4C8",
  mutedSlate: "#6B7F91",
  good: "#5FB49C",
  bad: "#E5735F",
};