import { useEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import {
  DarkTheme,
  DefaultTheme,
  Stack,
  ThemeProvider as NavigationThemeProvider,
} from 'expo-router'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { Platform } from 'react-native'
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { SummaryOverlay } from '../components/SummarySheet'
import { RestTimerHost } from '../components/RestTimerOverlay'
import { AppProvider } from '../store/AppProvider'
import { RestProvider } from '../store/RestProvider'
import { useApp } from '../store/context'
import { ThemeProvider, useTheme } from '../theme/ThemeProvider'

SplashScreen.preventAutoHideAsync().catch(() => {
  // The splash may already be gone during fast refresh.
})

function SessionKeepAwake() {
  useEffect(() => {
    if (Platform.OS === 'web') return
    let mounted = true
    let activated = false
    const tag = 'gzclp-session'
    void activateKeepAwakeAsync(tag)
      .then(() => {
        activated = true
        // The session may have ended while the lock was being acquired.
        if (!mounted) void deactivateKeepAwake(tag).catch(() => {})
      })
      .catch(() => {
        // Keep-awake is best-effort; the session still works without it.
      })
    return () => {
      mounted = false
      if (activated) void deactivateKeepAwake(tag).catch(() => {})
    }
  }, [])
  return null
}

/** Reads the saved appearance preference and feeds the theme provider. */
function ThemedApp({ children }: { children: ReactNode }) {
  const { data } = useApp()
  return <ThemeProvider preference={data.settings.theme}>{children}</ThemeProvider>
}

function RootNavigator() {
  const { data } = useApp()
  const { colors, scheme } = useTheme()

  const navigationTheme = useMemo(() => {
    const base = scheme === 'dark' ? DarkTheme : DefaultTheme
    return {
      ...base,
      colors: {
        ...base.colors,
        background: colors.bg,
        card: colors.bg,
        text: colors.text,
        border: colors.line,
        primary: colors.accent,
        notification: colors.miss,
      },
    }
  }, [colors, scheme])

  return (
    <NavigationThemeProvider value={navigationTheme}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="onboarding"
          options={{ animation: 'fade', gestureEnabled: false }}
        />
      </Stack>
      {data.settings.setupComplete && data.activeSession && <SessionKeepAwake />}
      {data.settings.setupComplete && <SummaryOverlay />}
      <RestTimerHost />
    </NavigationThemeProvider>
  )
}

export default function RootLayout() {
  useEffect(() => {
    void SplashScreen.hideAsync().catch(() => {})
  }, [])

  return (
    <SafeAreaProvider>
      <AppProvider>
        <ThemedApp>
          <RestProvider>
            <RootNavigator />
          </RestProvider>
        </ThemedApp>
      </AppProvider>
    </SafeAreaProvider>
  )
}
