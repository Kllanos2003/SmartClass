// navigation/TabNavigator.js
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { Ionicons } from "@expo/vector-icons";

import HomeScreen from "../screens/HomeScreen";
import ChatbotScreen from "../screens/ChatbotScreen";
import ScheduleScreen from "../screens/ScheduleScreen";
import SummariesScreen from "../screens/SummariesScreen";
import ProfileScreen from "../screens/ProfileScreen";
import StudyPlansScreen from "../screens/StudyPlansScreen"; // 👈 Importa tu nueva pantalla

const Tab = createBottomTabNavigator();

export default function TabNavigator() {
  return (
    <Tab.Navigator
      safeAreaInsets={{ bottom: 10 }}
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color }) => {
          let iconName;

          if (route.name === "Inicio") {
            iconName = focused ? "home" : "home-outline";
          } else if (route.name === "Chatbot") {
            iconName = focused ? "chatbubble" : "chatbubble-outline";
          } else if (route.name === "Horario") {
            iconName = focused ? "calendar" : "calendar-outline";
          } else if (route.name === "Resúmenes") {
            iconName = focused ? "document-text" : "document-text-outline";
          } else if (route.name === "Planes") {
            iconName = focused ? "book" : "book-outline"; // 📚
          } else if (route.name === "Perfil") {
            iconName = focused ? "person" : "person-outline";
          }

          return <Ionicons name={iconName} size={24} color={color} />;
        },
        tabBarActiveTintColor: "#000",
        tabBarInactiveTintColor: "#999",
        tabBarStyle: {
          backgroundColor: "#fff",
          borderTopWidth: 1,
          borderTopColor: "#e5e5e5",
          height: 70,
          paddingBottom: 10,
          paddingTop: 5,
        },
        tabBarLabelStyle: {
          fontSize: 12,
        },
      })}
    >
      <Tab.Screen
        name="Inicio"
        component={HomeScreen}
        options={{ tabBarLabel: "Inicio" }}
      />
      <Tab.Screen
        name="Chatbot"
        component={ChatbotScreen}
        options={{ tabBarLabel: "Chatbot" }}
      />
      <Tab.Screen
        name="Horario"
        component={ScheduleScreen}
        options={{ tabBarLabel: "Horario" }}
      />
      <Tab.Screen
        name="Resúmenes"
        component={SummariesScreen}
        options={{ tabBarLabel: "Resúmenes" }}
      />
      <Tab.Screen
        name="Planes"
        component={StudyPlansScreen}
        options={{ tabBarLabel: "Planes" }}
      />
      <Tab.Screen
        name="Perfil"
        component={ProfileScreen}
        options={{ tabBarLabel: "Perfil" }}
      />
    </Tab.Navigator>
  );
}
