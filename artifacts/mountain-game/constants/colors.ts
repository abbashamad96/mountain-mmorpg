const tintColorLight = "#E08A2E";

export default {
  light: {
    text: "#EADFCB",
    background: "#0A0807",
    tint: tintColorLight,
    tabIconDefault: "#4A3D32",
    tabIconSelected: tintColorLight,
  },
  dark: {
    text: "#EADFCB",
    background: "#0A0807",
    tint: tintColorLight,
    tabIconDefault: "#4A3D32",
    tabIconSelected: tintColorLight,
  },
  game: {
    // Base surfaces
    background: "#0A0807",
    backgroundDeep: "#050403",
    surface: "#15110E",
    surfaceAlt: "#1F1813",
    surfaceHi: "#2B2119",
    border: "#3D2F22",

    // Gold / metal
    gold: "#E08A2E",
    goldLight: "#FFB45A",
    goldBright: "#FFD9A0",
    goldDark: "#94501A",
    goldDeep: "#4D2509",
    silver: "#A9A196",

    // Gem accents
    red: "#B3262B",
    redLight: "#EE5A45",
    green: "#4CAF70",
    greenLight: "#6FD090",
    blue: "#2F9DB8",
    blueLight: "#6FE0EE",
    purple: "#8B5CF0",
    purpleLight: "#B89CF5",
    ember: "#FF6A2A",
    emberLight: "#FFA14D",

    // Text
    text: "#EADFCB",
    textDim: "#A39684",
    textMuted: "#6E6253",
    disabled: "#2B241D",
  },
  // Gradient stops for gem bars, buttons, and frames
  grad: {
    gold: ["#FFD9A0", "#E08A2E", "#8C4A14"] as const,
    goldButton: ["#F5A850", "#C9651A", "#7A3A0C"] as const,
    ruby: ["#EE5A45", "#C5302C", "#6E1114"] as const,
    sapphire: ["#6FE0EE", "#2F9DB8", "#1B5F73"] as const,
    emerald: ["#7FE0A0", "#3FAE68", "#1E6E3E"] as const,
    amethyst: ["#C7A8F8", "#8B5CF0", "#5A2EAE"] as const,
    ember: ["#FFB060", "#FF6A2A", "#B8400C"] as const,
    panel: ["#1F1813", "#120E0B"] as const,
    panelHi: ["#33271D", "#17110D"] as const,
    glow: ["rgba(224,138,46,0.22)", "rgba(224,138,46,0)"] as const,
    danger: ["#E0524C", "#A52521"] as const,
    dark: ["#1A1410", "#0A0706"] as const,
  },
};
