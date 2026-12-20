import React from "react";
import Svg, { Circle, Path } from "react-native-svg";

export type EmblemName = "bag" | "anvil" | "coins" | "scroll" | "map" | "chat" | "sword" | "bell";

interface EmblemProps {
  name: EmblemName;
  size?: number;
  color: string;
}

/** Game emblem icons on a 24x24 grid (replace the generic Feather icons). */
export function Emblem({ name, size = 26, color }: EmblemProps) {
  const line = { fill: "none", stroke: color, strokeWidth: 2, strokeLinejoin: "round" as const, strokeLinecap: "round" as const };
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {name === "bag" && (<><Path d="M9 5Q9 2 12 2Q15 2 15 5M7 8Q7 5 10 5H14Q17 5 17 8M6 9H18Q20 9 20 11V20Q20 22 18 22H6Q4 22 4 20V11Q4 9 6 9Z" {...line} /><Path d="M8 15H16V19H8ZM12 15V19" {...line} /></>)}
      {name === "anvil" && <Path d="M3 7H17Q21 7 21 11H15L14 13V16H17V19H6V16H9V13Q5 13 3 9Z" fill={color} />}
      {name === "coins" && (<><Path d="M5 7Q5 4 12 4Q19 4 19 7Q19 10 12 10Q5 10 5 7Z" fill={color} /><Path d="M5 9V12Q5 15 12 15Q19 15 19 12V9Q19 12 12 12Q5 12 5 9ZM5 14V18Q5 21 12 21Q19 21 19 18V14Q19 17 12 17Q5 17 5 14Z" fill={color} opacity={0.8} /></>)}
      {name === "scroll" && <Path d="M6 4H18Q20 4 20 6V18Q20 20 18 20H8Q6 20 6 18V6Q6 4 4 4Q2 4 2 6V8H6M10 9H16M10 13H16" {...line} />}
      {name === "map" && <Path d="M3 6L9 4L15 6L21 4V18L15 20L9 18L3 20ZM9 4V18M15 6V20" {...line} />}
      {name === "chat" && <Path d="M4 5H20V16H11L6 20V16H4Z" {...line} />}
      {name === "bell" && <Path d="M6 17V11Q6 5 12 5Q18 5 18 11V17L20 19H4ZM10 21H14" {...line} />}
      {name === "sword" && <Path d="M18 2L22 6L10 18L7 15ZM5 17L7 19L4 22L2 20Z" fill={color} />}
    </Svg>
  );
}
