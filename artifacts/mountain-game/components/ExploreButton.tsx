import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, G, Line, Polygon, RadialGradient, Stop, LinearGradient as SvgGradient } from "react-native-svg";

const SIZE = 132;
const R = 62;
const CIRC = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Theme { fog: string; core: string; glow: string }

// Dark, mysterious tint per map. The dungeon gets its own violet palette.
const MAP_THEMES: Record<string, Theme> = {
  m1: { fog: "#0E3B2A", core: "#1E8F5E", glow: "#52F0A8" },
  m2: { fog: "#1B2E44", core: "#3B6EA5", glow: "#8EC5FF" },
  m3: { fog: "#3D0A14", core: "#9B1B30", glow: "#FF5C78" },
  m4: { fog: "#07343F", core: "#127C8C", glow: "#4FE8F2" },
  m5: { fog: "#4A2406", core: "#B8631A", glow: "#FFC060" },
  m6: { fog: "#2E0B2B", core: "#8A2A78", glow: "#F062C8" },
  m7: { fog: "#12204A", core: "#3A5FD0", glow: "#9CB4FF" },
  m8: { fog: "#4A3A08", core: "#C79A1A", glow: "#FFE27A" },
};
const DUNGEON_THEME: Theme = { fog: "#1B0636", core: "#6A1BC8", glow: "#C77DFF" };
const DEFAULT_THEME: Theme = { fog: "#3A1A08", core: "#B3420F", glow: "#FF9A3C" };

// Fog blobs: end offset (dx, dy), size, loop period (ms), tint (0 = fog colour, 1 = glow colour).
const BLOBS = [
  { dx: -60, dy: -80, s: 210, p: 14000, t: 0 },
  { dx: 55, dy: -96, s: 240, p: 17000, t: 0 },
  { dx: -14, dy: -120, s: 180, p: 12000, t: 1 },
  { dx: 86, dy: -46, s: 200, p: 15500, t: 0 },
  { dx: -92, dy: -40, s: 200, p: 16500, t: 0 },
  { dx: 16, dy: -78, s: 160, p: 11000, t: 1 },
  // dungeon extras
  { dx: -40, dy: -140, s: 210, p: 13000, t: 1 },
  { dx: 70, dy: -124, s: 170, p: 10500, t: 0 },
];

function Blob({ size, color, opacity }: { size: number; color: string; opacity: number }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id="b" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="0.55" stopColor={color} stopOpacity={opacity * 0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#b)" />
    </Svg>
  );
}

function Medallion({ theme, lit }: { theme: Theme; lit: boolean }) {
  const c = SIZE / 2;
  const ticks = useMemo(
    () => Array.from({ length: 32 }, (_, i) => {
      const a = (i * 11.25 * Math.PI) / 180;
      const r2 = i % 4 ? 45 : 41;
      return { x1: c + 50 * Math.sin(a), y1: c - 50 * Math.cos(a), x2: c + r2 * Math.sin(a), y2: c - r2 * Math.cos(a), major: i % 4 === 0 };
    }),
    [c],
  );
  const star = (rOut: number, rIn: number, rot: number) =>
    Array.from({ length: 8 }, (_, i) => {
      const a = ((i * 45 + rot) * Math.PI) / 180;
      const r = i % 2 ? rIn : rOut;
      return `${c + r * Math.sin(a)},${c - r * Math.cos(a)}`;
    }).join(" ");
  return (
    <Svg width={SIZE} height={SIZE}>
      <Defs>
        <SvgGradient id="au" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#FFF0C2" />
          <Stop offset="0.3" stopColor="#E8AE45" />
          <Stop offset="0.55" stopColor="#7A470F" />
          <Stop offset="0.78" stopColor="#F2C66A" />
          <Stop offset="1" stopColor="#5B3305" />
        </SvgGradient>
        <RadialGradient id="core" cx="50%" cy="45%" r="60%">
          <Stop offset="0" stopColor={theme.glow} stopOpacity={lit ? 1 : 0.7} />
          <Stop offset="0.5" stopColor={theme.core} stopOpacity={lit ? 1 : 0.8} />
          <Stop offset="1" stopColor="#0B0908" stopOpacity={1} />
        </RadialGradient>
      </Defs>
      <Circle cx={c} cy={c + 3} r={50} fill="#000" opacity={0.5} />
      <Circle cx={c} cy={c} r={50} fill="url(#au)" stroke="#3A1D05" strokeWidth={2} />
      {ticks.map((t, i) => (
        <Line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke="#3A1D05" strokeWidth={t.major ? 2.2 : 1.2} />
      ))}
      <Circle cx={c} cy={c} r={38} fill="#0B0908" stroke="#FFE7B0" strokeWidth={1.5} />
      <Circle cx={c} cy={c} r={33} fill="url(#core)" />
      <Polygon points={star(30, 7, 0)} fill="#FFF6E0" stroke="#2A1303" strokeWidth={1.5} />
      <G opacity={0.75}>
        <Polygon points={star(20, 6, 45)} fill={theme.glow} />
      </G>
      <Circle cx={c} cy={c} r={4.5} fill="#2A1303" stroke="#FFF6E0" strokeWidth={1.5} />
    </Svg>
  );
}

