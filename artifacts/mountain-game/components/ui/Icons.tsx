import React from "react";
import { StyleProp, ViewStyle } from "react-native";
import Svg, {
  Circle,
  Line,
  Path,
  Polygon,
  Polyline,
  Rect,
} from "react-native-svg";

type IconProps = {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle>;
};

const glyphMap: Record<string, number> = {
  "add-circle": 1, "alert-circle": 1, "arrow-back": 1, "arrow-right": 1,
  "bag-add": 1, add: 1, award: 1, bell: 1, "book-open": 1, cart: 1,
  cash: 1, chatbubbles: 1, check: 1, "checkmark-done": 1,
  "checkbox-outline": 1, "chevron-down": 1, "chevron-forward": 1,
  "chevron-right": 1, circle: 1, clock: 1, close: 1, construct: 1,
  cube: 1, description: 1, "edit-2": 1, "exit-outline": 1, filter: 1,
  flash: 1, flask: 1, gift: 1, globe: 1, hammer: 1, inbox: 1,
  location: 1, lock: 1, "log-out": 1, mail: 1, map: 1, megaphone: 1,
  "message-circle": 1, minus: 1, multiplayer: 1, package: 1, person: 1,
  plus: 1, pricetag: 1, pricetags: 1, refresh: 1, "refresh-cw": 1,
  remove: 1, repeat: 1, scissors: 1, send: 1, shield: 1, "shield-checkmark": 1,
  "shopping-bag": 1, skull: 1, store: 1, storefront: 1,
  "swap-horizontal": 1, unlock: 1, user: 1, users: 1, "wifi-off": 1, x: 1,
  "lock-closed": 1, leaf: 1, flame: 1, cut: 1, "hand-left": 1,
};

type ShapeProps = { color: string; strokeWidth: number };

