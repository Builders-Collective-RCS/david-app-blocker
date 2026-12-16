import { HStack, ProgressView, Text, VStack } from "@expo/ui/swift-ui";
import {
  containerBackground,
  font,
  foregroundStyle,
  frame,
  multilineTextAlignment,
  padding,
  progressViewStyle,
  tint,
} from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

// The streak home screen widget.
//
// The registered name stays "DummyWidget" on purpose: it was set up in the
// native build as a test, and a new name needs a new build. Only the name is
// old; this is the streak widget. Rules for the 'widget' function: only
// @expo/ui/swift-ui works, no hooks or state, and it can't see anything
// declared outside the function (put constants inside). The app sends the
// numbers in as props.

type Props = {
  streak: number;
  freezes: number;
  todayMin: number;
  goalMin: number;
  todayDone: boolean;
};

function StreakWidget(props: Props, environment: WidgetEnvironment) {
  "widget";
  const GOLD = "#F2B544";
  const MUTED = "#8E8E93";
  const center = [frame({ maxWidth: 10000, alignment: "center" }), multilineTextAlignment("center")];
  const fraction = props.goalMin > 0 ? Math.min(1, props.todayMin / props.goalMin) : 0;
  const mins = Math.floor(props.todayMin);
  const dayWord = "day streak";
  const status = props.todayDone ? "Today is done ✓" : `${mins} of ${props.goalMin} min today`;
  const freezeText = `${props.freezes} freeze${props.freezes === 1 ? "" : "s"}`;
  const bg = containerBackground("#0E0E10", "widget");

  if (environment.widgetFamily === "systemMedium") {
    return (
      <HStack spacing={16} modifiers={[bg, padding({ all: 14 })]}>
        <VStack spacing={2} modifiers={[frame({ maxWidth: 10000, alignment: "center" })]}>
          <Text modifiers={[font({ weight: "semibold", size: 13 }), foregroundStyle(GOLD), ...center]}>Chip</Text>
          <Text modifiers={[font({ weight: "bold", size: 54 }), foregroundStyle("#FFFFFF"), ...center]}>
            {`🔥 ${props.streak}`}
          </Text>
          <Text modifiers={[font({ size: 13 }), foregroundStyle(MUTED), ...center]}>{dayWord}</Text>
        </VStack>
        <VStack spacing={8} modifiers={[frame({ maxWidth: 10000, alignment: "center" })]}>
          <Text modifiers={[font({ weight: "semibold", size: 15 }), foregroundStyle("#FFFFFF"), ...center]}>
            {status}
          </Text>
          <ProgressView value={fraction} modifiers={[progressViewStyle("linear"), tint(props.todayDone ? "#34C759" : GOLD)]} />
          <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), ...center]}>{freezeText}</Text>
        </VStack>
      </HStack>
    );
  }

  return (
    <VStack spacing={4} modifiers={[bg, padding({ all: 10 })]}>
      <Text modifiers={[font({ weight: "semibold", size: 12 }), foregroundStyle(GOLD), ...center]}>Chip</Text>
      <Text modifiers={[font({ weight: "bold", size: 40 }), foregroundStyle("#FFFFFF"), ...center]}>
        {`🔥 ${props.streak}`}
      </Text>
      <Text modifiers={[font({ size: 12 }), foregroundStyle(MUTED), ...center]}>{dayWord}</Text>
      <ProgressView value={fraction} modifiers={[progressViewStyle("linear"), tint(props.todayDone ? "#34C759" : GOLD)]} />
      <Text modifiers={[font({ size: 11 }), foregroundStyle(MUTED), ...center]}>{status}</Text>
    </VStack>
  );
}

const widget = createWidget("DummyWidget", StreakWidget);

// Sends fresh numbers to the widget. Shows right away.
export function updateStreakWidget(props: Props) {
  try {
    widget.updateSnapshot(props);
  } catch (e) {
    console.warn("Streak widget not updated", e);
  }
}