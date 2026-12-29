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

test("ouvrir une carte, changer de tonalité : la guitare d’abord, le calcul ensuite ; elle reste une seconde, puis disparaît", async () => {
  await render(<App />);
  expect(screen.queryByTestId("busy")).toBeNull();
  await fireEvent.press(screen.getByTestId("changer"));
  await wait(150);
  expect(seen).toEqual([true]);
  expect(screen.getByText("E")).toBeTruthy(); // le nouvel écran est déjà là
  await wait(500);
  expect(screen.getByTestId("busy")).toBeTruthy();
  await wait(600);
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
  await wait(1100);
  expect(screen.queryByTestId("busy")).toBeNull();
});

function Sound({ on, after }: { on: boolean; after?: number }) {
  useBusyWhile(on, after);
  return null;
}

test("un son qui se prépare montre la guitare tout de suite, une demi-seconde au moins, même si l’écran se ferme", async () => {
  const { rerender } = await render(<><Sound on /><BusyOverlay /></>);
  expect(screen.getByTestId("busy")).toBeTruthy();
  await rerender(<><BusyOverlay /></>);
  await wait(200);
  expect(screen.getByTestId("busy")).toBeTruthy();
  await wait(500);
  expect(screen.queryByTestId("busy")).toBeNull();
});

test("un son déjà prêt ne fait pas clignoter la guitare", async () => {
  const { rerender } = await render(<><Sound on after={120} /><BusyOverlay /></>);
  await wait(40);
  await rerender(<><Sound on={false} after={120} /><BusyOverlay /></>);
  await wait(200);
  expect(screen.queryByTestId("busy")).toBeNull();
});
