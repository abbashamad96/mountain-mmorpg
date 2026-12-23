import React, { useEffect, useMemo, useRef } from "react";
import { Animated, Easing, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, Ellipse, G, Line, Polygon, RadialGradient, Stop, LinearGradient as SvgGradient } from "react-native-svg";

const VB = 132; // drawing coordinate space
const D = 92; // rendered button size (px)
const K = D / VB;
const R = 62;
const CIRC = 2 * Math.PI * R;
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Theme { core: string; glow: string }

// Ring / core colour per map. Fog stays dark purple everywhere, lightly tinted by the map.
const MAP_THEMES: Record<string, Theme> = {
  m1: { core: "#1E8F5E", glow: "#52F0A8" },
  m2: { core: "#3B6EA5", glow: "#8EC5FF" },
  m3: { core: "#9B1B30", glow: "#FF5C78" },
  m4: { core: "#127C8C", glow: "#4FE8F2" },
  m5: { core: "#B8631A", glow: "#FFC060" },
  m6: { core: "#8A2A78", glow: "#F062C8" },
  m7: { core: "#3A5FD0", glow: "#9CB4FF" },
  m8: { core: "#C79A1A", glow: "#FFE27A" },
};
const DUNGEON_THEME: Theme = { core: "#6A1BC8", glow: "#C77DFF" };
const DEFAULT_THEME: Theme = { core: "#B3420F", glow: "#FF9A3C" };

const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mix = (a: string, b: string, t: number) => {
  const x = hex(a), y = hex(b);
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
};
const rand = (lo: number, hi: number) => lo + Math.random() * (hi - lo);

