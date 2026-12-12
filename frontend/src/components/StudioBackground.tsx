import React from "react";
import { View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";

import { makeStyles, useTheme } from "@/src/theme";

// Black & white photo of a music studio (assets/images/studio.jpg, 1408×768).
const STUDIO = require("../../assets/images/studio.jpg");
// 1.116 — the day theme: the same photo washed out (blacks lifted, softer contrast, slightly warm).
const STUDIO_LIGHT = require("../../assets/images/studio-light.jpg");

export function StudioBackground() {
  const styles = useStyles();
  const { colors, scheme } = useTheme();
  const day = scheme === "light";
  return (
    <View style={styles.fill} pointerEvents="none">
      <Image source={day ? STUDIO_LIGHT : STUDIO} style={[styles.img, day && styles.imgDay]} contentFit="cover" contentPosition={{ left: "35%", top: 0 }} transition={300} />
      <LinearGradient colors={[colors.scrimTop, colors.scrimBottom]} locations={[0, 0.55]} style={styles.fill} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  fill: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  img: { position: "absolute", top: 0, left: 0, right: 0, height: 420, opacity: 0.5 },
  imgDay: { opacity: 0.75 },
}));
