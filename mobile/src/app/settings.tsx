// NEW: src/app/settings.tsx
import Constants from "expo-constants";
import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, ScrollView, StyleSheet, Switch } from "react-native";
import { Group, Row } from "../components/ui";
import { isAnalyticsEnabled, setAnalyticsEnabled } from "../lib/analytics";
import { getActive } from "../lib/sessions";

// Put the address of your privacy policy page here, for example
// "https://your-site.pages.dev/privacy.html". While it is empty, the row is hidden.
const PRIVACY_URL = "";

export default function Settings() {
  const router = useRouter();
  const [sharing, setSharing] = useState(true);
  const [inSession, setInSession] = useState(false);

  useFocusEffect(
    useCallback(() => {
      isAnalyticsEnabled().then(setSharing);
      getActive().then((a) => setInSession(!!a));
    }, []),
  );

  const toggleSharing = (on: boolean) => {
    setSharing(on);
    setAnalyticsEnabled(on);
  };

  return (
    <>
      <Stack.Screen options={{ title: "Settings", headerLargeTitle: true }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Group
          title="Focus"
          footer={inSession ? "Apps can’t be changed while a session is running." : undefined}
        >
          {!inSession && <Row title="Choose apps" chevron onPress={() => router.push("/select")} />}
          <Row title="Setup guide" chevron onPress={() => router.push("/tutorial")} />
          <Row
            title="Replace a lost tag"
            chevron
            onPress={() => router.push({ pathname: "/tutorial", params: { topic: "replace" } })}
          />
        </Group>

        <Group
          title="Privacy"
          footer="Chip sends anonymous events, like when a session starts and how long it lasts, to help improve the app. It never includes your apps, your tasks or anything you type."
        >
          <Row
            title="Share anonymous usage data"
            right={<Switch value={sharing} onValueChange={toggleSharing} />}
          />
          {PRIVACY_URL !== "" && (
            <Row title="Privacy policy" chevron onPress={() => Linking.openURL(PRIVACY_URL)} />
          )}
        </Group>

        <Group title="About">
          <Row title="Version" value={Constants.expoConfig?.version ?? ""} />
        </Group>
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },
});