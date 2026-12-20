import React, { ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Colors from "@/constants/colors";

/** Gold trim across the top edge of a bottom sheet. */
export function SheetTrim() {
  return (
    <LinearGradient
      colors={[Colors.game.goldDark, Colors.game.goldBright, Colors.game.goldDark]}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
      style={styles.trim}
      pointerEvents="none"
    />
  );
}

interface SheetHeaderProps {
  title: string;
  onClose: () => void;
  left?: ReactNode;
  closeTestID?: string;
}

/** Centered title with a framed close button, shared by every sheet. */
export function SheetHeader({ title, onClose, left, closeTestID }: SheetHeaderProps) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>{left}</View>
      <Text style={styles.title} numberOfLines={1} pointerEvents="none">{title}</Text>
      <Pressable
        testID={closeTestID}
        style={styles.close}
        onPress={onClose}
        hitSlop={8}
        accessibilityLabel={`Close ${title}`}
      >
        <Text style={styles.closeTxt}>✕</Text>
      </Pressable>
    </View>
  );
}

export const sheetSurface = {
  backgroundColor: "#15110E",
  borderTopLeftRadius: 22,
  borderTopRightRadius: 22,
  borderWidth: 2.5,
  borderBottomWidth: 0,
  borderColor: Colors.game.goldDark,
  overflow: "hidden" as const,
};

const styles = StyleSheet.create({
  trim: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 40, marginBottom: 12 },
  left: { flexDirection: "row", alignItems: "center", gap: 8, minWidth: 40, zIndex: 2 },
  title: {
    position: "absolute", left: 0, right: 0, textAlign: "center",
    fontSize: 20, fontFamily: "Cinzel_700Bold", color: Colors.game.goldLight, letterSpacing: 3,
  },
  close: {
    width: 40, height: 36, borderRadius: 10, alignItems: "center", justifyContent: "center",
    borderWidth: 2.5, borderColor: Colors.game.goldDark, backgroundColor: "#1A1410", zIndex: 2,
  },
  closeTxt: { fontSize: 16, color: Colors.game.goldLight, fontFamily: "Cinzel_700Bold" },
});
