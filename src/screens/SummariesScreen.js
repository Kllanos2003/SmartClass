import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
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

export default function ResumenesScreen() {
  const [clases, setClases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resumenes, setResumenes] = useState({});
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

        // 🔹 Verificar y crear resumen por cada clase si no existe
        await verificarYCrearResumenes(data);
      },
      (error) => {
        console.error("Error al escuchar cambios:", error);
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, []);

  // 🔹 Escuchar los resúmenes guardados del usuario actual
  useEffect(() => {
    if (!currentUser) return;

    const q = query(
      collection(db, "resumenes"),
      where("userId", "==", currentUser.uid)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      const data = {};
      snapshot.docs.forEach((doc) => {
        const resumen = doc.data();
        data[resumen.claseId] = resumen.resumen;
      });
      setResumenes(data);
    });

    return () => unsubscribe();
  }, []);

  // 🔹 Crear automáticamente el resumen si no existe
  const verificarYCrearResumenes = async (clases) => {
    if (!currentUser || clases.length === 0) return;

    try {
      const q = query(
        collection(db, "resumenes"),
        where("userId", "==", currentUser.uid)
      );
      const snapshot = await getDocs(q);
      const resumenesExistentes = snapshot.docs.map((doc) => doc.data().claseId);

      for (const clase of clases) {
        if (!resumenesExistentes.includes(clase.id)) {
          await addDoc(collection(db, "resumenes"), {
            userId: currentUser.uid,
            claseId: clase.id,
            resumen: "No hay resumen",
            createdAt: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      console.error("Error creando resúmenes automáticos:", error);
    }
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
      <Text style={styles.title}>Resúmenes</Text>

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        {clases.length === 0 ? (
          <Text style={styles.noData}>No hay clases registradas.</Text>
        ) : (
          clases.map((clase) => (
            <View key={clase.id} style={styles.card}>
              <Text style={styles.classTitle}>{clase.title}</Text>

              {/* 🔹 Mostrar horario */}
              {Object.entries(clase.schedule || {}).map(([day, times]) => (
                <Text key={day} style={styles.scheduleText}>
                  {day}: {times.start} - {times.end}
                </Text>
              ))}

              {/* 🔹 Mostrar resumen */}
              <View style={{ marginTop: 10 }}>
                <Text style={styles.sectionTitle}>Resumen:</Text>
                <Text style={styles.resumenText}>
                  {resumenes[clase.id] || "No hay resumen"}
                </Text>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: "bold", marginBottom: 20, marginTop: 8 },
  scrollContainer: { paddingBottom: 20 },
  card: {
    marginBottom: 15,
    padding: 18,
    borderRadius: 12,
    backgroundColor: "#f9f9f9",
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  classTitle: { fontSize: 18, fontWeight: "bold", textAlign: "center" },
  scheduleText: { fontSize: 14, color: "#555", textAlign: "center" },
  sectionTitle: { fontWeight: "bold", fontSize: 15, marginBottom: 4 },
  resumenText: {
    fontSize: 14,
    color: "#333",
    textAlign: "justify",
    marginBottom: 8,
  },
  noData: { textAlign: "center", color: "gray", fontSize: 16, marginTop: 20 },
});
