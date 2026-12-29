// « Un instant… » : la guitare est à l’écran avant le calcul, et s’en va avec lui.
import React, { useState } from "react";
import { Pressable, Text } from "react-native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { busily, useBusyHost, useBusyWhile } from "@/src/busy";
import { BusyOverlay } from "@/src/components/GuitarLoader";

const seen: boolean[] = []; // la guitare était-elle là quand le changement s’est fait ?
function App() {
  useBusyHost();
  const [key, setKey] = useState("C");
  return (
    <>
      <Text>{key}</Text>
      <Pressable testID="changer" onPress={() => busily(() => { seen.push(!!screen.queryByTestId("busy")); setKey("E"); })} />
      <BusyOverlay />
    </>
  );
}
const wait = (ms: number) => act(async () => new Promise<void>((r) => setTimeout(r, ms)));

test("sans l’appli autour, le changement se fait tout de suite", () => {
  const fn = jest.fn();
  busily(fn);
  expect(fn).toHaveBeenCalledTimes(1);
});

test("changer de tonalité : la guitare d’abord, le calcul ensuite, puis elle disparaît", async () => {
  await render(<App />);
  expect(screen.queryByTestId("busy")).toBeNull();
  await fireEvent.press(screen.getByTestId("changer"));
  await wait(150);
  expect(seen).toEqual([true]);
  expect(screen.getByText("E")).toBeTruthy();
  expect(screen.queryByTestId("busy")).toBeNull();
});

test("deux changements coup sur coup se font tous les deux, dans l’ordre", async () => {
  await render(<App />);
  const done: string[] = [];
  await act(async () => { busily(() => done.push("a")); busily(() => done.push("b")); });
  await wait(100);
  await wait(100); // le second part quand le premier est affiché
  await wait(100);
  expect(done).toEqual(["a", "b"]);
  expect(screen.queryByTestId("busy")).toBeNull();
});

test("un son qui se prépare montre la guitare, et l’enlève même si l’écran se ferme", async () => {
  const Sound = ({ on }: { on: boolean }) => { useBusyWhile(on); return null; };
  const at = async (sound: React.ReactNode) => (<>{sound}<BusyOverlay /></>);
  const { rerender } = await render(await at(<Sound on />));
  expect(screen.getByTestId("busy")).toBeTruthy();
  await rerender(await at(null));
  expect(screen.queryByTestId("busy")).toBeNull();
});
