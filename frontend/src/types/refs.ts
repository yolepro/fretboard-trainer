import type { ComponentRef } from "react";
import type { ScrollView, View } from "react-native";

/**
 * What a `ref` on a View / ScrollView receives. In React Native 0.88 both are function components: `View` as a type
 * is the component, not its instance (`useRef<View>` no longer type-checks).
 */
export type ViewRef = ComponentRef<typeof View>;
export type ScrollViewRef = ComponentRef<typeof ScrollView>;
