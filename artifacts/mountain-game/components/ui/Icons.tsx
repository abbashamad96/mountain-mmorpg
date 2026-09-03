import React from "react";
import {
  StyleProp,
  StyleSheet,
  Text,
  TextStyle,
  ViewStyle,
} from "react-native";

type IconProps = {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<TextStyle | ViewStyle>;
};

const SYMBOLS: Record<string, string> = {
  "add-circle": "⊕",
  "alert-circle": "!",
  "arrow-back": "←",
  "arrow-right": "→",
  "bag-add": "▣+",
  add: "+",
  award: "★",
  bell: "♢",
  "book-open": "▤",
  cart: "🛒",
  cash: "$",
  chatbubbles: "▰",
  check: "✓",
  "checkmark-done": "✓",
  "checkbox-outline": "□",
  "chevron-down": "⌄",
  "chevron-forward": "›",
  "chevron-right": "›",
  circle: "●",
  clock: "◷",
  close: "×",
  construct: "⚒",
  cube: "◇",
  description: "▤",
  "edit-2": "✎",
  "exit-outline": "↪",
  filter: "▽",
  flash: "ϟ",
  flask: "⚗",
  gift: "□",
  globe: "◎",
  hammer: "⚒",
  inbox: "▣",
  location: "◆",
  lock: "▣",
  "log-out": "↪",
  mail: "✉",
  map: "⌖",
  megaphone: "◁",
  "message-circle": "▰",
  minus: "−",
  multiplayer: "♟",
  package: "▣",
  person: "●",
  plus: "+",
  pricetag: "◇",
  pricetags: "◇",
  refresh: "↻",
  "refresh-cw": "↻",
  remove: "−",
  repeat: "↻",
  scissors: "✂",
  send: "➤",
  shield: "◈",
  "shopping-bag": "▣",
  skull: "☠",
  store: "▥",
  storefront: "▥",
  "swap-horizontal": "⇄",
  unlock: "□",
  user: "●",
  users: "♟",
  "wifi-off": "⌁",
  x: "×",
};

/**
 * Font icon assets were unreliable in the Expo web/native preview bundle.
 * These icons intentionally use platform text symbols, so controls never
 * become invisible while a font asset is loading or missing.
 */
function SymbolIcon({ name, size = 24, color = "#fff", style }: IconProps) {
  const symbol = SYMBOLS[name] ?? "•";
  return (
    <Text
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.icon, { color, fontSize: size, lineHeight: Math.ceil(size * 1.05) }, style as StyleProp<TextStyle>]}
    >
      {symbol}
    </Text>
  );
}

type SymbolIconComponent = React.MemoExoticComponent<typeof SymbolIcon> & {
  glyphMap: typeof SYMBOLS;
};

function createSymbolIcon(): SymbolIconComponent {
  const component = React.memo(SymbolIcon) as SymbolIconComponent;
  component.glyphMap = SYMBOLS;
  return component;
}

export const Feather = createSymbolIcon();
export const Ionicons = createSymbolIcon();

const styles = StyleSheet.create({
  icon: {
    fontFamily: undefined,
    fontWeight: "700",
    textAlign: "center",
    includeFontPadding: false,
  },
});