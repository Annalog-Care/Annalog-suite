import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { colors } from './theme';
import PatientListScreen from './screens/PatientListScreen';
import PlaceholderScreen from './screens/PlaceholderScreen';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

// Shared header look for every stack.
const stackScreenOptions = {
  headerStyle: { backgroundColor: colors.primary },
  headerTintColor: '#fff',
  headerTitleStyle: { fontWeight: '700' },
};

// The Patients tab is a STACK: list on the bottom, detail screens push on top.
function PatientsStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="PatientList"
        component={PatientListScreen}
        options={{ title: 'Patients' }}
      />
      <Stack.Screen
        name="PatientProfile"
        component={PlaceholderScreen}
        options={{ title: 'Patient' }}
      />
      <Stack.Screen
        name="NotesTasks"
        component={PlaceholderScreen}
        options={{ title: 'Notes & Tasks' }}
      />
      <Stack.Screen
        name="Medications"
        component={PlaceholderScreen}
        options={{ title: 'Medications' }}
      />
    </Stack.Navigator>
  );
}

function ScheduleStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="VisitSchedule"
        component={PlaceholderScreen}
        options={{ title: "Today's Visits" }}
      />
    </Stack.Navigator>
  );
}

function ProfileStack() {
  return (
    <Stack.Navigator screenOptions={stackScreenOptions}>
      <Stack.Screen
        name="CaregiverProfile"
        component={PlaceholderScreen}
        options={{ title: 'My Profile' }}
      />
    </Stack.Navigator>
  );
}

const TAB_ICONS = {
  Patients: 'people',
  Schedule: 'calendar',
  Profile: 'person-circle',
};

export default function App() {
  return (
    <NavigationContainer>
      <StatusBar style="light" />
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false, // each stack draws its own header
          tabBarActiveTintColor: colors.primary,
          tabBarInactiveTintColor: colors.textMuted,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? TAB_ICONS[route.name] : `${TAB_ICONS[route.name]}-outline`}
              size={size}
              color={color}
            />
          ),
        })}
      >
        <Tab.Screen name="Patients" component={PatientsStack} />
        <Tab.Screen name="Schedule" component={ScheduleStack} />
        <Tab.Screen name="Profile" component={ProfileStack} />
      </Tab.Navigator>
    </NavigationContainer>
  );
}
