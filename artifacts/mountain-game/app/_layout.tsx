import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from "@expo-google-fonts/inter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Feather as FeatherIcon, Ionicons as IoniconsIcon } from "@expo/vector-icons";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { KeyboardProvider } from "react-native-keyboard-controller";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Platform, View, useWindowDimensions } from "react-native";

import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GameProvider } from "@/context/GameContext";
import { MultiplayerProvider } from "@/context/MultiplayerContext";

SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient();

function getWebIconFontFamily(source: string | number) {
  return typeof source === "string"
    ? source.replace(/\.(?:ttf|otf)(?:\?.*)?$/i, "")
    : null;
}

const featherFontSource = FeatherIcon.font[FeatherIcon.getFontFamily()];
const ioniconsFontSource = IoniconsIcon.font[IoniconsIcon.getFontFamily()];
const webIconFontAliases =
  Platform.OS === "web"
    ? {
        ...(getWebIconFontFamily(featherFontSource)
          ? { [getWebIconFontFamily(featherFontSource)!]: featherFontSource }
          : {}),
        ...(getWebIconFontFamily(ioniconsFontSource)
          ? { [getWebIconFontFamily(ioniconsFontSource)!]: ioniconsFontSource }
          : {}),
      }
    : {};

function WebWidthCap({ children }: { children: React.ReactNode }) {
  const { width } = useWindowDimensions();
  const BREAKPOINT = 900;
  const capped = width > BREAKPOINT;
  return (
    <View style={{ flex: 1, alignItems: "center", backgroundColor: "#000" }}>
      <View style={{ width: capped ? "60%" : "100%", flex: 1 }}>
        {children}
      </View>
    </View>
  );
}

function RootLayoutNav() {
  const content = (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
    </Stack>
  );

  if (Platform.OS === "web") {
    return <WebWidthCap>{content}</WebWidthCap>;
  }

  return content;
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    ...FeatherIcon.font,
    ...IoniconsIcon.font,
    ...webIconFontAliases,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <SafeAreaProvider>
      <ErrorBoundary
        onError={(error, stackTrace) => {
          console.error("[MountainGame render error]", error.message, stackTrace);
        }}
      >
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <GameProvider>
                <MultiplayerProvider>
                  <RootLayoutNav />
                </MultiplayerProvider>
              </GameProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}
