import * as Haptics from "expo-haptics";
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, Text, View } from "react-native";
import { ChallengeId, ChallengeItem } from "../lib/challenges";
import { colors } from "../lib/theme";

const ROW_H = 72;
const REPEATS = 10; // how many times the list is repeated so the reel has room to spin

// An arcade-style reel: the tasks scroll past, slow down and land on `winner`.
// Uses React Native's own Animated so every tick can give a little haptic click.
export function Roller({
  choices,
  winner,
  onDone,
}: {
  choices: ChallengeItem[];
  winner: ChallengeId;
  onDone: () => void;
}) {
  const y = useRef(new Animated.Value(ROW_H)).current; // item 0 starts in the middle row
  const lastIndex = useRef(0);
  const items = Array.from({ length: REPEATS }, () => choices).flat();
  const winnerIndex = choices.findIndex((c) => c.id === winner);
  const finalIndex = (REPEATS - 2) * choices.length + winnerIndex;

  useEffect(() => {
    const id = y.addListener(({ value }) => {
      const idx = Math.round((ROW_H - value) / ROW_H);
      if (idx !== lastIndex.current) {
        lastIndex.current = idx;
        Haptics.selectionAsync();
      }
    });
    const anim = Animated.timing(y, {
      toValue: ROW_H - finalIndex * ROW_H,
      duration: 4200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false, // needed so the listener above fires every frame
    });
    anim.start(({ finished }) => {
      if (!finished) return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      onDone();
    });
    return () => {
      y.removeListener(id);
      anim.stop();
    };
    // Runs once per mount: the winner is decided before the reel appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.machine}>
      <View style={styles.window}>
        <Animated.View style={{ transform: [{ translateY: y }] }}>
          {items.map((c, i) => (
            <View key={i} style={styles.row}>
              <Text style={styles.rowText}>{c.title}</Text>
            </View>
          ))}
        </Animated.View>
        {/* The band the reel lands in */}
        <View pointerEvents="none" style={styles.band} />
        <Text pointerEvents="none" style={[styles.arrow, { left: 8 }]}>
          ▶
        </Text>
        <Text pointerEvents="none" style={[styles.arrow, { right: 8 }]}>
          ◀
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  machine: {
    alignSelf: "stretch",
    backgroundColor: colors.hero,
    borderRadius: 24,
    borderCurve: "continuous",
    padding: 10,
  },
  window: {
    height: ROW_H * 3,
    overflow: "hidden",
    borderRadius: 16,
    borderCurve: "continuous",
    backgroundColor: colors.card,
  },
  row: { height: ROW_H, alignItems: "center", justifyContent: "center" },
  rowText: { color: colors.label, fontSize: 26, fontWeight: "700" },
  band: {
    position: "absolute",
    top: ROW_H,
    left: 0,
    right: 0,
    height: ROW_H,
    borderTopWidth: 3,
    borderBottomWidth: 3,
    borderColor: colors.heroAccent,
  },
  arrow: { position: "absolute", top: ROW_H + 24, color: colors.heroAccent, fontSize: 20 },
});