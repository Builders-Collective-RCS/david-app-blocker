import { HStack, Text, VStack } from "@expo/ui/swift-ui";
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  monospacedDigit,
} from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity } from "expo-widgets";

// A test Live Activity that proves lock screen activities work: it counts down
// to New Year's. Same rules as DummyWidget: the 'widget' line moves this
// function into the widget extension, so only @expo/ui/swift-ui works here and
// it cannot see anything outside the function. Props travel as JSON, so dates
// are passed as numbers (milliseconds) and turned back into Dates inside.
// The countdown text ticks on its own; the app never has to send updates.

type Props = { startedAt: number; endsAt: number };

function NyeLiveActivity(props: Props) {
  "widget";
  const range = { lower: new Date(props.startedAt), upper: new Date(props.endsAt) };
  return {
    banner: (
      <VStack modifiers={[activityBackgroundTint("#FF0000")]}>
        <Text modifiers={[font({ size: 13 }), foregroundStyle("#8E8E93")]}>
          Chip · New Year’s in
        </Text>
        <Text
          timerInterval={range}
          countsDown
          modifiers={[font({ weight: "bold", size: 28 }), monospacedDigit()]}
        />
      </VStack>
    ),
    compactLeading: <Text>🎆</Text>,
    compactTrailing: (
      <Text timerInterval={range} countsDown modifiers={[monospacedDigit()]} />
    ),
    minimal: <Text>🎆</Text>,
    expandedCenter: (
      <HStack>
        <Text>New Year’s in </Text>
        <Text timerInterval={range} countsDown modifiers={[monospacedDigit()]} />
      </HStack>
    ),
  };
}

const activity = createLiveActivity("NyeLiveActivity", NyeLiveActivity);

// Call on app open. iOS only lets the app start an activity while it is in the
// foreground. Reuses the running one instead of stacking duplicates.
export function showNyeLiveActivity() {
  try {
    const running = activity.getInstances();
    if (running.length > 0) {
      // Already showing. Send it a fresh update so it redraws with the latest
      // layout (a layout change only shows once the activity gets an update).
      const newYear = new Date(new Date().getFullYear() + 1, 0, 1);
      running.forEach((a) => a.update({ startedAt: Date.now(), endsAt: newYear.getTime() }));
      return;
    }
    const now = new Date();
    const newYear = new Date(now.getFullYear() + 1, 0, 1); // next Jan 1, 00:00 local
    activity.start({ startedAt: now.getTime(), endsAt: newYear.getTime() });
  } catch (e) {
    // Live Activities turned off in Settings, or an older iOS: just skip it.
    console.warn("NYE Live Activity not started", e);
  }
}
