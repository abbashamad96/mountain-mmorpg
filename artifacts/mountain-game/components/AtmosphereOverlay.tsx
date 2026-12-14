import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useGame } from "@/context/GameContext";
import { EmberStyle, getMapTheme } from "@/lib/mapTheme";

const EMBER_COUNT = 14;

interface EmberCfg {
  x: number;
  size: number;
  color: string;
  duration: number;
  delay: number;
  sway: number;
  peak: number;
  style: EmberStyle;
}

function Ember({ cfg, height }: { cfg: EmberCfg; height: number }) {
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.timing(progress, {
        toValue: 1,
        duration: cfg.duration,
        delay: cfg.delay,
        easing: Easing.linear,
        useNativeDriver: Platform.OS !== "web",
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [cfg.delay, cfg.duration, progress]);

  const translateY = progress.interpolate({
    inputRange: [0, 1],
    outputRange: cfg.style === "fall" ? [-40, height + 20] : [height + 20, cfg.style === "drift" ? height * 0.25 : -40],
  });
  const translateX = progress.interpolate({
    inputRange: [0, 0.5, 1],
    outputRange: [0, cfg.sway, -cfg.sway / 2],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.15, 0.7, 1],
    outputRange: [0, cfg.peak, cfg.peak * 0.6, 0],
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: cfg.x,
        top: 0,
        width: cfg.size,
        height: cfg.size,
        borderRadius: cfg.size / 2,
        backgroundColor: cfg.color,
        opacity,
        transform: [{ translateY }, { translateX }],
        shadowColor: cfg.color,
        shadowOpacity: 0.9,
        shadowRadius: cfg.size * 2,
        shadowOffset: { width: 0, height: 0 },
      }}
    />
  );
}

/**
 * Global dark-fantasy mood layer: rising embers, a low hellfire glow and a
 * dark vignette. Purely visual, never intercepts touches.
 */
export function AtmosphereOverlay() {
  const { width, height } = useWindowDimensions();
  const { gameState } = useGame();
  const theme = getMapTheme(gameState.currentMap, !!gameState.character?.inDungeon);

  const embers = useMemo<EmberCfg[]>(
    () =>
      Array.from({ length: EMBER_COUNT }, (_, i) => {
        const drift = theme.emberStyle === "drift";
        return {
          x: Math.random() * Math.max(width, 1),
          size: 2 + Math.random() * 3,
          color: theme.embers[i % theme.embers.length],
          duration: (drift ? 12000 : 8000) + Math.random() * 8000,
          delay: Math.random() * 9000,
          sway: (drift ? 30 : 14) + Math.random() * 26,
          peak: 0.45 + Math.random() * 0.4,
          style: theme.emberStyle,
        };
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [Math.round(width / 100), theme],
  );

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={["rgba(0,0,0,0.45)", "rgba(0,0,0,0)"]}
        style={styles.top}
        pointerEvents="none"
      />
      <LinearGradient
        colors={[`rgba(${theme.glowRgb},0)`, `rgba(${theme.glowRgb},0.20)`]}
        style={styles.bottom}
        pointerEvents="none"
      />
      {embers.map((cfg, i) => (
        <Ember key={`${i}-${cfg.color}`} cfg={cfg} height={height} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { position: "absolute", top: 0, left: 0, right: 0, height: "22%" },
  bottom: { position: "absolute", bottom: 0, left: 0, right: 0, height: "38%" },
});
