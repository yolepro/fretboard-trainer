// Pendant la lecture, l’écran change à chaque note : seul ce qui bouge est redessiné.
import React from "react";
import { Text } from "react-native";
import { render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { Sheet } from "@/src/components/Sheet";
import { SettingsProvider } from "@/src/settings";

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, bottom: 34, left: 0, right: 0 } };

function Playing({ step, open }: { step: number; open: boolean }) {
  return (
    <SafeAreaProvider initialMetrics={metrics}>
    <SettingsProvider>
      <Text>{`note ${step}`}</Text>
      <Sheet visible={open} onClose={() => undefined} title={`Réglages ${step}`} testID="feuille">
        <Text>{`contenu ${step}`}</Text>
      </Sheet>
    </SettingsProvider>
    </SafeAreaProvider>
  );
}

test("une feuille fermée ne suit pas la lecture, et s’ouvre avec les réglages du moment", async () => {
  const { rerender } = await render(<Playing step={0} open={false} />);
  await rerender(<Playing step={5} open={false} />);
  await rerender(<Playing step={6} open />);
  expect(screen.getByText("Réglages 6")).toBeTruthy();
  expect(screen.getByText("contenu 6")).toBeTruthy();
  await rerender(<Playing step={7} open />);
  expect(screen.getByText("contenu 7")).toBeTruthy(); // ouverte, elle suit
});