function Shape({ name, color, strokeWidth }: ShapeProps & { name: string }) {
  const common = {
    fill: "none" as const,
    stroke: color,
    strokeWidth,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "close":
    case "x":
      return <><Line x1="5" y1="5" x2="19" y2="19" {...common} /><Line x1="19" y1="5" x2="5" y2="19" {...common} /></>;
    case "check":
    case "checkmark-done":
      return <><Polyline points="4,12 9,17 20,6" {...common} />{name === "checkmark-done" && <Polyline points="1,12 6,17" {...common} opacity={0.55} />}</>;
    case "plus":
    case "add":
      return <><Line x1="12" y1="5" x2="12" y2="19" {...common} /><Line x1="5" y1="12" x2="19" y2="12" {...common} /></>;
    case "minus":
    case "remove":
      return <Line x1="5" y1="12" x2="19" y2="12" {...common} />;
    case "add-circle":
      return <><Circle cx="12" cy="12" r="9" {...common} /><Line x1="12" y1="8" x2="12" y2="16" {...common} /><Line x1="8" y1="12" x2="16" y2="12" {...common} /></>;
    case "arrow-back":
      return <><Line x1="19" y1="12" x2="5" y2="12" {...common} /><Polyline points="11,6 5,12 11,18" {...common} /></>;
    case "arrow-right":
      return <><Line x1="5" y1="12" x2="19" y2="12" {...common} /><Polyline points="13,6 19,12 13,18" {...common} /></>;
    case "chevron-down":
      return <Polyline points="5,9 12,16 19,9" {...common} />;
    case "chevron-forward":
    case "chevron-right":
      return <Polyline points="9,5 16,12 9,19" {...common} />;
    case "map":
      return <><Path d="M3 5.5 8.5 3l7 3 5.5-2.5v15L15.5 21l-7-3L3 20.5z" {...common} /><Line x1="8.5" y1="3" x2="8.5" y2="18" {...common} /><Line x1="15.5" y1="6" x2="15.5" y2="21" {...common} /></>;
    case "location":
      return <><Path d="M12 21s7-6.1 7-12A7 7 0 0 0 5 9c0 5.9 7 12 7 12z" {...common} /><Circle cx="12" cy="9" r="2.5" {...common} /></>;
    case "shopping-bag":
    case "bag-add":
      return <><Path d="M5 8h14l1 12H4L5 8z" {...common} /><Path d="M8 8V6a4 4 0 0 1 8 0v2" {...common} />{name === "bag-add" && <><Line x1="12" y1="11" x2="12" y2="16" {...common} /><Line x1="9.5" y1="13.5" x2="14.5" y2="13.5" {...common} /></>}</>;
    case "package":
    case "inbox":
    case "cube":
      return <><Path d="m3 7 9-4 9 4-9 4-9-4z" {...common} /><Path d="M3 7v10l9 4 9-4V7M12 11v10" {...common} /><Path d="m7 5 9 4" {...common} /></>;
    case "cart":
      return <><Path d="M3 4h2l2.2 10.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L20 8H6" {...common} /><Circle cx="9" cy="19" r="1" fill={color} /><Circle cx="18" cy="19" r="1" fill={color} /></>;
    case "filter":
      return <Path d="M4 5h16l-6.2 7v5l-3.6 2v-7L4 5z" {...common} />;
    case "award":
      return <><Circle cx="12" cy="9" r="6" {...common} /><Path d="m8 14-1 7 5-3 5 3-1-7" {...common} /><Polyline points="12,5.5 13,8 15.5,8 13.5,9.5 14.2,12 12,10.5 9.8,12 10.5,9.5 8.5,8 11,8" {...common} /></>;
    case "message-circle":
    case "chatbubbles":
      return <><Path d="M20 11.5a7.5 7.5 0 0 1-8 7.5 8.5 8.5 0 0 1-4-.9L4 20l1.2-3.5A7.4 7.4 0 0 1 4 11.5 7.7 7.7 0 0 1 12 4a7.7 7.7 0 0 1 8 7.5z" {...common} /><Circle cx="8.5" cy="12" r="0.7" fill={color} /><Circle cx="12" cy="12" r="0.7" fill={color} /><Circle cx="15.5" cy="12" r="0.7" fill={color} /></>;
    case "send":
      return <><Path d="m21 3-7.5 18-3.5-7-7-3.5L21 3z" {...common} /><Line x1="10" y1="14" x2="14" y2="10" {...common} /></>;
    case "bell":
      return <><Path d="M18 10a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9z" {...common} /><Path d="M10 22h4" {...common} /></>;
    case "book-open":
    case "description":
      return <><Path d="M3 5.5A2.5 2.5 0 0 1 5.5 3H11v17H5.5A2.5 2.5 0 0 0 3 22V5.5zM21 5.5A2.5 2.5 0 0 0 18.5 3H13v17h5.5A2.5 2.5 0 0 1 21 22V5.5z" {...common} />{name === "description" && <Line x1="15" y1="7" x2="19" y2="7" {...common} />}</>;
    case "users":
    case "multiplayer":
      return <><Circle cx="9" cy="8" r="3" {...common} /><Path d="M3 20a6 6 0 0 1 12 0M16 5.5a3 3 0 0 1 0 5.8M17 14a5 5 0 0 1 4 6" {...common} /></>;
    case "user":
    case "person":
      return <><Circle cx="12" cy="7" r="3.5" {...common} /><Path d="M4 21a8 8 0 0 1 16 0" {...common} /></>;
    case "store":
    case "storefront":
      return <><Path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10a3 3 0 0 0 5 0 3 3 0 0 0 5 0 3 3 0 0 0 5 0 3 3 0 0 0 5 0" {...common} /><Path d="M9 20v-5h6v5" {...common} /></>;
    case "globe":
      return <><Circle cx="12" cy="12" r="9" {...common} /><Path d="M3 12h18M12 3c2.5 2.6 3.5 5.6 3.5 9s-1 6.4-3.5 9c-2.5-2.6-3.5-5.6-3.5-9S9.5 5.6 12 3z" {...common} /></>;
    case "cash":
      return <><Rect x="3" y="6" width="18" height="12" rx="2" {...common} /><Circle cx="12" cy="12" r="3" {...common} /><Path d="M6 9h.01M18 15h.01" {...common} /></>;
    case "pricetag":
    case "pricetags":
      return <Path d="M20 13 13 20l-9-9V4h7l9 9zM7.5 7.5h.01" {...common} />;
    case "shield":
    case "shield-checkmark":
      return <Path d="M12 3 20 6v5c0 5-3.2 8.5-8 10-4.8-1.5-8-5-8-10V6l8-3z" {...common} />;
    case "lock":
    case "lock-closed":
    case "unlock":
      return <><Rect x="5" y="10" width="14" height="10" rx="2" {...common} /><Path d={name === "lock" ? "M8 10V7a4 4 0 0 1 8 0v3" : "M8 10V7a4 4 0 0 1 7-2.6"} {...common} /><Circle cx="12" cy="15" r="1" fill={color} /></>;
    case "clock":
      return <><Circle cx="12" cy="12" r="9" {...common} /><Polyline points="12,7 12,12 16,14" {...common} /></>;
    case "flash":
      return <Path d="m13 2-9 12h7l-1 8 9-12h-7l1-8z" {...common} />;
    case "construct":
    case "hammer":
      return <><Path d="m14 5 5 5M3 21l8-8M13 4l2-2 6 6-2 2M9 15l-4-4 4-4 4 4" {...common} /></>;
    case "leaf":
      return <><Path d="M20 4C10 4 4 9 4 17c0 2 1 3 1 3s3 1 5-1c5-2 8-7 10-15z" {...common} /><Path d="M4 20c3-4 7-7 12-10" {...common} /></>;
    case "flame":
      return <Path d="M12 22c4 0 7-2.8 7-7.2 0-3.2-1.7-5.3-4.3-7.8.1 2.6-1 4-2.2 4.8C12.8 7.3 10.5 5.2 9 2c-.4 4.8-5 6.4-5 12.8C4 18.9 7.3 22 12 22z" {...common} />;
    case "cut":
      return <><Circle cx="6" cy="7" r="2.5" {...common} /><Circle cx="6" cy="17" r="2.5" {...common} /><Path d="m8 8 9 8M8 16l9-8M17 8l3-3M17 16l3 3" {...common} /></>;
    case "hand-left":
      return <Path d="M8 12V6a1.5 1.5 0 0 1 3 0v5V5a1.5 1.5 0 0 1 3 0v6V6a1.5 1.5 0 0 1 3 0v7l1-1a1.5 1.5 0 0 1 2.4 1.8l-3.2 5A4 4 0 0 1 13.8 21H11a5 5 0 0 1-4.3-2.5L4 13.7A1.5 1.5 0 0 1 6.6 12L8 14" {...common} />;
    case "scissors":
      return <><Circle cx="6" cy="7" r="2.5" {...common} /><Circle cx="6" cy="17" r="2.5" {...common} /><Path d="m8 8 12 10M8 16 20 6" {...common} /></>;
    case "flask":
      return <Path d="M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4A2 2 0 0 0 19 18l-5-9V3M7 16h10" {...common} />;
    case "gift":
      return <><Rect x="4" y="9" width="16" height="11" rx="1" {...common} /><Path d="M3 9h18M12 9v11M12 9H8a2.5 2.5 0 1 1 2.5-2.5C12 6.5 12 9 12 9zm0 0h4a2.5 2.5 0 1 0-2.5-2.5C12 6.5 12 9 12 9z" {...common} /></>;
    case "refresh":
    case "refresh-cw":
    case "repeat":
      return <><Path d="M20 11a8 8 0 0 0-14.8-4L3 9M4 4v5h5M4 13a8 8 0 0 0 14.8 4L21 15M20 20v-5h-5" {...common} /></>;
    case "edit-2":
      return <><Path d="m4 20 4-.8L19 8.2a2 2 0 0 0-3-3L5 16.2 4 20z" {...common} /><Path d="m14.5 6.5 3 3" {...common} /></>;
    case "mail":
      return <><Rect x="3" y="5" width="18" height="14" rx="2" {...common} /><Polyline points="4,7 12,13 20,7" {...common} /></>;
    case "megaphone":
      return <><Path d="m3 11 14-5v12L3 13v-2zM17 9h3v6h-3M6 14l2 6h3l-2-5" {...common} /></>;
    case "exit-outline":
    case "log-out":
      return <><Path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5M15 8l5 4-5 4M20 12H9" {...common} /></>;
    case "wifi-off":
      return <><Path d="M3 8a14 14 0 0 1 18 0M6 12a9 9 0 0 1 7-2M9.5 16a4 4 0 0 1 3.5-.2M3 3l18 18" {...common} /></>;
    case "alert-circle":
      return <><Circle cx="12" cy="12" r="9" {...common} /><Line x1="12" y1="8" x2="12" y2="13" {...common} /><Line x1="12" y1="17" x2="12" y2="17" {...common} /></>;
    case "circle":
      return <Circle cx="12" cy="12" r="8" {...common} />;
    case "skull":
      return <><Path d="M5 10a7 7 0 0 1 14 0v3a4 4 0 0 1-3 3.8V20H8v-3.2A4 4 0 0 1 5 13v-3z" {...common} /><Circle cx="9" cy="11" r="1.5" {...common} /><Circle cx="15" cy="11" r="1.5" {...common} /><Path d="M10 16h4" {...common} /></>;
    case "swap-horizontal":
      return <><Polyline points="7,7 3,11 7,15" {...common} /><Line x1="3" y1="11" x2="17" y2="11" {...common} /><Polyline points="17,9 21,13 17,17" {...common} /><Line x1="21" y1="13" x2="7" y2="13" {...common} /></>;
    default:
      return <Circle cx="12" cy="12" r="7" {...common} />;
  }
}

function VectorIcon({ name, size = 24, color = "#fff", style }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" style={style}>
      <Shape name={name} color={color} strokeWidth={Math.max(1.5, size / 11)} />
    </Svg>
  );
}

type IconComponent = React.MemoExoticComponent<typeof VectorIcon> & {
  glyphMap: typeof glyphMap;
};

function createIcon(): IconComponent {
  const component = React.memo(VectorIcon) as IconComponent;
  component.glyphMap = glyphMap;
  return component;
}

export const Feather = createIcon();
export const Ionicons = createIcon();