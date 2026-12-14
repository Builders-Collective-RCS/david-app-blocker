import { useRouter } from "expo-router";
import { StyleSheet, Text } from "react-native";
import { TabScreen } from "../../components/TabScreen";
import { Group, Pad, Row } from "../../components/ui";
import { colors } from "../../lib/theme";

// Short explanations of how each part of Chip works.
const HOW: { title: string; body: string }[] = [
  {
    title: "Sessions and score",
    body: "Pick a goal of 30 minutes, 1 hour or 2 hours. Reach it and you earn every minute. Stop early and you lose the minutes you missed. Every session gets a report in the Activity tab.",
  },
  {
    title: "Streaks and freezes",
    body: "Keep your apps blocked for your daily goal to keep your streak going. A freeze saves a missed day. You start with one and earn another every 7 days, up to 2.",
  },
  {
    title: "Ending early",
    body: "Before your goal you wait 10 seconds, then roll a random task: shake, type, math, hold, chase the dot, or look at yourself if you turned the camera on. You get one roll. If you walk away, you can’t roll again until your goal time is up. After your goal, you just wait the 10 seconds.",
  },
  {
    title: "Emergency unlock",
    body: "For when you can’t reach your Chip. It works once a day with Face ID or your passcode. It counts as ending early, and it works on sessions and scheduled locks.",
  },
  {
    title: "Schedules",
    body: "Lock your apps automatically at set times, like study hours or bedtime. They start and end on their own. Ending one early takes a rolled task. Set them up in the Goals tab.",
  },
  {
    title: "App limits",
    body: "Add up to 8 apps one at a time in Goals. After 30 minutes of use you get a notification, and at 60 minutes that app locks for 30 minutes. Roll a task to get it back sooner. These are separate from the apps your Chip blocks.",
  },
];

export default function Guide() {
  const router = useRouter();
  const open = (topic: string) => router.push({ pathname: "/tutorial", params: { topic } });

  return (
    <TabScreen title="Guide">
      <Group title="Step by step" footer="Walkthroughs you can open any time.">
        <Row title="Full tour" subtitle="Everything, from setup to streaks" chevron onPress={() => open("tour")} />
        <Row title="Set up your tag" subtitle="NFC tag and Shortcuts automation" chevron onPress={() => open("setup")} />
        <Row title="Set up app blocking" subtitle="Screen Time access and choosing apps" chevron onPress={() => open("blocking")} />
        <Row title="Lost or new tag" subtitle="Replace your Chip" chevron onPress={() => open("replace")} />
      </Group>

      <Group title="How Chip works">
        {HOW.map((h) => (
          <Pad key={h.title}>
            <Text style={styles.heading}>{h.title}</Text>
            <Text style={styles.body}>{h.body}</Text>
          </Pad>
        ))}
      </Group>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  heading: { color: colors.label, fontSize: 17, fontWeight: "600" },
  body: { color: colors.secondary, fontSize: 15, lineHeight: 22, marginTop: 4 },
});