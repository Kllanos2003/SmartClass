// src/screens/StudyPlansScreen.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { db } from "../config/firebase";
import {
  collection,
  onSnapshot,
  query,
  where,
  addDoc,
  serverTimestamp,
  getDocs,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";

export default function StudyPlansScreen() {
  const [clases, setClases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [planes, setPlanes] = useState({});
  const auth = getAuth();
  const currentUser = auth.currentUser;

  // 🔹 Escuchar las clases del usuario actual
  useEffect(() => {
    if (!currentUser) {
      console.warn("⚠️ No hay usuario autenticado.");
      setClases([]);
      setLoading(false);
      return;
    }

    const q = query(
      collection(db, "clases"),
      where("userId", "==", currentUser.uid)
    );

    const unsubscribe = onSnapshot(
      q,
      async (snapshot) => {
        const data = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setClases(data);
        setLoading(false);

        // 🔹 Crear plan de estudio automático si no existe
        await verificarYCrearPlanes(data);
      },
      (error) => {
        console.error("Error al escuchar clases:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // 🔹 Escuchar los planes de estudio del usuario actual
  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "planes_estudio"),
      where("userId", "==", currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = {};
      snapshot.docs.forEach((doc) => {
        const plan = doc.data();
        data[plan.claseId] = plan.plan;
      });
      setPlanes(data);
    });

    return () => unsubscribe();
  }, []);

  // 🔹 Crear automáticamente los planes de estudio si no existen
  const verificarYCrearPlanes = async (clases) => {
    if (!currentUser || clases.length === 0) return;

    try {
      const q = query(
        collection(db, "planes_estudio"),
        where("userId", "==", currentUser.uid)
      );
      const snapshot = await getDocs(q);
      const planesExistentes = snapshot.docs.map((doc) => doc.data().claseId);

      for (const clase of clases) {
        if (!planesExistentes.includes(clase.id)) {
          await addDoc(collection(db, "planes_estudio"), {
            userId: currentUser.uid,
            claseId: clase.id,
            plan: "No hay plan de estudio",
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      console.error("Error creando planes automáticos:", error);
    }
  };

  // 🔹 Obtener rango de fechas de la semana actual
  const obtenerSemanaActual = () => {
    const hoy = new Date();
    const diaSemana = hoy.getDay();
    const diferenciaLunes = hoy.getDate() - diaSemana + (diaSemana === 0 ? -6 : 1);
    const lunes = new Date(hoy.setDate(diferenciaLunes));
    const domingo = new Date(lunes);
    domingo.setDate(lunes.getDate() + 6);

    const formatoFecha = (fecha) =>
      `${fecha.getDate()} de ${fecha.toLocaleString("es-ES", { month: "long" })}`;

    return `Semana del ${formatoFecha(lunes)} al ${formatoFecha(domingo)}`;
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <ActivityIndicator size="large" color="black" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <Text style={styles.title}>Planes de Estudio</Text>

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {clases.length === 0 ? (
          <Text style={styles.noData}>📘 No hay materias registradas aún.</Text>
        ) : (
          clases.map((clase) => (
            <View key={clase.id} style={styles.planCard}>
              <Text style={styles.planTitle}>📘 Plan de estudio de {clase.title}</Text>
              <Text style={styles.planSubtitle}>{obtenerSemanaActual()}</Text>

              <Text style={styles.planText}>
                {planes[clase.id] || "No hay plan de estudio"}
              </Text>
            </View>
          ))
        )}
      </ScrollView>

      <Text style={styles.sectionTitle}>Resumen del Progreso Semanal</Text>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  scrollContainer: {
    paddingBottom: 30,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    marginBottom: 20,
    color: "#000",
  },
  planCard: {
    marginBottom: 20,
    padding: 18,
    borderRadius: 12,
    backgroundColor: "#f9f9f9",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  planTitle: {
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#000",
  },
  planSubtitle: {
    fontSize: 15,
    color: "#555",
    marginBottom: 12,
  },
  planText: {
    fontSize: 14,
    color: "#333",
    textAlign: "justify",
    marginBottom: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "600",
    marginTop: 20,
    color: "#000",
    textAlign: "center",
  },
  noData: {
    textAlign: "center",
    color: "gray",
    fontSize: 16,
    marginTop: 20,
  },
});
