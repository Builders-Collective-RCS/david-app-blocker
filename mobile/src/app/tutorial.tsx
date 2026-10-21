import { useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getChipLink } from "../lib/link";
import { palette } from "../lib/theme";

type Extra = "apps" | "link" | "shortcuts";
type Step = { title: string; body: string; extra?: Extra };

const SETUP: Step[] = [
    {
        title: "Meet your Chip",
        body: "Chip blocks the apps you choose until you tap your NFC tag to your iPhone. Setup takes about two minutes, and you'll need your tag handy.",
    },
    {
        title: "Choose your apps",
        body: "Pick the apps your Chip should lock. You can change this any time between sessions.",
        extra: "apps",
    },
    {
        title: "Copy your link",
        body: "Your tag will open this link every time you tap it. Copy it now, you'll paste it in a moment.",
        extra: "link",
    },
    {
        title: "Create the automation",
        body: "1. Open Shortcuts and tap Automation.\n2. Tap +, then choose NFC.\n3. Tap Scan and hold your tag to the top back of your iPhone. Give it a name.\n4. Tap Next, then Add Action and choose Open URLs.\n5. Paste your link into the URL field.",
        extra: "shortcuts",
    },
    {
        title: "Run it immediately",
        body: "Tap Next, then choose Run Immediately so it doesn't ask for confirmation every time. Tap Done.",
    },
    {
        title: "Try it",
        body: "Tap your tag to your iPhone. Chip should open and ask how long you want to focus. If nothing happens, wake your phone first and hold the tag near the top back for a second.",
    },
];

const REPLACE: Step[] = [
    {
        title: "Replace a tag",
        body: "Use this if you lost your tag or got a new one. If you're in the middle of a session and can't reach the old tag, use Emergency unlock on the home screen first.",
    },
    {
        title: "Delete the old automation",
        body: "In Shortcuts, open Automation and find your Chip automation. Tap it and choose Delete Automation. Don't skip this: until it's deleted, the old tag can still start and stop sessions.",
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
        body: "Tap the new tag to your iPhone. Chip should open and ask how long you want to focus.",
    },
];

export default function Tutorial() {
    const router = useRouter();
    const { topic } = useLocalSearchParams<{ topic?: string }>();
    const steps = topic === "replace" ? REPLACE : SETUP;
    const [i, setI] = useState(0);
    const [copied, setCopied] = useState(false);
    const step = steps[i];
    const last = i === steps.length - 1;
    const link = getChipLink();

    const finish = async () => {
        await AsyncStorage.setItem("chip:onboarded", "1");
        router.replace("/");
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
        <SafeAreaView style={styles.screen}>
            <Stack.Screen options={{ headerShown: false }} />

            <View style={styles.header}>
                <Text style={styles.count}>
                    Step {i + 1} of {steps.length}
                </Text>
                <Pressable onPress={finish} hitSlop={12}>
                    <Text style={styles.skip}>{topic === "replace" ? "Close" : "Skip"}</Text>
                </Pressable>
            </View>

            <View style={styles.dots}>
                {steps.map((_, n) => (
                    <View key={n} style={[styles.dot, n <= i && styles.dotOn]} />
                ))}
            </View>

            <ScrollView contentContainerStyle={styles.content}>
                <Text style={styles.title}>{step.title}</Text>
                <Text style={styles.body}>{step.body}</Text>

                {step.extra === "link" && (
                    <View style={styles.linkBox}>
                        <Text style={styles.linkText} selectable>
                            {link}
                        </Text>
                        <Pressable onPress={copy} style={styles.small}>
                            <Text style={styles.smallText}>{copied ? "Copied" : "Copy link"}</Text>
                        </Pressable>
                    </View>
                )}

                {step.extra === "apps" && (
                    <Pressable onPress={() => router.push("/select")} style={styles.small}>
                        <Text style={styles.smallText}>Choose apps</Text>
                    </Pressable>
                )}

                {step.extra === "shortcuts" && (
                    <Pressable onPress={openShortcuts} style={styles.small}>
                        <Text style={styles.smallText}>Open Shortcuts</Text>
                    </Pressable>
                )}
                {i === 0 && topic !== "replace" && (
                    <Pressable
                        onPress={() => router.replace({ pathname: "/tutorial", params: { topic: "replace" } })}
                        style={styles.outline}
                    >
                        <Text style={styles.outlineText}>Replace a lost tag</Text>
                    </Pressable>
                )}
            </ScrollView>

            <Pressable
                onPress={last ? finish : () => setI(i + 1)}
                style={({ pressed }) => [styles.primary, { opacity: pressed ? 0.85 : 1 }]}
            >
                <Text style={styles.primaryText}>{last ? "Done" : "Next"}</Text>
            </Pressable>
            {i > 0 && (
                <Pressable onPress={() => setI(i - 1)} style={styles.back}>
                    <Text style={styles.backText}>Back</Text>
                </Pressable>
            )}
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: palette.navy, paddingHorizontal: 28, paddingBottom: 16 },
    header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 8 },
    count: { color: palette.mutedBlue, fontSize: 15, fontWeight: "700", letterSpacing: 0.4 },
    skip: { color: palette.mutedBlue, fontSize: 16, fontWeight: "600" },
    dots: { flexDirection: "row", gap: 6, marginTop: 14 },
    dot: { flex: 1, height: 4, borderRadius: 2, backgroundColor: palette.navyLight },
    dotOn: { backgroundColor: palette.amber },
    content: { flexGrow: 1, justifyContent: "center", paddingVertical: 24 },
    title: { color: palette.sand, fontSize: 34, fontWeight: "800", letterSpacing: -0.8 },
    body: { color: palette.mutedBlue, fontSize: 17, lineHeight: 26, marginTop: 14 },
    linkBox: { backgroundColor: palette.navyLight, borderRadius: 16, padding: 16, marginTop: 24 },
    linkText: { color: palette.sand, fontSize: 18, fontWeight: "700" },
    small: {
        alignSelf: "flex-start",
        backgroundColor: palette.navyLight,
        borderRadius: 14,
        paddingVertical: 12,
        paddingHorizontal: 18,
        marginTop: 18,
    },
    smallText: { color: palette.amber, fontSize: 16, fontWeight: "700" },
    primary: { backgroundColor: palette.amber, borderRadius: 18, paddingVertical: 18, alignItems: "center" },
    primaryText: { color: palette.navy, fontSize: 17, fontWeight: "700" },
    back: { paddingVertical: 16, alignItems: "center" },
    backText: { color: palette.sand, fontSize: 16, fontWeight: "600" },
    outline: { borderWidth: 1.5, borderColor: palette.amber, borderRadius: 18, paddingVertical: 16, alignItems: "center", marginTop: 32 },
    outlineText: { color: palette.amber, fontSize: 17, fontWeight: "700" },
});