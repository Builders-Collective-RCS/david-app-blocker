import { Stack, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { Group, Row } from "../components/ui";
import { fmtDate, fmtTime } from "../lib/format";
import { Session, formatDuration, getSessions } from "../lib/sessions";
import { colors } from "../lib/theme";

const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`);

export default function Reports() {
  const router = useRouter();
  const [sessions, setSessions] = useState<Session[]>([]);

  useFocusEffect(
    useCallback(() => {
      getSessions().then((s) => setSessions([...s].reverse()));
    }, []),
  );

  return (
    <>
      <Stack.Screen options={{ title: "Reports", headerLargeTitle: true }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        {sessions.length === 0 ? (
          <Text style={styles.empty}>Finished sessions and scheduled locks show up here.</Text>
        ) : (
          <Group>
            {sessions.map((s) => (
              <Row
                key={s.endedAt}
                title={`${fmtDate(s.startedAt)}${s.kind === "schedule" ? " · Scheduled" : ""}`}
                subtitle={`${fmtTime(s.startedAt)} – ${fmtTime(s.endedAt)} · ${formatDuration(s.durationMin)}`}
                value={signed(s.score)}
                valueColor={s.score >= 0 ? colors.good : colors.bad}
                chevron
                onPress={() => router.push({ pathname: "/report", params: { id: String(s.endedAt) } })}
              />
            ))}
          </Group>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingBottom: 40 },
  empty: { color: colors.secondary, fontSize: 16, textAlign: "center", marginTop: 60 },
});
