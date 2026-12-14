import * as Haptics from "expo-haptics";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Accelerometer } from "expo-sensors";
import { useEffect, useMemo, useRef, useState } from "react";
import { LayoutChangeEvent, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import {
  CHASE_TAPS,
  ChallengeId,
  HOLD_SECONDS,
  Level,
  MIRROR_LINES,
  MIRROR_SECONDS,
  SHAKE_TARGET,
  makeProblems,
  pickSentence,
} from "../lib/challenges";
import { colors } from "../lib/theme";
import { Button, ProgressBar } from "./ui";

type Props = { id: ChallengeId; level: Level; onComplete: () => void };

export function ChallengeRunner({ id, level, onComplete }: Props) {
  switch (id) {
    case "shake":
      return <Shake level={level} onComplete={onComplete} />;
    case "type":
      return <TypeIt level={level} onComplete={onComplete} />;
    case "math":
      return <Math2 level={level} onComplete={onComplete} />;
    case "hold":
      return <Hold level={level} onComplete={onComplete} />;
    case "chase":
      return <Chase level={level} onComplete={onComplete} />;
    case "mirror":
      return <Mirror level={level} onComplete={onComplete} />;
  }
}

// Calls onComplete exactly once, even if the condition stays true.
function useOnce(done: boolean, fn: () => void) {
  const fired = useRef(false);
  useEffect(() => {
    if (done && !fired.current) {
      fired.current = true;
      fn();
    }
  }, [done, fn]);
}

function Shake({ level, onComplete }: Omit<Props, "id">) {
  const target = SHAKE_TARGET[level];
  const [count, setCount] = useState(0);
  const last = useRef(0);

  useEffect(() => {
    Accelerometer.setUpdateInterval(80);
    const sub = Accelerometer.addListener(({ x, y, z }) => {
      const magnitude = Math.sqrt(x * x + y * y + z * z); // about 1 when still
      const now = Date.now();
      if (magnitude > 2.2 && now - last.current > 200) {
        last.current = now;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setCount((c) => c + 1);
      }
    });
    return () => sub.remove();
  }, []);

  useOnce(count >= target, onComplete);

  return (
    <View style={styles.box}>
      <Text style={styles.big}>{Math.min(count, target)}</Text>
      <Text style={styles.sub}>of {target} shakes. Shake your phone hard.</Text>
      <View style={styles.bar}>
        <ProgressBar fraction={count / target} color={colors.accent} track={colors.fill} />
      </View>
    </View>
  );
}

const normalize = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

function TypeIt({ level, onComplete }: Omit<Props, "id">) {
  const sentence = useMemo(() => pickSentence(level), [level]);
  const [text, setText] = useState("");
  const matches = normalize(text) === normalize(sentence);

  useOnce(matches, onComplete);

  return (
    <View style={styles.box}>
      <Text style={styles.sub}>Type this exactly:</Text>
      <Text style={styles.sentence}>{sentence}</Text>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        autoCorrect={false}
        autoCapitalize="none"
        spellCheck={false}
        contextMenuHidden
        placeholder="Start typing…"
        placeholderTextColor={colors.tertiary}
        style={styles.textarea}
      />
    </View>
  );
}

function Math2({ level, onComplete }: Omit<Props, "id">) {
  const [round, setRound] = useState(0); // a wrong answer starts a fresh set
  const problems = useMemo(() => makeProblems(level), [level, round]); // eslint-disable-line react-hooks/exhaustive-deps
  const [index, setIndex] = useState(0);
  const [input, setInput] = useState("");
  const [note, setNote] = useState("");

  useOnce(index >= problems.length, onComplete);
  if (index >= problems.length) return <View style={styles.box} />;

  const check = () => {
    if (Number(input.trim()) === problems[index].answer) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setIndex(index + 1);
      setNote("");
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setNote("Wrong. Back to the start with new problems.");
      setIndex(0);
      setRound((r) => r + 1);
    }
    setInput("");
  };

  return (
    <View style={styles.box}>
      <Text style={styles.sub}>
        Problem {index + 1} of {problems.length}. One mistake and you start over.
      </Text>
      <Text style={styles.big}>{problems[index].text}</Text>
      <TextInput
        value={input}
        onChangeText={setInput}
        keyboardType="number-pad"
        placeholder="Answer"
        placeholderTextColor={colors.tertiary}
        style={styles.answer}
        onSubmitEditing={check}
        autoFocus
      />
      {!!note && <Text style={styles.warn}>{note}</Text>}
      <Button label="Check" onPress={check} disabled={input.trim() === ""} style={styles.fullBtn} />
    </View>
  );
}

