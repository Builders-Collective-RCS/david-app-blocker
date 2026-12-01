// UPDATED: src/app/tutorial.tsx (replace the whole file)
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Group, Pad } from "../components/ui";
import { track } from "../lib/analytics";
import { getChipLink } from "../lib/link";
import { colors, useHex } from "../lib/theme";

type Extra = "apps" | "link" | "shortcuts";
type Step = { title: string; body: string; extra?: Extra };

const SETUP: Step[] = [
  {
    title: "Meet your Chip",
    body: "Chip blocks the apps you choose until you tap your NFC tag to your iPhone. Setup takes about two minutes, and you’ll need your tag handy.",
  },
  {
    title: "Choose your apps",
    body: "Pick the apps your Chip should lock. You can change this any time between sessions.",
    extra: "apps",
  },
  {
    title: "Copy your link",
    body: "Your tag will open this link every time you tap it. Copy it now, you’ll paste it in a moment.",
    extra: "link",
  },
  {
    title: "Create the automation",
    body: "1. Open Shortcuts and tap Automation.\n2. Tap +, then choose NFC.\n3. Tap Scan and hold your tag to the top back of your iPhone. Give it a name.\n4. Tap Next, then Add Action and choose Open URLs.\n5. Paste your link into the URL field.",
    extra: "shortcuts",
  },
  {
    title: "Run it immediately",
    body: "Tap Next, then choose Run Immediately so it doesn’t ask for confirmation every time. Tap Done.",
  },
  {
    title: "Try it",
    body: "Tap your tag to your iPhone. Chip should open and ask what you’re working on. If nothing happens, wake your phone first and hold the tag near the top back for a second.",
  },
];

const REPLACE: Step[] = [
  {
    title: "Replace a tag",
    body: "Use this if you lost your tag or got a new one. If you’re in the middle of a session and can’t reach the old tag, use Emergency unlock on the home screen first.",
  },
  {
    title: "Delete the old automation",
    body: "In Shortcuts, open Automation and find your Chip automation. Tap it and choose Delete Automation. Don’t skip this: until it’s deleted, the old tag can still start and stop sessions.",
    extra: "shortcuts",
  },
  {
    title: "Copy your link",
    body: "Copy your link again for the new automation.",
    extra: "link",
  },
  {
    title: "Create a new automation",
    body: "1. In Shortcuts, tap Automation, then +, then NFC.\n2. Tap Scan and hold your new tag to the top back of your iPhone.\n3. Tap Next, then Add Action and choose Open URLs.\n4. Paste your link, tap Next, choose Run Immediately, then Done.",
    extra: "shortcuts",
  },
  {
    title: "Try it",
    body: "Tap the new tag to your iPhone. Chip should open and ask what you’re working on.",
  },
];

export default function Tutorial() {
  const router = useRouter();
  const hex = useHex();
  const insets = useSafeAreaInsets();
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const replacing = topic === "replace";
  const steps = replacing ? REPLACE : SETUP;
  const [i, setI] = useState(0);
  const [copied, setCopied] = useState(false);
  const step = steps[i];
  const last = i === steps.length - 1;
  const link = getChipLink();

  // Logs each step the user reaches, so Amplitude can show where people stop.
  useEffect(() => {
    track("Tutorial Step Viewed", {
      step: i + 1,
      stepName: step.title.toLowerCase().replace(/[^a-z]+/g, "_").replace(/^_|_$/g, ""),
      topic: replacing ? "replace" : "setup",
    });
  }, [i, replacing]);

  const leave = async () => {
    await AsyncStorage.setItem("chip:onboarded", "1");
    router.replace("/");
  };

  const finish = async () => {
    track("Tutorial Completed", { topic: replacing ? "replace" : "setup" });
    await leave();
  };

  const skip = async () => {
    track("Tutorial Skipped", { step: i + 1, topic: replacing ? "replace" : "setup" });
    await leave();
  };

  const copy = async () => {
    await Clipboard.setStringAsync(link);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCopied(true);
  };

  const openShortcuts = async () => {
    try {
      await Linking.openURL("shortcuts://");
    } catch {
      // If it can't open, the user can still open the app by hand.
    }
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          title: replacing ? "Replace a Tag" : "Guide",
          headerBackVisible: false,
          headerRight: () => (
            <Pressable onPress={skip} hitSlop={12}>
              <Text style={[styles.headerBtn, { color: hex.accent }]}>{replacing ? "Close" : "Skip"}</Text>
            </Pressable>
          ),
        }}
      />

      <View style={styles.dots}>
        {steps.map((_, n) => (
          <View key={n} style={[styles.dot, { backgroundColor: n <= i ? colors.accent : colors.fill }]} />
        ))}
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.count}>
          Step {i + 1} of {steps.length}
        </Text>
        <Text style={styles.title}>{step.title}</Text>
        <Text style={styles.body}>{step.body}</Text>

        {step.extra === "link" && (
          <Group>
            <Pad>
              <Text style={styles.link} selectable>
                {link}
              </Text>
            </Pad>
            <Pad style={styles.btnPad}>
              <Button label={copied ? "Copied" : "Copy link"} kind="tinted" onPress={copy} />
            </Pad>
          </Group>
        )}

        {step.extra === "apps" && (
          <View style={styles.extra}>
            <Button label="Choose apps" kind="tinted" onPress={() => router.push("/select")} />
          </View>
        )}

        {step.extra === "shortcuts" && (
          <View style={styles.extra}>
            <Button label="Open Shortcuts" kind="tinted" onPress={openShortcuts} />
          </View>
        )}

        {i === 0 && !replacing && (
          <View style={styles.extra}>
            <Button
              label="Replace a lost tag"
              kind="plain"
              onPress={() => router.replace({ pathname: "/tutorial", params: { topic: "replace" } })}
            />
          </View>
        )}
      </ScrollView>

      <View style={{ paddingBottom: insets.bottom + 8 }}>
        <Button label={last ? "Done" : "Next"} onPress={last ? finish : () => setI(i + 1)} />
        {i > 0 && <Button label="Back" kind="plain" onPress={() => setI(i - 1)} style={{ marginTop: 6 }} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16 },
  headerBtn: { fontSize: 17 },
  dots: { flexDirection: "row", gap: 6, marginTop: 8 },
  dot: { flex: 1, height: 4, borderRadius: 2 },
  content: { flexGrow: 1, justifyContent: "center", paddingVertical: 24 },
  count: { color: colors.secondary, fontSize: 15, fontWeight: "600", marginBottom: 8 },
  title: { color: colors.label, fontSize: 32, fontWeight: "700" },
  body: { color: colors.secondary, fontSize: 17, lineHeight: 26, marginTop: 14 },
  link: { color: colors.label, fontSize: 18, fontWeight: "600" },
  btnPad: { paddingVertical: 8 },
  extra: { marginTop: 20 },
});