function Wisp({ w, h, color, opacity }: { w: number; h: number; color: string; opacity: number }) {
  return (
    <Svg width={w} height={h}>
      <Defs>
        <RadialGradient id="wisp" cx="50%" cy="62%" rx="50%" ry="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="0.5" stopColor={color} stopOpacity={opacity * 0.4} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Ellipse cx={w / 2} cy={h / 2} rx={w / 2} ry={h / 2} fill="url(#wisp)" />
    </Svg>
  );
}

function Medallion({ theme, lit }: { theme: Theme; lit: boolean }) {
  const c = VB / 2;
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
    <Svg width={D} height={D} viewBox={`0 0 ${VB} ${VB}`}>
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

const WISP_COUNT = 8;
const SPARK_COUNT = 12;

interface WispV { p: Animated.Value; x: Animated.Value; y: Animated.Value; sway: Animated.Value; w: number; h: number; tone: number }

export function ExploreButton({ onPress, onPressIn, onPressOut, busy, duration, mapId, inDungeon }: Props) {
  const native = Platform.OS !== "web";
  const theme = inDungeon ? DUNGEON_THEME : MAP_THEMES[mapId] ?? DEFAULT_THEME;
  const wispN = inDungeon ? WISP_COUNT + 3 : WISP_COUNT;
  const sparkN = inDungeon ? SPARK_COUNT + 8 : SPARK_COUNT;

  // Dark purple fog, faintly tinted by the map colour (deeper and redder in the dungeon).
  const palette = useMemo(() => {
    const dark = inDungeon ? "#2A0650" : "#2E1058";
    const mid = inDungeon ? "#7A1BB8" : "#6A2BD0";
    return [mix(dark, theme.core, 0.12), mix(mid, theme.core, 0.18), mix("#7B3FE4", theme.glow, 0.25)];
  }, [theme, inDungeon]);

  const progress = useRef(new Animated.Value(1)).current;
  const breathe = useRef(new Animated.Value(0)).current;
  const stir = useRef(new Animated.Value(0)).current;
  const spin = useRef(new Animated.Value(0)).current;
  const flash = useRef(new Animated.Value(0)).current;

  const wisps = useRef<WispV[]>(
    Array.from({ length: WISP_COUNT + 3 }, () => ({
      p: new Animated.Value(0), x: new Animated.Value(0), y: new Animated.Value(0), sway: new Animated.Value(0),
      w: rand(22, 40), h: rand(48, 86), tone: Math.floor(rand(0, 3)),
    })),
  ).current;
  const sparks = useRef(Array.from({ length: SPARK_COUNT + 8 }, () => new Animated.Value(Math.random()))).current;
  const sparkSpec = useRef(
    Array.from({ length: SPARK_COUNT + 8 }, () => ({
      ang: rand(0, Math.PI * 2), r: rand(26, 52), dist: rand(26, 64), period: rand(2600, 6200), size: rand(1, 2),
    })),
  ).current;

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

  // Irregular flame-like wisps: every cycle picks a new angle, drift, size timing.
  useEffect(() => {
    let alive = true;
    const run = (w: WispV) => {
      if (!alive) return;
      const ang = rand(0, Math.PI * 2);
      const r0 = rand(36, 50) * (D / 100) * 1.1;
      const x0 = Math.cos(ang) * r0;
      const y0 = Math.sin(ang) * r0;
      const dist = rand(26, 70) * (D / 100);
      const x1 = x0 + Math.cos(ang) * dist + rand(-14, 14);
      const y1 = y0 + Math.sin(ang) * dist - rand(10, 46); // flames lean upward
      const dur = rand(4200, 9200);
      w.x.setValue(x0); w.y.setValue(y0); w.p.setValue(0);
      Animated.parallel([
        Animated.timing(w.p, { toValue: 1, duration: dur, easing: Easing.out(Easing.quad), useNativeDriver: native }),
        Animated.timing(w.x, { toValue: x1, duration: dur, easing: Easing.out(Easing.sin), useNativeDriver: native }),
        Animated.timing(w.y, { toValue: y1, duration: dur, easing: Easing.out(Easing.sin), useNativeDriver: native }),
      ]).start(({ finished }) => { if (finished) setTimeout(() => run(w), rand(0, 1200)); });
    };
    const sways = wisps.slice(0, wispN).map((w) => {
      const l = Animated.loop(Animated.sequence([
        Animated.timing(w.sway, { toValue: 1, duration: rand(1300, 2600), easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
        Animated.timing(w.sway, { toValue: 0, duration: rand(1300, 2600), easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      ]));
      l.start();
      return l;
    });
    wisps.slice(0, wispN).forEach((w, i) => setTimeout(() => run(w), i * 650));
    return () => { alive = false; sways.forEach((l) => l.stop()); wisps.forEach((w) => { w.p.stopAnimation(); w.x.stopAnimation(); w.y.stopAnimation(); }); };
  }, [wispN, wisps, native]);

  // Tiny sparks.
  useEffect(() => {
    const loops = sparks.slice(0, sparkN).map((v, i) =>
      Animated.loop(Animated.timing(v, { toValue: 1, duration: sparkSpec[i].period, easing: Easing.linear, useNativeDriver: native }), { resetBeforeIteration: true }),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [sparkN, sparks, sparkSpec, native]);

  // Ready-state breathing + dungeon rune spin / flicker.
  useEffect(() => {
    const b = Animated.loop(Animated.sequence([
      Animated.timing(breathe, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
      Animated.timing(breathe, { toValue: 0, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: native }),
    ]));
    b.start();
    let sp: Animated.CompositeAnimation | null = null;
    let fl: Animated.CompositeAnimation | null = null;
    if (inDungeon) {
      sp = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 24000, easing: Easing.linear, useNativeDriver: native }));
      fl = Animated.loop(Animated.sequence([
        Animated.delay(2800),
        Animated.timing(flash, { toValue: 1, duration: 140, useNativeDriver: native }),
        Animated.timing(flash, { toValue: 0, duration: 900, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      ]));
      sp.start();
      fl.start();
    }
    return () => { b.stop(); sp?.stop(); fl?.stop(); };
  }, [inDungeon, breathe, spin, flash, native]);

  // Press: the mist is disturbed, swirls and flares, then settles slowly.
  const disturb = () => {
    stir.stopAnimation();
    stir.setValue(0);
    Animated.sequence([
      Animated.timing(stir, { toValue: 1, duration: 500, easing: Easing.out(Easing.cubic), useNativeDriver: native }),
      Animated.timing(stir, { toValue: 0, duration: 3000, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
    ]).start();
  };

  const offset = progress.interpolate({ inputRange: [0, 1], outputRange: [CIRC, 0] });
  const swirl = stir.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "40deg"] });
  const boost = stir.interpolate({ inputRange: [0, 1], outputRange: [1, 1.7] });
  const c = D / 2;

  return (
    <View style={styles.root} pointerEvents="box-none">
      <View style={styles.stage} pointerEvents="box-none">
        {/* Mist layer */}
        <Animated.View
          style={[styles.layer, { transform: [{ rotate: swirl }, { scale: stir.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) }] }]}
          pointerEvents="none"
        >
          {wisps.slice(0, wispN).map((w, i) => {
            const op = w.p.interpolate({ inputRange: [0, 0.2, 0.65, 1], outputRange: [0, 1, 0.55, 0] });
            return (
              <Animated.View
                key={i}
                style={{
                  position: "absolute", left: c - w.w / 2, top: c - w.h / 2,
                  opacity: Animated.multiply(op, boost),
                  transform: [
                    { translateX: Animated.add(w.x, w.sway.interpolate({ inputRange: [0, 1], outputRange: [-7, 7] })) },
                    { translateY: w.y },
                    { rotate: w.sway.interpolate({ inputRange: [0, 1], outputRange: ["-14deg", "14deg"] }) },
                    { scaleX: w.p.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1.25] }) },
                    { scaleY: w.p.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.5] }) },
                  ],
                }}
              >
                <Wisp w={w.w} h={w.h} color={palette[w.tone]} opacity={w.tone === 2 ? 0.6 : 1} />
              </Animated.View>
            );
          })}
          {sparks.slice(0, sparkN).map((v, i) => {
            const sp = sparkSpec[i];
            const x0 = Math.cos(sp.ang) * sp.r * (D / 100);
            const y0 = Math.sin(sp.ang) * sp.r * (D / 100);
            return (
              <Animated.View
                key={`s${i}`}
                style={{
                  position: "absolute", left: c - sp.size / 2, top: c - sp.size / 2,
                  width: sp.size, height: sp.size, borderRadius: sp.size,
                  backgroundColor: theme.glow,
                  opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 0.95, 0.5, 0] }),
                  transform: [
                    { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [x0, x0 + Math.cos(sp.ang) * sp.dist * 0.6] }) },
                    { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [y0, y0 + Math.sin(sp.ang) * sp.dist * 0.6 - sp.dist] }) },
                  ],
                }}
              />
            );
          })}
        </Animated.View>

        {/* Ready glow */}
        <Animated.View
          pointerEvents="none"
          style={[styles.glow, { opacity: breathe.interpolate({ inputRange: [0, 1], outputRange: [busy ? 0.15 : 0.3, busy ? 0.3 : 0.6] }) }]}
        >
          <Svg width={D * 1.5} height={D * 1.5}>
            <Defs>
              <RadialGradient id="gl" cx="50%" cy="50%" r="50%">
                <Stop offset="0.4" stopColor={theme.glow} stopOpacity={0.55} />
                <Stop offset="1" stopColor={theme.glow} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Circle cx={D * 0.75} cy={D * 0.75} r={D * 0.75} fill="url(#gl)" />
          </Svg>
        </Animated.View>

        {inDungeon && (
          <>
            <Animated.View
              pointerEvents="none"
              style={[styles.layer, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) }] }]}
            >
              <Svg width={D} height={D} viewBox={`0 0 ${VB} ${VB}`}>
                <Circle cx={VB / 2} cy={VB / 2} r={R + 7} fill="none" stroke={theme.glow} strokeWidth={2} strokeDasharray="3 9" opacity={0.8} />
              </Svg>
            </Animated.View>
            <Animated.View pointerEvents="none" style={[styles.glow, { opacity: flash }]}>
              <Svg width={D * 1.5} height={D * 1.5}>
                <Defs>
                  <RadialGradient id="fl" cx="50%" cy="50%" r="50%">
                    <Stop offset="0.3" stopColor="#E9C6FF" stopOpacity={0.6} />
                    <Stop offset="1" stopColor="#E9C6FF" stopOpacity={0} />
                  </RadialGradient>
                </Defs>
                <Circle cx={D * 0.75} cy={D * 0.75} r={D * 0.75} fill="url(#fl)" />
              </Svg>
            </Animated.View>
          </>
        )}

        {/* Cooldown ring */}
        <Svg width={D} height={D} viewBox={`0 0 ${VB} ${VB}`} style={styles.layer} pointerEvents="none">
          <Circle cx={VB / 2} cy={VB / 2} r={R} fill="none" stroke="#120E0B" strokeWidth={11} />
          <AnimatedCircle
            cx={VB / 2}
            cy={VB / 2}
            r={R}
            fill="none"
            stroke={theme.glow}
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={`${CIRC} ${CIRC}`}
            strokeDashoffset={offset as any}
            transform={`rotate(-90 ${VB / 2} ${VB / 2})`}
          />
        </Svg>

        <Pressable
          onPress={onPress}
          onPressIn={() => { disturb(); onPressIn(); }}
          onPressOut={onPressOut}
          disabled={busy}
          testID="scene-press-button"
          style={({ pressed }) => [styles.layer, { borderRadius: D / 2 }, pressed && { transform: [{ scale: 0.95 }] }]}
        >
          <Medallion theme={theme} lit={!busy} />
        </Pressable>
      </View>
      <Text style={[styles.label, { color: busy ? theme.glow : "#FFE7B0" }]}>{busy ? "EXPLORING" : "EXPLORE"}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { alignItems: "center", width: D, alignSelf: "center", marginTop: -(D / 2 - 6) },
  stage: { width: D, height: D },
  layer: { position: "absolute", left: 0, top: 0, width: D, height: D },
  glow: { position: "absolute", left: -D * 0.25, top: -D * 0.25, width: D * 1.5, height: D * 1.5 },
  label: { marginTop: 1, fontSize: 11, fontFamily: "Cinzel_700Bold", letterSpacing: 2 },
});
