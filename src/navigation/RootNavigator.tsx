import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import { COLORS } from '../theme/theme';
import {
  CommitmentsStackParamList,
  HomeStackParamList,
  MainTabParamList,
  ReviewStackParamList,
} from './types';
import { LoginScreen } from '../screens/LoginScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { CommitmentsListScreen } from '../screens/CommitmentsListScreen';
import { CommitmentDetailScreen } from '../screens/CommitmentDetailScreen';
import { SubmitEvidenceScreen } from '../screens/SubmitEvidenceScreen';
import { ReviewQueueScreen } from '../screens/ReviewQueueScreen';
import { EvidenceReviewDetailScreen } from '../screens/EvidenceReviewDetailScreen';
import { DelegationSummaryScreen } from '../screens/DelegationSummaryScreen';
import { ProfileScreen } from '../screens/ProfileScreen';

const HomeStack = createNativeStackNavigator<HomeStackParamList>();
const CommitmentsStack = createNativeStackNavigator<CommitmentsStackParamList>();
const ReviewStack = createNativeStackNavigator<ReviewStackParamList>();
const Tab = createBottomTabNavigator<MainTabParamList>();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.background,
    primary: COLORS.burgundy,
  },
};

const HomeStackNavigator: React.FC = () => (
  <HomeStack.Navigator screenOptions={{ headerShown: false }}>
    <HomeStack.Screen name="HomeMain" component={HomeScreen} />
    <HomeStack.Screen name="DelegationSummary" component={DelegationSummaryScreen} />
  </HomeStack.Navigator>
);

const CommitmentsStackNavigator: React.FC = () => (
  <CommitmentsStack.Navigator screenOptions={{ headerShown: false }}>
    <CommitmentsStack.Screen
      name="CommitmentsList"
      component={CommitmentsListScreen}
    />
    <CommitmentsStack.Screen
      name="CommitmentDetail"
      component={CommitmentDetailScreen}
    />
    <CommitmentsStack.Screen
      name="SubmitEvidence"
      component={SubmitEvidenceScreen}
    />
  </CommitmentsStack.Navigator>
);

const ReviewStackNavigator: React.FC = () => (
  <ReviewStack.Navigator screenOptions={{ headerShown: false }}>
    <ReviewStack.Screen name="ReviewQueue" component={ReviewQueueScreen} />
    <ReviewStack.Screen
      name="EvidenceReviewDetail"
      component={EvidenceReviewDetailScreen}
    />
  </ReviewStack.Navigator>
);

const MainTabsNavigator: React.FC = () => {
  const { isCoordinator, pendingReviewCount } = useAuth();
  const insets = useSafeAreaInsets();

  return (
    <Tab.Navigator
      initialRouteName="HomeTab"
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.burgundy,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.borderLight,
          borderTopWidth: 1,
          height: 60 + Math.max(insets.bottom, 6),
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
        },
        tabBarLabelStyle: {
          fontSize: 10.5,
          fontWeight: '700',
        },
      }}
    >
      <Tab.Screen
        name="HomeTab"
        component={HomeStackNavigator}
        options={{
          tabBarLabel: 'Inicio',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'home' : 'home-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Tab.Screen
        name="CommitmentsTab"
        component={CommitmentsStackNavigator}
        options={{
          tabBarLabel: 'Compromisos',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'clipboard' : 'clipboard-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />

      <Tab.Screen
        name="UploadEvidenceTab"
        component={SubmitEvidenceScreen}
        options={{
          tabBarLabel: 'Evidencia',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'camera' : 'camera-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />

      {isCoordinator ? (
        <Tab.Screen
          name="ReviewTab"
          component={ReviewStackNavigator}
          options={{
            tabBarLabel: 'Revisión',
            tabBarBadge: pendingReviewCount > 0 ? pendingReviewCount : undefined,
            tabBarBadgeStyle: {
              backgroundColor: COLORS.crimson,
              color: COLORS.textInverse,
              fontSize: 10,
              fontWeight: '800',
            },
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? 'checkmark-done-circle' : 'checkmark-done-circle-outline'}
                size={size}
                color={color}
              />
            ),
          }}
        />
      ) : null}

      <Tab.Screen
        name="ProfileTab"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Perfil',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'person-circle' : 'person-circle-outline'}
              size={size}
              color={color}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
};

export const RootNavigator: React.FC = () => {
  const { user, isRestoringSession } = useAuth();

  if (isRestoringSession) {
    return (
      <View style={styles.splashContainer}>
        <ActivityIndicator size="large" color={COLORS.textInverse} />
        <Text style={styles.splashTitle}>SGR La Serena</Text>
        <Text style={styles.splashSub}>Verificando sesión segura...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer theme={navigationTheme}>
      {user ? <MainTabsNavigator /> : <LoginScreen />}
    </NavigationContainer>
  );
};

const styles = StyleSheet.create({
  splashContainer: {
    flex: 1,
    backgroundColor: COLORS.wineDark,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  splashTitle: {
    color: COLORS.textInverse,
    fontSize: 20,
    fontWeight: '800',
    marginTop: 6,
  },
  splashSub: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 13,
  },
});
