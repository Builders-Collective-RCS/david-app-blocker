import { useCameraPermissions } from "expo-camera";
import Constants from "expo-constants";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Linking, Switch } from "react-native";
import { TabScreen } from "../../components/TabScreen";
import { Group, Row } from "../../components/ui";
import { track, analyticsStatus, isAnalyticsEnabled, sendTestEvent, setAnalyticsEnabled } from "../../lib/analytics";
import { eveningReminderOn, setEveningReminderOn } from "../../lib/eveningReminder";
import { refreshStreakWidget } from "../../lib/streak";
import { getCameraChallengeOn, setCameraChallengeOn } from "../../lib/challenges";

// Put the address of your privacy policy page here, for example
// "https://your-site.pages.dev/privacy.html". While it is empty, the row is hidden.
const PRIVACY_URL = "";

export default function Settings() {
  const router = useRouter();
  const [sharing, setSharing] = useState(true);
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraNote, setCameraNote] = useState("");
  const [analyticsNote, setAnalyticsNote] = useState("");
  const [evening, setEvening] = useState(true);
  const [, requestCamera] = useCameraPermissions();

  useFocusEffect(
    useCallback(() => {
      isAnalyticsEnabled().then(setSharing);
      getCameraChallengeOn().then(setCameraOn);
      eveningReminderOn().then(setEvening);
    }, []),
  );

  const toggleSharing = (on: boolean) => {
    setSharing(on);
    setAnalyticsEnabled(on);
  };

  const toggleEvening = async (on: boolean) => {
    setEvening(on);
    track("Evening Reminder Toggled", { on });
    await setEveningReminderOn(on);
    await refreshStreakWidget(); // reschedules (or clears) the reminder
  };

  const toggleCamera = async (on: boolean) => {
    setCameraNote("");
    if (!on) {
      setCameraOn(false);
      track("Camera Challenge Toggled", { on: false });
      return setCameraChallengeOn(false);
    }
    // Only turns on if you allow the camera.
    const permission = await requestCamera();
    if (!permission.granted) {
      setCameraNote("Chip needs camera access for this. You can allow it in the iPhone’s Settings app.");
      return;
    }
    setCameraOn(true);
    await setCameraChallengeOn(true);
    track("Camera Challenge Toggled", { on: true });
  };

  return (
    <TabScreen title="Settings">
      <Group
        title="Camera challenge"
        footer={
          cameraNote ||
          "Adds “Face yourself” to the tasks you can roll when ending early: 30 seconds of looking at yourself in the front camera. Nothing is recorded, saved or sent anywhere."
        }
      >
        <Row title="Use the camera" right={<Switch value={cameraOn} onValueChange={toggleCamera} />} />
      </Group>

      <Group
        title="Reminders"
        footer="At 8 PM, if you haven’t reached your daily goal yet, Chip sends one nudge to keep your streak."
      >
        <Row title="Evening streak reminder" right={<Switch value={evening} onValueChange={toggleEvening} />} />
      </Group>

      <Group title="Help">
        <Row title="Replay the full tour" chevron onPress={() => router.push("/tutorial")} />
        <Row title="Open the Guide" chevron onPress={() => router.push("/guide")} />
      </Group>

      <Group
        title="Privacy"
        footer="Chip sends anonymous events, like when a session starts and how long it lasts, to help improve the app. It never includes your apps, your tasks or anything you type."
      >
        <Row title="Share anonymous usage data" right={<Switch value={sharing} onValueChange={toggleSharing} />} />
        {PRIVACY_URL !== "" && <Row title="Privacy policy" chevron onPress={() => Linking.openURL(PRIVACY_URL)} />}
      </Group>

      {__DEV__ && (
        <Group
          title="Analytics (development only)"
          footer={analyticsNote || "Sends one test event right away. Check Amplitude’s User Lookup, or the Metro log."}
        >
          <Row
            title="Status"
            value={
              !analyticsStatus().keyFound
                ? "No API key"
                : analyticsStatus().ready
                  ? `Running (${analyticsStatus().zone})`
                  : "Starting"
            }
          />
          <Row title="Send test event" chevron onPress={async () => setAnalyticsNote(await sendTestEvent())} />
        </Group>
      )}

      <Group title="About">
        <Row title="Version" value={Constants.expoConfig?.version ?? ""} />
      </Group>
    </TabScreen>
  );
}