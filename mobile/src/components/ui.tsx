// NEW: src/components/ui.tsx
import { SymbolView } from "expo-symbols";
import React, { ReactNode } from "react";
import { ColorValue, Pressable, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { colors, useHex } from "../lib/theme";

// A rounded white/gray card of rows, like the groups in iOS Settings.
export function Group({
  title,
  footer,
  children,
  style,
}: {
  title?: string;
  footer?: string;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const items = React.Children.toArray(children);
  return (
    <View style={[styles.groupWrap, style]}>
      {title ? <Text style={styles.groupTitle}>{title}</Text> : null}
      <View style={styles.card}>
        {items.map((child, i) => (
          <View key={i}>
            {child}
            {i < items.length - 1 && <View style={styles.sep} />}
          </View>
        ))}
      </View>
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

// Padding wrapper for custom content inside a Group.
export function Pad({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[styles.pad, style]}>{children}</View>;
}

export function Row({
  title,
  subtitle,
  value,
  valueColor,
  left,
  right,
  onPress,
  onLongPress,
  chevron,
  destructive,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  valueColor?: ColorValue;
  left?: ReactNode;
  right?: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  chevron?: boolean;
  destructive?: boolean;
}) {
  const hex = useHex();
  const content = (
    <View style={styles.row}>
      {left}
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, destructive && { color: colors.bad }]}>{title}</Text>
        {subtitle ? <Text style={styles.rowSub}>{subtitle}</Text> : null}
      </View>
      {value !== undefined && (
        <Text style={[styles.rowValue, valueColor ? { color: valueColor } : null]}>{value}</Text>
      )}
      {right}
      {chevron && <SymbolView name="chevron.right" size={13} tintColor={hex.chevron} />}
    </View>
  );
  if (!onPress && !onLongPress) return content;
  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => ({ opacity: pressed ? 0.55 : 1 })}
    >
      {content}
    </Pressable>
  );
}

export function Button({
  label,
  onPress,
  kind = "primary",
  disabled,
  style,
}: {
  label: string;
  onPress: () => void;
  kind?: "primary" | "tinted" | "plain" | "destructive";
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const bg: ColorValue = kind === "primary" ? colors.accent : kind === "plain" ? "transparent" : colors.fill;
  const fg: ColorValue =
    kind === "primary" ? colors.onAccent : kind === "destructive" ? colors.bad : colors.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: bg, opacity: disabled ? 0.4 : pressed ? 0.7 : 1 },
        style,
      ]}
    >
      <Text style={[styles.buttonText, { color: fg }]}>{label}</Text>
    </Pressable>
  );
}

// iOS-style segmented control.
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { label: string; value: T }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <View style={styles.seg}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={String(o.value)}
            onPress={() => onChange(o.value)}
            style={[styles.segItem, on && { backgroundColor: colors.segmentOn }]}
          >
            <Text style={[styles.segText, on && { fontWeight: "600" }]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ProgressBar({
  fraction,
  color,
  track,
}: {
  fraction: number;
  color: ColorValue;
  track: ColorValue;
}) {
  const pct = Math.max(0, Math.min(1, fraction)) * 100;
  return (
    <View style={[styles.track, { backgroundColor: track }]}>
      <View style={[styles.fill, { width: `${pct}%`, backgroundColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  groupWrap: { marginTop: 24 },
  groupTitle: { color: colors.secondary, fontSize: 13, marginLeft: 16, marginBottom: 7 },
  card: { backgroundColor: colors.card, borderRadius: 16, borderCurve: "continuous", overflow: "hidden" },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.separator, marginLeft: 16 },
  footer: { color: colors.secondary, fontSize: 13, lineHeight: 18, marginHorizontal: 16, marginTop: 7 },
  pad: { padding: 16 },
  row: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 12, minHeight: 48, gap: 12 },
  rowText: { flex: 1 },
  rowTitle: { color: colors.label, fontSize: 17 },
  rowSub: { color: colors.secondary, fontSize: 14, marginTop: 2 },
  rowValue: { color: colors.secondary, fontSize: 17 },
  button: { borderRadius: 14, borderCurve: "continuous", paddingVertical: 15, alignItems: "center" },
  buttonText: { fontSize: 17, fontWeight: "600" },
  seg: { flexDirection: "row", backgroundColor: colors.fill, borderRadius: 10, borderCurve: "continuous", padding: 2 },
  segItem: { flex: 1, paddingVertical: 8, alignItems: "center", borderRadius: 8, borderCurve: "continuous" },
  segText: { color: colors.label, fontSize: 15, fontWeight: "500" },
  track: { height: 6, borderRadius: 3, overflow: "hidden" },
  fill: { height: 6, borderRadius: 3 },
});