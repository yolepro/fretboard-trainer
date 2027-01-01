// La guitare qui se balance pendant la préparation du son.
import React from "react";
import { render } from "@testing-library/react-native";

import { GuitarLoader } from "@/src/components/GuitarLoader";

const seen: Record<string, unknown>[] = [];
jest.mock("react-native-svg", () => {
  const actual = jest.requireActual("react-native-svg");
  const R = jest.requireActual("react");
  return { __esModule: true, ...actual, default: actual.default, G: (props: Record<string, unknown>) => (seen.push(props), R.createElement(actual.G, props)) };
});

test("la guitare est tournée par un transform SVG, pas par rotation / origin (sur le web : « Invalid DOM property transform-origin »)", async () => {
  await render(<GuitarLoader size={72} />);
  expect(seen.length).toBeGreaterThan(0);
  for (const props of seen) {
    expect(props.origin).toBeUndefined();
    expect(props.rotation).toBeUndefined();
  }
  expect(seen.some((p) => p.transform === "rotate(40 32 32)")).toBe(true);
});
