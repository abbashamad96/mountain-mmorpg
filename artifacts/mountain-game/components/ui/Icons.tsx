import createIconSet from "@expo/vector-icons/build/createIconSet";
import featherGlyphMap from "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Feather.json";
import ioniconsGlyphMap from "@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json";

const featherFont = require("@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Feather.ttf");
const ioniconsFont = require("@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf");

/**
 * The Expo wrapper currently derives the web CSS family from the emitted
 * asset URL. That URL does not match the family registered by expo-font.
 * Keeping the font filenames explicit gives the web renderer stable family
 * names while preserving the normal Expo font loading behavior.
 */
export const Feather = createIconSet(featherGlyphMap, "Feather", featherFont);
export const Ionicons = createIconSet(ioniconsGlyphMap, "Ionicons", ioniconsFont);