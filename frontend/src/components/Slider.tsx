/**
 * A horizontal slider (0…1), drawn by hand — no extra package: a track, its filled part and a thumb. Drag or tap; the
 * value is sent while dragging (rounded to `step`), so the sound follows the finger. Screen readers: « adjustable »,
 * swipe up / down by one step.
 */
import React, { useMemo, useRef, useState } from "react";
import { PanResponder, View, type GestureResponderEvent } from "react-native";

import { makeStyles } from "@/src/theme";

type Props = { value: number; onChange: (v: number) => void; step?: number; testID?: string; accessibilityLabel?: string };

const THUMB = 22;

export function Slider({ value, onChange, step = 0.05, testID, accessibilityLabel }: Props) {
  const styles = useStyles();
  const width = useRef(0);
  const start = useRef(0);
  const [drag, setDrag] = useState<number | null>(null);
  const send = useRef(onChange);
  send.current = onChange;
  const round = (v: number) => Math.round(Math.min(1, Math.max(0, v)) / step) * step;

  const pan = useMemo(() => {
    const at = (e: GestureResponderEvent) => (width.current ? (e.nativeEvent.locationX - THUMB / 2) / Math.max(1, width.current - THUMB) : 0);
    let last = -1;
    const set = (v: number) => {
      const r = Number(round(v).toFixed(2));
      if (r === last) return; // only when the value changes a step: no flood of saves while dragging
      last = r;
      setDrag(r);
      send.current(r);
    };
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false, // the page does not scroll while the thumb is dragged
      onPanResponderGrant: (e) => {
        last = -1;
        start.current = at(e);
        set(start.current);
      },
      onPanResponderMove: (_, g) => set(start.current + g.dx / Math.max(1, width.current - THUMB)),
      onPanResponderRelease: () => setDrag(null),
      onPanResponderTerminate: () => setDrag(null),
    });
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  const v = drag ?? value;
  const [w, setW] = useState(0);
  const x = v * Math.max(0, w - THUMB);
  return (
    <View
      testID={testID}
      style={styles.track}
      onLayout={(e) => {
        width.current = e.nativeEvent.layout.width;
        setW(e.nativeEvent.layout.width);
      }}
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(v * 100), text: `${Math.round(v * 100)} %` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => onChange(Number(round(value + (e.nativeEvent.actionName === "increment" ? step : -step)).toFixed(2)))}
      {...pan.panHandlers}
    >
      {/* The children let the touches through: positions are read on the track itself. */}
      <View pointerEvents="none" style={styles.rail} />
      <View pointerEvents="none" style={[styles.fill, { width: x }]} />
      <View pointerEvents="none" style={[styles.thumb, { left: x }]} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  track: { height: 36, justifyContent: "center", flex: 1, minWidth: 80 },
  rail: { position: "absolute", left: THUMB / 2, right: THUMB / 2, height: 4, borderRadius: 2, backgroundColor: c.surfaceTertiary },
  fill: { position: "absolute", left: THUMB / 2, height: 4, borderRadius: 2, backgroundColor: c.brandPrimary },
  thumb: {
    position: "absolute",
    width: THUMB,
    height: THUMB,
    borderRadius: THUMB / 2,
    backgroundColor: c.onSurface,
    borderWidth: 2,
    borderColor: c.brandPrimary,
  },
}));