function Hold({ level, onComplete }: Omit<Props, "id">) {
  const total = HOLD_SECONDS[level];
  const [held, setHeld] = useState(0);
  const startedAt = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const stop = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
    startedAt.current = null;
    setHeld(0); // let go and the clock resets
  };

  const begin = () => {
    startedAt.current = Date.now();
    timer.current = setInterval(() => {
      if (startedAt.current) setHeld((Date.now() - startedAt.current) / 1000);
    }, 100);
  };

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const done = held >= total;
  useOnce(done, () => {
    if (timer.current) clearInterval(timer.current);
    onComplete();
  });

  return (
    <View style={styles.box}>
      <Text style={styles.big}>{Math.max(0, Math.ceil(total - held))}s</Text>
      <Text style={styles.sub}>Keep your finger down. If you let go, the clock starts over.</Text>
      <Pressable onPressIn={begin} onPressOut={stop} style={styles.holdBtn}>
        <Text style={styles.holdText}>HOLD</Text>
      </Pressable>
      <View style={styles.bar}>
        <ProgressBar fraction={held / total} color={colors.accent} track={colors.fill} />
      </View>
    </View>
  );
}

// Look at yourself for 30 seconds. The front camera is only a mirror:
// nothing is recorded, saved or sent anywhere.
function Mirror({ level, onComplete }: Omit<Props, "id">) {
  const [permission, requestPermission] = useCameraPermissions();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) requestPermission();
  }, [permission, requestPermission]);

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [startedAt]);

  const elapsed = startedAt === null ? 0 : (now - startedAt) / 1000;
  useOnce(elapsed >= MIRROR_SECONDS, onComplete);

  if (!permission) return <View style={styles.box} />;

  // Camera turned off for Chip in iOS Settings: do a hold instead, so you can't skip it.
  if (!permission.granted && !permission.canAskAgain) return <Hold level={level} onComplete={onComplete} />;
  if (!permission.granted) return <View style={styles.box} />;

  const line = MIRROR_LINES[Math.min(MIRROR_LINES.length - 1, Math.floor(elapsed / 6))];

  return (
    <View style={styles.box}>
      <Text style={styles.big}>{Math.max(0, Math.ceil(MIRROR_SECONDS - elapsed))}s</Text>
      <Text style={styles.sub}>{line}</Text>
      <View style={styles.mirror}>
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="front"
          mirror
          onCameraReady={() => {
            setStartedAt(Date.now());
            setNow(Date.now());
          }}
        />
      </View>
      <View style={styles.bar}>
        <ProgressBar fraction={elapsed / MIRROR_SECONDS} color={colors.accent} track={colors.fill} />
      </View>
    </View>
  );
}

const DOT = 68;

function Chase({ level, onComplete }: Omit<Props, "id">) {
  const target = CHASE_TAPS[level];
  const [taps, setTaps] = useState(0);
  const [size, setSize] = useState({ w: 0, h: 0 });
  const [pos, setPos] = useState({ x: 0, y: 0 });

  const move = (w: number, h: number) =>
    setPos({ x: Math.random() * Math.max(1, w - DOT), y: Math.random() * Math.max(1, h - DOT) });

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setSize({ w: width, h: height });
    move(width, height);
  };

  useOnce(taps >= target, onComplete);

  return (
    <View style={styles.chaseWrap}>
      <Text style={styles.sub}>
        {Math.min(taps, target)} of {target}. Tap the dot. It moves every time.
      </Text>
      <View style={styles.arena} onLayout={onLayout}>
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setTaps((t) => t + 1);
            move(size.w, size.h);
          }}
          style={[styles.dot, { left: pos.x, top: pos.y }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: "center", alignSelf: "stretch" },
  big: { color: colors.label, fontSize: 56, fontWeight: "700", marginVertical: 10 },
  sub: { color: colors.secondary, fontSize: 16, lineHeight: 22, textAlign: "center", maxWidth: 320 },
  bar: { alignSelf: "stretch", marginTop: 24, paddingHorizontal: 24 },
  sentence: { color: colors.label, fontSize: 19, lineHeight: 27, fontWeight: "600", textAlign: "center", marginVertical: 16 },
  textarea: {
    alignSelf: "stretch",
    minHeight: 110,
    backgroundColor: colors.card,
    borderRadius: 14,
    borderCurve: "continuous",
    padding: 14,
    color: colors.label,
    fontSize: 17,
    textAlignVertical: "top",
  },
  answer: {
    alignSelf: "stretch",
    backgroundColor: colors.card,
    borderRadius: 14,
    borderCurve: "continuous",
    padding: 14,
    color: colors.label,
    fontSize: 24,
    textAlign: "center",
    marginTop: 8,
  },
  warn: { color: colors.bad, fontSize: 15, marginTop: 12, textAlign: "center" },
  fullBtn: { alignSelf: "stretch", marginTop: 14 },
  holdBtn: {
    width: 190,
    height: 190,
    borderRadius: 95,
    backgroundColor: colors.accent,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 26,
  },
  holdText: { color: colors.onAccent, fontSize: 26, fontWeight: "800", letterSpacing: 2 },
  mirror: {
    width: 260,
    height: 340,
    borderRadius: 24,
    borderCurve: "continuous",
    overflow: "hidden",
    marginTop: 18,
    backgroundColor: colors.card,
  },
  chaseWrap: { alignSelf: "stretch", flex: 1 },
  arena: { flex: 1, marginTop: 14, backgroundColor: colors.card, borderRadius: 18, borderCurve: "continuous", overflow: "hidden" },
  dot: { position: "absolute", width: DOT, height: DOT, borderRadius: DOT / 2, backgroundColor: colors.accent },
});