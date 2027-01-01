// Réglages › Mixage, sur iPhone : faire défiler la page en posant le doigt sur un curseur ne doit pas changer le son
// (la guitare pouvait se couper sans qu’on s’en aperçoive).
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { Slider } from "@/src/components/Slider";

const X0 = 15; // tout à gauche du curseur : 0 %
/** Ce que le téléphone envoie pour un doigt posé en (X0, 0), rendu en (X0 + dx, dy). */
const touch = (dx: number, dy: number, t: number) => ({
  nativeEvent: { locationX: X0 + dx, locationY: dy, touches: [{}], changedTouches: [{}] },
  touchHistory: {
    touchBank: [{ touchActive: true, startPageX: X0, startPageY: 0, startTimeStamp: 1, previousPageX: X0, previousPageY: 0, previousTimeStamp: t - 1, currentPageX: X0 + dx, currentPageY: dy, currentTimeStamp: t }],
    numberActiveTouches: 1,
    indexOfSingleActiveTouch: 0,
    mostRecentTimeStamp: t,
  },
});
const open = async () => {
  const onChange = jest.fn();
  await render(<Slider testID="s" value={1} onChange={onChange} />);
  const el = screen.getByTestId("s");
  await fireEvent(el, "layout", { nativeEvent: { layout: { width: 222, height: 36 } } });
  const send = (name: string, dx = 0, dy = 0, t = 2) => el.props[name](touch(dx, dy, t));
  return { onChange, send };
};

test("défiler la page en partant du curseur de la guitare ne change pas son niveau, et la page prend la main", async () => {
  const { onChange, send } = await open();
  send("onResponderGrant");
  send("onResponderMove", 1, 30, 3);
  expect(send("onResponderTerminationRequest", 1, 30, 3)).toBe(true);
  send("onResponderTerminate", 1, 30, 4);
  expect(onChange).not.toHaveBeenCalled();
});

test("un défilement que la page n’a pas repris ne change rien non plus au lever du doigt", async () => {
  const { onChange, send } = await open();
  send("onResponderGrant");
  send("onResponderMove", 2, 40, 3);
  send("onResponderRelease", 2, 40, 4);
  expect(onChange).not.toHaveBeenCalled();
});

test("glisser vers la droite suit le doigt, et la page ne défile pas", async () => {
  const { onChange, send } = await open();
  send("onResponderGrant");
  send("onResponderMove", 100, 5, 3);
  expect(onChange).toHaveBeenLastCalledWith(0.5);
  expect(send("onResponderTerminationRequest", 100, 5, 3)).toBe(false);
});

test("toucher le curseur, sans bouger, y amène le niveau", async () => {
  const { onChange, send } = await open();
  send("onResponderGrant");
  send("onResponderRelease", 0, 0, 3);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith(0);
});