interface Props {
  onPress: () => void;
  onPressIn: () => void;
  onPressOut: () => void;
  busy: boolean;
  duration: number;
  mapId: string;
  inDungeon: boolean;
}

export function ExploreButton({ onPress, onPressIn, onPressOut, busy, duration, mapId, inDungeon }: Props) {
  const native = Platform.OS !== "web";
  const theme = inDungeon ? DUNGEON_THEME : MAP_THEMES[mapId] ?? DEFAULT_THEME;
  const blobSpecs = inDungeon ? BLOBS : BLOBS.slice(0, 6);

  const progress = useRef(new Animated.Value(1)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const stir = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;
  const drift = useRef(BLOBS.map((_, i) => new Animated.Value(i / BLOBS.length))).current;

  // Cooldown ring fills while exploring.
  useEffect(() => {
    if (busy) {
      progress.setValue(0);
      Animated.timing(progress, { toValue: 1, duration: Math.max(300, duration), easing: Easing.linear, useNativeDriver: false }).start();
    } else {
      progress.stopAnimation();
      progress.setValue(1);
    }
  }, [busy, duration, progress]);

  // Slow heavy fog, drifting outward and fading.
  useEffect(() => {
    const loops = blobSpecs.map((b, i) =>
      Animated.loop(Animated.timing(drift[i], { toValue: 1, duration: b.p, easing: Easing.linear, useNativeDriver: native }), { resetBeforeIteration: true }),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [blobSpecs, drift, native]);

  // Ready-state breathing + dungeon rune spin / flicker.
  useEffect(() => {
    const b = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      Animated.timing(breathe, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
    ]));
    b.start();
    let s: Animated.CompositeAnimation | null = null;
    let f: Animated.CompositeAnimation | null = null;
    if (inDungeon) {
      s = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: native }));
      f = Animated.loop(Animated.sequence([
        Animated.delay(2800),
        Animated.timing(flash, { toValue: 1, duration: 140, useNativeDriver: native }),
        Animated.timing(flash, { toValue: 0, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      ]));
      s.start();
      f.start();
    }
    return () => { b.stop(); s?.stop(); f?.stop(); };
  }, [inDungeon, breathe, spin, flash, native]);

  // Press: the fog is disturbed, swirls, then settles slowly.
  const disturb = () => {
    stir.stopAnimation();
    stir.setValue(0);
    Animated.sequence([
      Animated.timing(stir, { toValue: 1, duration: 600, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      Animated.timing(stir, { toValue: 0, duration: 3200, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]).start();
  };

  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [CIRC, 0] });
  const swirl = stir.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "38deg"] });
  const boost = stir.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] });

  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.stage} pointerEvents="box-none">
        {/* Fog layer */}
        <Animated.View style={[styles.fogLayer, { transform: [{ rotate: swirl }, { scale: stir.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }]} pointerEvents="none">
          {blobSpecs.map((b, i) => {
            const v = drift[i];
            const kick = i % 2 ? 22 : -22;
            const baseOpacity = v.interpolate({ inputRange: [0, 0.18, 0.6, 1], outputRange: [0, 1, 0.6, 0] });
            return (
              <Animated.View
                key={i}
                style={{
                  position: "absolute",
                  left: SIZE / 2 - b.s / 2,
                  top: SIZE / 2 - b.s / 2,
                  opacity: Animated.multiply(baseOpacity, boost),
                  transform: [
                    { translateX: Animated.add(v.interpolate({ inputRange: [0, 1], outputRange: [0, b.dx] }), stir.interpolate({ inputRange: [0, 1], outputRange: [0, kick] })) },
                    { translateY: Animated.add(v.interpolate({ inputRange: [0, 1], outputRange: [0, b.dy] }), stir.interpolate({ inputRange: [0, 1], outputRange: [0, -kick / 2] })) },
                    { scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) },
                  ],
                }}
              >
                <Blob size={b.s} color={b.t ? theme.glow : theme.core} opacity={b.t ? 0.34 : 0.62} />
              </Animated.View>
            );
          })}
        </Animated.View>

        {/* Ready glow */}
        <Animated.View
          pointerEvents="none"
          style={[styles.glow, { opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [busy ? 0.15 : 0.35, busy ? 0.3 : 0.7] }) }]}
        >
          <Blob size={150} color={theme.glow} opacity={0.55} />
        </Animated.View>

        {inDungeon && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.runes, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}
            >
              <Svg width={SIZE + 14} height={SIZE + 14}>
                <Circle cx={(SIZE + 14) / 2} cy={(SIZE + 14) / 2} r={SIZE / 2 + 3} fill="none" stroke={theme.glow} strokeWidth={2} strokeDasharray="3 9" opacity={0.8} />
              </Svg>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.glow, { opacity: flash }]}>
              <Blob size={170} color="#E9C6FF" opacity={0.6} />
            </Animated.View>
          </>
        )}

        {/* Cooldown ring */}
        <Svg width={SIZE} height={SIZE} style={styles.ring} pointerEvents="none">
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="#120E0B" strokeWidth={11} />
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="#3D2F22" strokeWidth={1} opacity={0.8} />
          <AnimatedCircle
            cx={SIZE / 2}
            cy={SIZE / 2}
            r={R}
            fill="none"
            stroke={theme.glow}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={`${CIRC} ${CIRC}`}
            strokeDashoffset={offset as any}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
          />
        </Svg>

        <Pressable
          onPress={onPress}
          onPressIn={() => { disturb(); onPressIn(); }}
          onPressOut={onPressOut}
          disabled={busy}
          testID="scene-press-button"
          style={({ pressed }) => [styles.press, pressed && { transform: [{ scale: 0.95 }] }]}
        >
          <Medallion theme={theme} lit={!busy} />
        </Pressable>
      </View>
      <Text style={[styles.label, { color: busy ? theme.glow : "#FFE7B0" }]}>{busy ? "EXPLORING" : "EXPLORE"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", width: SIZE, alignSelf: "center", marginTop: -92 },
  stage: { width: SIZE, height: SIZE },
  fogLayer: { position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE },
  glow: { position: "absolute", left: (SIZE - 150) / 2, top: (SIZE - 150) / 2, width: 150, height: 150 },
  runes: { position: "absolute", left: -7, top: -7 },
  ring: { position: "absolute", left: 0, top: 0 },
  press: { position: "absolute", left: 0, top: 0, width: SIZE, height: SIZE, borderRadius: SIZE / 2 },
  label: { marginTop: 2, fontSize: 12, fontFamily: "Cinzel_700Bold", letterSpacing: 2 },
});
