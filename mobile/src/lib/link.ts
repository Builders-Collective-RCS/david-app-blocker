import Constants from "expo-constants";

export function getChipLink(): string {
  const s = Constants.expoConfig?.scheme;
  const scheme = Array.isArray(s) ? s[0] : s;
  const bundleId = Constants.expoConfig?.ios?.bundleIdentifier ?? "chip";

  // Dev builds only know the bundle ID link until they're rebuilt on the Mac.
  if (__DEV__) return `${bundleId}://toggle`;

  return `${scheme ?? bundleId}://toggle`;
}