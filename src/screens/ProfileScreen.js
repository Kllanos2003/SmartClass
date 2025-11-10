// src/screens/ProfileScreen.js
import React, { useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Switch,
  Alert,
  Modal,
  TextInput,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { auth } from "../config/firebase";
import {
  updateProfile,
  signOut,
  updatePassword,
  EmailAuthProvider,
  reauthenticateWithCredential,
} from "firebase/auth";
import * as ImagePicker from "expo-image-picker";
import { uploadImage } from "../utils/uploadImage";

export default function ProfileScreen() {
  const user = auth.currentUser;

  const [classReminders, setClassReminders] = useState(true);
  const [taskReminders, setTaskReminders] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);

  // 🔹 Cerrar sesión
  const handleLogout = async () => {
    try {
      await signOut(auth);
      Alert.alert("Sesión cerrada", "Has salido de tu cuenta.");
    } catch (error) {
      Alert.alert("Error", error.message);
    }
  };

  // 🔹 Cambiar contraseña
  const handleChangePassword = async () => {
    if (!currentPassword || !newPassword)
      return Alert.alert("Error", "Llena todos los campos.");

    try {
      const credential = EmailAuthProvider.credential(
        user.email,
        currentPassword
      );
      await reauthenticateWithCredential(user, credential);
      await updatePassword(user, newPassword);
      Alert.alert("Éxito", "Contraseña actualizada.");
      setModalVisible(false);
      setCurrentPassword("");
      setNewPassword("");
    } catch (error) {
      Alert.alert("Error", error.message);
    }
  };

  // 🔹 Elegir imagen y subirla
  const pickAndUploadImage = async () => {
    try {
      let result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        quality: 1,
      });

      if (!result.canceled) {
        setLoading(true);
        const uri = result.assets[0].uri;
        const fileName = `${user.uid}-${Date.now()}.jpg`;

        const photoURL = await uploadImage(uri, fileName, (prog) => {
          setProgress(prog.toFixed(0));
        });

        await updateProfile(user, { photoURL });
        Alert.alert("Éxito", "Foto de perfil actualizada.");
      }
    } catch (error) {
      console.error("❌ Error subiendo imagen:", error);
      Alert.alert("Error", "No se pudo subir la imagen.");
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom"]}>
      <Text style={styles.title}>Perfil</Text>

      {/* 📸 Imagen de perfil */}
      <View style={styles.profileSection}>
        <Image
          source={{
            uri:
              user?.photoURL ||
              "https://cdn-icons-png.flaticon.com/512/149/149071.png",
          }}
          style={styles.avatar}
        />
        <TouchableOpacity style={styles.cameraButton} onPress={pickAndUploadImage}>
          <Text style={{ fontSize: 20 }}>📷</Text>
        </TouchableOpacity>
      </View>

      {loading && (
        <View style={{ alignItems: "center", marginBottom: 10 }}>
          <ActivityIndicator size="large" color="#000" />
          <Text>⏳ Progreso: {progress}%</Text>
        </View>
      )}

      {/* 📋 Datos del usuario */}
      <View style={styles.infoContainer}>
        <Text style={styles.label}>Nombre</Text>
        <Text style={styles.value}>{user?.displayName || "Usuario"}</Text>
        <Text style={styles.label}>Correo</Text>
        <Text style={styles.value}>{user?.email || "***@***"}</Text>
      </View>

      {/* 🔔 Switches de notificaciones */}
      <View style={styles.notifications}>
        <Text style={styles.subtitle}>Notificaciones</Text>
        <View style={styles.switchRow}>
          <Text>Recordatorios de Clases</Text>
          <Switch value={classReminders} onValueChange={setClassReminders} />
        </View>
        <View style={styles.switchRow}>
          <Text>Tareas Pendientes</Text>
          <Switch value={taskReminders} onValueChange={setTaskReminders} />
        </View>
      </View>

      {/* 🧩 Espacio visual antes de los botones */}
      <View style={{ marginTop: 50 }} />

      {/* ⚙️ Botones */}
      <TouchableOpacity style={styles.button} onPress={() => setModalVisible(true)}>
        <Text style={styles.buttonText}>CAMBIAR CONTRASEÑA</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.button, { backgroundColor: "gray" }]}
        onPress={handleLogout}
      >
        <Text style={styles.buttonText}>CERRAR SESIÓN</Text>
      </TouchableOpacity>

      {/* 🔐 Modal para cambiar contraseña */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Cambiar Contraseña</Text>
            <TextInput
              placeholder="Contraseña actual"
              secureTextEntry
              style={styles.input}
              value={currentPassword}
              onChangeText={setCurrentPassword}
            />
            <TextInput
              placeholder="Nueva contraseña"
              secureTextEntry
              style={styles.input}
              value={newPassword}
              onChangeText={setNewPassword}
            />
            <TouchableOpacity style={styles.button} onPress={handleChangePassword}>
              <Text style={styles.buttonText}>Guardar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, { backgroundColor: "gray", marginTop: 10 }]}
              onPress={() => setModalVisible(false)}
            >
              <Text style={styles.buttonText}>Cancelar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff", paddingHorizontal: 20 },
  title: { fontSize: 26, fontWeight: "bold", marginBottom: 20 },
  profileSection: { alignItems: "center", marginBottom: 20 },
  avatar: { width: 120, height: 120, borderRadius: 60, marginBottom: 10 },
  cameraButton: {
    position: "absolute",
    bottom: 0,
    right: 140,
    backgroundColor: "#eee",
    borderRadius: 20,
    padding: 6,
  },
  infoContainer: { marginBottom: 20 },
  label: { fontWeight: "bold", marginTop: 10 },
  value: { fontSize: 16, color: "#555", marginBottom: 10 },
  notifications: {
    borderTopWidth: 1,
    borderColor: "#ddd",
    paddingTop: 15,
    marginVertical: 15,
  },
  subtitle: { fontWeight: "bold", marginBottom: 10, fontSize: 16 },
  switchRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  button: {
    backgroundColor: "#000",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: { color: "#fff", fontWeight: "bold" },
  modalOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.5)",
  },
  modalContent: {
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 20,
    width: "80%",
    alignItems: "center",
  },
  modalTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 20 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    width: "100%",
  },
});
