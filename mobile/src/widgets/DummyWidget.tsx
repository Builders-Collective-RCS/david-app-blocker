import { Text, VStack } from "@expo/ui/swift-ui";
import { containerBackground, font, foregroundStyle } from "@expo/ui/swift-ui/modifiers";
import { createWidget, type WidgetEnvironment } from "expo-widgets";

// A test widget that proves home screen widgets work. The layout below is plain
// JS: the 'widget' line tells the bundler to turn this function into a separate
// little program that runs inside the widget, not inside the app. Because of that:
// - Only @expo/ui/swift-ui components and modifiers work here (no React Native
//   View/Text, no hooks, no state, no async).
// - It cannot use anything declared outside the function, not even constants
//   at the top of this file. Pass data in through props instead.
// Changing this layout needs no native rebuild. Adding a new widget (a new entry
// under "expo-widgets" in app.json) does.

type Props = { lastOpened: string };

function DummyWidget(props: Props, environment: WidgetEnvironment) {
  "widget";
  return (
    // iOS requires every widget to set its background this way. Without it the
    // widget shows "Please adopt containerBackground API" instead of the layout.
    <VStack modifiers={[containerBackground("#FF0000", "widget")]}>
      <Text modifiers={[font({ weight: "bold", size: 18 }), foregroundStyle("#F2B544")]}>
        Chip
      </Text>
      <Text modifiers={[font({ size: 13 }), foregroundStyle("#AEB8C2")]}>
        Last opened
      </Text>
      <Text modifiers={[font({ size: 15 }), foregroundStyle("#FFFFFF")]}>{props.lastOpened}</Text>
      <Text modifiers={[font({ size: 11 }), foregroundStyle("#AEB8C2")]}>
        {environment.widgetFamily}
      </Text>
    </VStack>
  );
}

const widget = createWidget("DummyWidget", DummyWidget);

// Call this from the app to change what the widget shows. It updates right away.
export function updateDummyWidget() {
  const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  widget.updateSnapshot({ lastOpened: time });
}
