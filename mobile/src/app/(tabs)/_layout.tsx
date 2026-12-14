import { Tabs } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useColorScheme } from "react-native";

const TABS = [
  { name: "index", title: "Home", icon: "house.fill" },
  { name: "goals", title: "Goals", icon: "target" },
  { name: "activity", title: "Activity", icon: "chart.bar.fill" },
  { name: "guide", title: "Guide", icon: "book.fill" },
  { name: "settings", title: "Settings", icon: "gearshape.fill" },
] as const;

export default function TabLayout() {
  const dark = useColorScheme() === "dark";
  const accent = dark ? "#F2B544" : "#14304A";

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: accent,
        tabBarInactiveTintColor: "#8E8E93",
        tabBarStyle: {
          backgroundColor: dark ? "#1C1C1E" : "#F9F9F9",
          borderTopColor: dark ? "#38383A" : "#D1D1D6",
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      {TABS.map((t) => (
        <Tabs.Screen
          key={t.name}
          name={t.name}
          options={{
            title: t.title,
            tabBarIcon: ({ color, size }) => <SymbolView name={t.icon} size={size} tintColor={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}