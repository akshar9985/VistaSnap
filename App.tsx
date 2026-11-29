import React from 'react';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { VistaProvider } from './src/context/VistaStore';
import { CameraScreen } from './src/screens/CameraScreen';
import { ListingsScreen } from './src/screens/ListingsScreen';
import { AIStudioScreen } from './src/screens/AIStudioScreen';
import { MotionAndWebsiteScreen } from './src/screens/MotionAndWebsiteScreen';
import { CreditsAndSettingsScreen } from './src/screens/CreditsAndSettingsScreen';
import { VistaTheme } from './src/theme/theme';

const Tab = createBottomTabNavigator();
const NavTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: VistaTheme.colors.background, card: '#FFFFFF', primary: VistaTheme.colors.primary, text: VistaTheme.colors.textPrimary, border: VistaTheme.colors.border },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <VistaProvider>
        <NavigationContainer theme={NavTheme}>
          <StatusBar style="dark" />
          <Tab.Navigator
            initialRouteName="Camera"
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarActiveTintColor: VistaTheme.colors.primary,
              tabBarInactiveTintColor: VistaTheme.colors.textMuted,
              tabBarStyle: { backgroundColor: '#FFFFFF', borderTopColor: VistaTheme.colors.border, height: 62, paddingBottom: 6, paddingTop: 6 },
              tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
              tabBarIcon: ({ color, size }) => {
                let icon: keyof typeof Ionicons.glyphMap = 'camera';
                if (route.name === 'Camera') icon = 'camera';
                else if (route.name === 'Listings') icon = 'home';
                else if (route.name === 'AIStudio') icon = 'sparkles';
                else if (route.name === 'MotionWeb') icon = 'film';
                else if (route.name === 'Credits') icon = 'flash';
                return <Ionicons name={icon} size={size} color={color} />;
              },
            })}
          >
            <Tab.Screen name="Camera" component={CameraScreen} options={{ title: 'HDR Camera' }} />
            <Tab.Screen name="Listings" component={ListingsScreen} options={{ title: 'Listings' }} />
            <Tab.Screen name="AIStudio" component={AIStudioScreen} options={{ title: 'AI Studio' }} />
            <Tab.Screen name="MotionWeb" component={MotionAndWebsiteScreen} options={{ title: 'Motion & Web' }} />
            <Tab.Screen name="Credits" component={CreditsAndSettingsScreen} options={{ title: 'Credits' }} />
          </Tab.Navigator>
        </NavigationContainer>
      </VistaProvider>
    </SafeAreaProvider>
  );
}
