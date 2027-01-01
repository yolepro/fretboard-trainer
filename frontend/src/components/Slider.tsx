/**
 * A horizontal slider (0…1), drawn by hand — no extra package: a track, its filled part and a thumb. Drag or tap; the
 * value is sent while dragging (rounded to `step`), so the sound follows the finger. Screen readers: « adjustable »,
 * swipe up / down by one step. Web (1.125): the browser's pointer events (mouse, pen, touch), with the pointer
 * captured by the track — the responder system let the mouse slip (the thumb did not follow it).
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { PanResponder, Platform, View, type GestureResponderEvent } from "react-native";

import { makeStyles } from "@/src/theme";

type Props = { value: number; onChange: (v: number) => void; step?: number; testID?: string; accessibilityLabel?: string };

const THUMB = 22;
const SLOP = 6; // px: less than that, the finger has not moved
const sideways = (g: { dx: number; dy: number }) => Math.abs(g.dx) >= SLOP && Math.abs(g.dx) > Math.abs(g.dy);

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
    // A finger put down may be about to scroll the page: the value changes only once it slides sideways, or is lifted
    // where it was put (a tap). Before, scrolling Réglages from a slider changed it — the guitar could be cut that way.
    let sliding = false;
    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, g) => sideways(g),
      onPanResponderTerminationRequest: () => !sliding, // the page does not scroll while the thumb is dragged
      onPanResponderGrant: (e) => {
        last = -1;
        sliding = false;
        start.current = at(e);
      },
      onPanResponderMove: (_, g) => {
        sliding ||= sideways(g);
        if (sliding) set(start.current + g.dx / Math.max(1, width.current - THUMB));
      },
      onPanResponderRelease: (_, g) => {
        if (!sliding && Math.hypot(g.dx, g.dy) < SLOP) set(start.current);
        sliding = false;
        setDrag(null);
      },
      onPanResponderTerminate: () => {
        sliding = false;
        setDrag(null);
      },
    });
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps

  // Web: pointer events on the track's DOM node, the pointer captured until release (it keeps following off the track).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const node = useRef<any>(null);
  useEffect(() => {
    if (Platform.OS !== "web") return;
    const el = node.current as unknown as HTMLElement | null;
    if (!el?.addEventListener) return;
    let last = -1;
    let id: number | null = null;
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return (e.clientX - r.left - THUMB / 2) / Math.max(1, r.width - THUMB);
    };
    const set = (v: number) => {
      const r = Number(round(v).toFixed(2));
      if (r === last) return;
      last = r;
      setDrag(r);
      send.current(r);
    };
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      e.preventDefault(); // no text selection, no page drag
      id = e.pointerId;
      try {
        el.setPointerCapture(id);
      } catch {}
      last = -1;
      set(at(e));
    };
    const move = (e: PointerEvent) => {
      if (id !== e.pointerId) return;
      e.preventDefault();
      set(at(e));
    };
    const up = (e: PointerEvent) => {
      if (id !== e.pointerId) return;
      id = null;
      setDrag(null);
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
    };
  }, [step]); // eslint-disable-line react-hooks/exhaustive-deps
  const web = Platform.OS === "web";

  const v = drag ?? value;
  const [w, setW] = useState(0);
  const x = v * Math.max(0, w - THUMB);
  return (
    <View
      ref={node}
      testID={testID}
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      style={[styles.track, web && ({ touchAction: "none", cursor: "pointer", userSelect: "none" } as any)]}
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
      {...(web ? null : pan.panHandlers)}
    >
      {/* The children let the touches through: positions are read on the track itself. */}
      <View pointerEvents="none" style={styles.rail} />
      <View pointerEvents="none" style={[styles.fill, { width: x }]} />
      <View pointerEvents="none" style={[styles.thumb, { left: x }]} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  // flexGrow, not flex: 1 — on the web flex: 1 means a 0 % basis, and in a column (the tempo panel) the track
  // collapsed to 0 px tall: nothing under the mouse (1.125).
  track: { height: 36, minHeight: 36, justifyContent: "center", flexGrow: 1, flexShrink: 1, minWidth: 80 },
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
