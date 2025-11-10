import React, { useEffect, useState } from "react";
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView } from "react-native-safe-area-context";
import { db } from "../config/firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { getAuth } from "firebase/auth";

export default function HomeScreen() {
  const navigation = useNavigation();
  const auth = getAuth();
  const currentUser = auth.currentUser;

  const [todayClasses, setTodayClasses] = useState([]);
  const [nextClass, setNextClass] = useState(null);
  const [tasks, setTasks] = useState([]);

  const getToday = () => {
    const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
    return days[new Date().getDay()];
  };

  useEffect(() => {
    if (!currentUser) return;

    const q = query(collection(db, "clases"), where("userId", "==", currentUser.uid));

    // 📡 Escucha en tiempo real los cambios en la colección "clases"
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const clases = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
      const today = getToday();

      // 📘 Clases de hoy
      const todayClases = clases.filter((c) => c.schedule && c.schedule[today]);
      setTodayClasses(todayClases);

      // 📅 Buscar la clase más cercana si no hay clases hoy
      if (todayClases.length === 0) {
        const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
        const todayIndex = new Date().getDay();
        let foundNext = null;

        for (let i = 1; i <= 7; i++) {
          const nextDay = days[(todayIndex + i) % 7];
          const upcoming = clases.filter((c) => c.schedule && c.schedule[nextDay]);
          if (upcoming.length > 0) {
            foundNext = { day: nextDay, classes: upcoming };
            break;
          }
        }

        setNextClass(foundNext);
      } else {
        setNextClass(null);
      }

      // 📗 Reunir todas las tareas
      const allTasks = clases.flatMap((c) =>
        (c.tasks || []).map((t, index) => ({
          id: `${c.id}-task-${index}`,
          ...t,
          className: c.title,
        }))
      );

      // 📅 Ordenar por fecha (de más próxima a más lejana)
      allTasks.sort((a, b) => {
        const [d1, m1, y1] = a.date.split("/").map(Number);
        const [d2, m2, y2] = b.date.split("/").map(Number);
        return new Date(y1, m1 - 1, d1) - new Date(y2, m2 - 1, d2);
      });

      setTasks(allTasks);
    });

    // 🧹 Limpia el listener al desmontar el componente
    return () => unsubscribe();
  }, [currentUser]);

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <ScrollView>
        <Text style={styles.title}>SmartClass</Text>

        {/* 🔘 Accesos rápidos */}
        <View style={styles.grid}>
          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate("Horario")}>
            <Ionicons name="calendar-outline" size={24} color="#000" />
            <Text style={styles.cardText}>Horario</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate("Planes")}>
            <Ionicons name="bookmark-outline" size={24} color="#000" />
            <Text style={styles.cardText}>Plan de Estudio</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate("Resúmenes")}>
            <Ionicons name="star-outline" size={24} color="#000" />
            <Text style={styles.cardText}>Resúmenes</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.card} onPress={() => navigation.navigate("Chatbot")}>
            <Ionicons name="chatbubble-outline" size={24} color="#000" />
            <Text style={styles.cardText}>Chat Rápido</Text>
          </TouchableOpacity>
        </View>

        {/* 🗓️ Clases de hoy o próxima */}
        <View style={styles.section}>
          {todayClasses.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Clases de Hoy ({getToday()})</Text>
              {todayClasses.map((cls) => (
                <Text key={cls.id} style={styles.item}>
                  {cls.title}: {cls.schedule[getToday()]?.start} - {cls.schedule[getToday()]?.end}
                </Text>
              ))}
            </>
          ) : nextClass ? (
            <>
              <Text style={styles.sectionTitle}>
                No tienes clases hoy. Próximas el {nextClass.day}:
              </Text>
              {nextClass.classes.map((cls) => (
                <Text key={cls.id} style={styles.item}>
                  {cls.title}: {cls.schedule[nextClass.day]?.start} - {cls.schedule[nextClass.day]?.end}
                </Text>
              ))}
            </>
          ) : (
            <Text style={styles.subText}>No tienes clases registradas</Text>
          )}
        </View>

        <View style={styles.separator} />

        {/* ✅ Tareas */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Tareas Pendientes</Text>
          {tasks.length > 0 ? (
            tasks.map((task) => (
              <Text key={task.id} style={styles.item}>
                {task.className}: {task.description} ({task.date})
              </Text>
            ))
          ) : (
            <Text style={styles.subText}>No hay tareas pendientes</Text>
          )}
        </View>

        <View style={styles.separator} />

        {/* 📚 Resúmenes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Resúmenes</Text>
          <Text style={styles.subText}>No hay resúmenes disponibles aún</Text>
        </View>

        <TouchableOpacity
          style={styles.button}
          onPress={() => navigation.navigate("Chatbot")}
        >
          <Text style={styles.buttonText}>Iniciar Chat</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: "bold",
    marginBottom: 20,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  card: {
    width: "48%",
    backgroundColor: "#F5F6FA",
    padding: 15,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 15,
  },
  cardText: {
    marginTop: 8,
    fontSize: 14,
    fontWeight: "500",
  },
  section: {
    marginVertical: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
  },
  item: {
    fontSize: 16,
    marginBottom: 6,
  },
  subText: {
    fontSize: 14,
    color: "#888",
  },
  separator: {
    height: 1,
    backgroundColor: "#ddd",
    marginVertical: 10,
  },
  button: {
    backgroundColor: "#000",
    paddingVertical: 15,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 20,
    marginBottom: 40,
  },
  buttonText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "600",
  },
});
