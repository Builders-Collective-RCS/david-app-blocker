import { ProgressView, Text, VStack } from "@expo/ui/swift-ui";
import {
  activityBackgroundTint,
  font,
  foregroundStyle,
  frame,
  labelsHidden,
  lineLimit,
  monospacedDigit,
  multilineTextAlignment,
  padding,
  progressViewStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { createLiveActivity } from "expo-widgets";
import { lockScreenQuote } from "../lib/quotes";

// The lock screen / Dynamic Island view of a running focus session.
//
// The registered name below stays "NyeLiveActivity" on purpose: it was set up
// in the native build for the New Year's test, and renaming it would need a new
// build. Only the name is old; everything else here is the session timer.
//
// Rules for code inside a 'widget' function: only @expo/ui/swift-ui works, no
// hooks or state, and nothing declared outside the function (put constants
// inside). Props travel as JSON, so times are milliseconds. The timers tick on
// their own, so the app never has to send updates while a session runs.

type Props = { startedAt: number; goalAt: number; quote: string };

function SessionLiveActivity(props: Props) {
  "widget";
  const HOURS_8 = 8 * 3600 * 1000;
  // Full width with centred text, so everything sits in the middle.
  const center = [frame({ maxWidth: 10000, alignment: "center" }), multilineTextAlignment("center")];
  const started = new Date(props.startedAt);
  const progress = { lower: started, upper: new Date(props.goalAt) };
  const elapsed = { lower: started, upper: new Date(props.startedAt + HOURS_8) };
  return {
    banner: (
      <VStack spacing={6} modifiers={[activityBackgroundTint("#0E0E10"), padding({ vertical: 14, horizontal: 16 })]}>
        <Text modifiers={[font({ weight: "semibold", size: 14 }), foregroundStyle("#F2B544"), ...center, padding({ top: 4, bottom: 2 })]}>
          Chip · Focus session
        </Text>
        <Text
          date={started}
          dateStyle="relative"
          modifiers={[font({ weight: "bold", size: 30 }), foregroundStyle("#FFFFFF"), ...center]}
        />
        <ProgressView
          timerInterval={progress}
          countsDown={false}
          modifiers={[progressViewStyle("linear"), tint("#F2B544"), labelsHidden()]}
        />
        <Text modifiers={[font({ size: 13 }), foregroundStyle("#E3E8EE"), ...center, lineLimit(2)]}>“{props.quote}”</Text>
        <Text modifiers={[font({ size: 12 }), foregroundStyle("#8E8E93"), ...center, padding({ top: 2, bottom: 4 })]}>
          Tap your Chip to end the session.
        </Text>
      </VStack>
    ),
    compactLeading: <Text modifiers={[foregroundStyle("#F2B544")]}>Chip</Text>,
    compactTrailing: <Text timerInterval={elapsed} countsDown={false} modifiers={[monospacedDigit()]} />,
    minimal: <Text modifiers={[foregroundStyle("#F2B544")]}>●</Text>,
    expandedCenter: (
      <VStack>
        <Text
          date={started}
          dateStyle="relative"
          modifiers={[font({ weight: "bold", size: 26 }), foregroundStyle("#FFFFFF")]}
        />
        <Text modifiers={[font({ size: 13 }), foregroundStyle("#AEB8C2")]}>in focus</Text>
      </VStack>
    ),
  };
}

const activity = createLiveActivity("NyeLiveActivity", SessionLiveActivity);

// Shows the running session on the lock screen. iOS only lets an app start a
// Live Activity while it is open, so this is skipped (quietly) otherwise.
// Reuses a running one instead of stacking duplicates.
export function showSessionActivity(startedAt: number, goalMin: number) {
  try {
    const props = { startedAt, goalAt: startedAt + goalMin * 60000, quote: lockScreenQuote(startedAt) }; // same quote every time for one session
    // iOS lets people swipe the card away and we can't stop that. So always
    // clear what's there and start fresh: that brings it back if it was swiped
    // away, and avoids duplicates. Callers only run this while the app is open.
    Promise.all(activity.getInstances().map((a) => a.end("immediate")))
      .catch(() => {})
      .finally(() => {
        try {
          activity.start(props);
        } catch (e) {
          console.warn("Session Live Activity not started", e);
        }
      });
  } catch (e) {
    // Live Activities turned off in Settings, or the app isn't in the foreground.
    console.warn("Session Live Activity not started", e);
  }
}

// Removes it from the lock screen.
export function endSessionActivity() {
  try {
    activity.getInstances().forEach((a) => a.end("immediate"));
  } catch (e) {
    console.warn("Session Live Activity not ended", e);
  }
}