import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { colors } from './theme';
import { SessionProvider, useSession } from './contexts/SessionContext';
import { LoadingView } from './components/ui';
import RosterScreen from './screens/auth/RosterScreen';
import PinScreen from './screens/auth/PinScreen';
import GeofenceScreen from './screens/auth/GeofenceScreen';
import LockScreen from './screens/auth/LockScreen';
import TodayScreen from './screens/caregiver/TodayScreen';
import ScheduleScreen from './screens/caregiver/ScheduleScreen';
import MessagesScreen from './screens/caregiver/MessagesScreen';
import ResidentsScreen from './screens/residents/ResidentsScreen';
import ResidentChartScreen from './screens/residents/ResidentChartScreen';
import DashboardScreen from './screens/admin/DashboardScreen';
import StaffScreen from './screens/admin/StaffScreen';
import CensusScreen from './screens/admin/CensusScreen';
import ReportsScreen from './screens/admin/ReportsScreen';
import MoreScreen from './screens/admin/MoreScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '700' },
};

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="Roster" component={RosterScreen} options={{ title: 'Hale Aloha — who are you?' }} />
      <Stack.Screen name="Pin" component={PinScreen} options={{ title: 'PIN' }} />
      <Stack.Screen name="Geofence" component={GeofenceScreen} options={{ title: 'Location check' }} />
    </Stack.Navigator>
  );
}

// Residents stack is shared: caregivers get it as a tab; admins reach the
// same chart from Census.
function ResidentsStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="ResidentList" component={ResidentsScreen} options={{ title: 'Residents' }} />
      <Stack.Screen name="ResidentChart" component={ResidentChartScreen} options={({ route }) => ({ title: route.params.name })} />
    </Stack.Navigator>
  );
}

function CensusStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name="CensusHome" component={CensusScreen} options={{ title: 'Census' }} />
      <Stack.Screen name="ResidentChart" component={ResidentChartScreen} options={({ route }) => ({ title: route.params.name })} />
    </Stack.Navigator>
  );
}

const wrap = (Component, title) => function Wrapped() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen name={`${title}Home`} component={Component} options={{ title }} />
    </Stack.Navigator>
  );
};

const CAREGIVER_TABS = [
  ['Today', 'today', wrap(TodayScreen, 'Today')],
  ['Residents', 'people', ResidentsStack],
  ['Schedule', 'calendar', wrap(ScheduleScreen, 'Schedule')],
  ['Messages', 'chatbubbles', wrap(MessagesScreen, 'Messages')],
];

const ADMIN_TABS = [
  ['Dashboard', 'speedometer', wrap(DashboardScreen, 'Dashboard')],
  ['Staff', 'id-card', wrap(StaffScreen, 'Staff')],
  ['Census', 'bed', CensusStack],
  ['Reports', 'document-text', wrap(ReportsScreen, 'Reports')],
  ['More', 'ellipsis-horizontal', wrap(MoreScreen, 'More')],
];

function makeTabs(defs) {
  const icons = Object.fromEntries(defs.map(([name, icon]) => [name, icon]));
  return function Tabs() {
    return (
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons name={focused ? icons[route.name] : `${icons[route.name]}-outline`} size={size} color={color} />
          ),
        })}
      >
        {defs.map(([name, , component]) => (
          <Tab.Screen key={name} name={name} component={component} />
        ))}
      </Tab.Navigator>
    );
  };
}

const CaregiverTabs = makeTabs(CAREGIVER_TABS);
const AdminTabs = makeTabs(ADMIN_TABS);

function Root() {
  const { ready, session, locked } = useSession();
  if (!ready) return <LoadingView />;
  return (
    <NavigationContainer>
      <StatusBar style="light" />
      {!session ? <AuthStack /> : session.role === 'admin' ? <AdminTabs /> : <CaregiverTabs />}
      {session && locked && <LockScreen />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SessionProvider>
        <Root />
      </SessionProvider>
    </SafeAreaProvider>
  );
}
