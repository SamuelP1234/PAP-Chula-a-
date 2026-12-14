import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StyleSheet, View } from 'react-native';
import { BottomTabBar } from '../components/BottomTabBar';
import { AuthProvider } from '../providers/auth';
import { I18nProvider } from '../providers/i18n';
import { QueryProvider } from '../providers/query';
import { ThemeProvider, useAppTheme } from '../providers/theme';

function Navigator(): React.JSX.Element {
  const { colors } = useAppTheme();
  return (
    <View style={styles.flex}>
      <StatusBar style="auto" />
      <View style={styles.flex}>
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
            animation: 'slide_from_right',
          }}
        />
      </View>
      <BottomTabBar />
    </View>
  );
}

export default function RootLayout(): React.JSX.Element {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryProvider>
          <I18nProvider>
            <ThemeProvider>
              <AuthProvider>
                <Navigator />
              </AuthProvider>
            </ThemeProvider>
          </I18nProvider>
        </QueryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  flex: { flex: 1 },
});
