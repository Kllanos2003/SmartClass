// src/screens/ScheduleScreen.js
import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  ScrollView,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { db } from "../config/firebase";
import {
  collection,
  addDoc,
  getDocs,
  updateDoc,
  deleteDoc,
  doc,
  query,
  where,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";

export default function ScheduleScreen() {
  const [events, setEvents] = useState([]);

  // ------------------- Estados generales -------------------
  const [modalVisible, setModalVisible] = useState(false);
  const [editEventId, setEditEventId] = useState(null);
  const [newTitle, setNewTitle] = useState("");
  const [selectedDay, setSelectedDay] = useState(null);
  const [daySchedules, setDaySchedules] = useState({});
  const [showPicker, setShowPicker] = useState(null);
  const [tempDate, setTempDate] = useState(new Date());

  // ------------------- Estados de tareas -------------------
  const [tasksModalVisible, setTasksModalVisible] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [newTaskDescription, setNewTaskDescription] = useState("");
  const [newTaskDate, setNewTaskDate] = useState(new Date());
  const [showTaskDatePicker, setShowTaskDatePicker] = useState(false);

  const auth = getAuth();
  const currentUser = auth.currentUser;

  const daysOfWeek = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

  // ✅ Cargar clases del usuario actual desde Firestore
  useEffect(() => {
    const fetchEvents = async () => {
      try {
        if (!currentUser) return;
        const q = query(collection(db, "clases"), where("userId", "==", currentUser.uid));
        const querySnapshot = await getDocs(q);
        const loadedEvents = querySnapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        setEvents(loadedEvents);
      } catch (error) {
        console.error("Error al cargar las clases:", error);
      }
    };

    fetchEvents();
  }, [currentUser]);

  const formatTime = (date) => {
    let hours = date.getHours();
    let minutes = date.getMinutes();
    const ampm = hours >= 12 ? "PM" : "AM";
    hours = hours % 12 || 12;
    minutes = minutes < 10 ? "0" + minutes : minutes;
    return `${hours}:${minutes} ${ampm}`;
  };

  const formatDate = (date) => {
    return `${date.getDate().toString().padStart(2, "0")}/${(date.getMonth() + 1)
      .toString()
      .padStart(2, "0")}/${date.getFullYear()}`;
  };

  const setTimeForDay = (day, type, time) => {
    setDaySchedules((prev) => ({
      ...prev,
      [day]: {
        ...prev[day],
        [type]: time,
      },
    }));
  };

  // ------------------- Guardar o editar clases -------------------
  const saveEvent = async () => {
    if (!newTitle || Object.keys(daySchedules).length === 0) {
      Alert.alert("Error", "Por favor coloca nombre y horarios para al menos un día.");
      return;
    }

    if (!currentUser) {
      Alert.alert("Error", "No hay un usuario autenticado.");
      return;
    }

    try {
      if (editEventId) {
        const eventRef = doc(db, "clases", editEventId);
        await updateDoc(eventRef, {
          title: newTitle,
          schedule: daySchedules,
          userId: currentUser.uid,
        });

        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === editEventId
              ? { ...ev, title: newTitle, schedule: daySchedules }
              : ev
          )
        );
      } else {
        const newEvent = {
          title: newTitle,
          schedule: daySchedules,
          tasks: [],
          userId: currentUser.uid, // ✅ asigna usuario
        };
        const docRef = await addDoc(collection(db, "clases"), newEvent);
        setEvents([...events, { id: docRef.id, ...newEvent }]);
      }

      setNewTitle("");
      setDaySchedules({});
      setSelectedDay(null);
      setEditEventId(null);
      setModalVisible(false);
    } catch (error) {
      console.error("Error al guardar la clase:", error);
      Alert.alert("Error", "No se pudo guardar la clase.");
    }
  };

  // ------------------- Eliminar clase -------------------
  const deleteEvent = (id) => {
    Alert.alert("Eliminar", "¿Seguro que quieres eliminar esta clase?", [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: async () => {
          try {
            await deleteDoc(doc(db, "clases", id));
            setEvents(events.filter((e) => e.id !== id));
          } catch (error) {
            console.error("Error al eliminar:", error);
            Alert.alert("Error", "No se pudo eliminar la clase.");
          }
        },
      },
    ]);
  };

  // ------------------- Agregar tarea -------------------
  const addTask = async () => {
    if (!newTaskDescription) {
      Alert.alert("Error", "La descripción de la tarea no puede estar vacía.");
      return;
    }

    const newTask = {
      id: Date.now().toString(),
      description: newTaskDescription,
      date: formatDate(newTaskDate),
    };

    try {
      const updatedTasks = [...selectedEvent.tasks, newTask];
      await updateDoc(doc(db, "clases", selectedEvent.id), {
        tasks: updatedTasks,
      });

      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === selectedEvent.id ? { ...ev, tasks: updatedTasks } : ev
        )
      );

      setSelectedEvent((prev) => ({ ...prev, tasks: updatedTasks }));
      setNewTaskDescription("");
      setNewTaskDate(new Date());
    } catch (error) {
      console.error("Error al agregar tarea:", error);
      Alert.alert("Error", "No se pudo agregar la tarea.");
    }
  };

  // ------------------- Eliminar tarea -------------------
  const deleteTask = async (taskId) => {
    try {
      const updatedTasks = selectedEvent.tasks.filter((t) => t.id !== taskId);
      await updateDoc(doc(db, "clases", selectedEvent.id), {
        tasks: updatedTasks,
      });

      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === selectedEvent.id ? { ...ev, tasks: updatedTasks } : ev
        )
      );

      setSelectedEvent((prev) => ({ ...prev, tasks: updatedTasks }));
    } catch (error) {
      console.error("Error al eliminar tarea:", error);
      Alert.alert("Error", "No se pudo eliminar la tarea.");
    }
  };

  // ------------------- Renderizar clase -------------------
  const renderItem = ({ item }) => (
    <View style={styles.eventItem}>
      <TouchableOpacity
        onPress={() => {
          setSelectedEvent(item);
          setTasksModalVisible(true);
        }}
        style={{ flex: 1 }}
      >
        <Text style={styles.eventTitle}>{item.title}</Text>
        {Object.entries(item.schedule).map(([day, times]) => (
          <Text key={day} style={styles.eventTime}>
            {day}: {times.start} - {times.end}
          </Text>
        ))}
        <Text style={styles.taskCount}>Tareas: {item.tasks?.length || 0}</Text>
      </TouchableOpacity>

      <View style={styles.actions}>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => {
            setEditEventId(item.id);
            setNewTitle(item.title);
            setDaySchedules(item.schedule);
            setModalVisible(true);
          }}
        >
          <MaterialIcons name="edit" size={18} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.actionBtn}
          onPress={() => deleteEvent(item.id)}
        >
          <MaterialIcons name="delete" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Horario Académico</Text>

      <FlatList
        data={events}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <Text style={{ textAlign: "center", marginTop: 20, color: "#777" }}>
            No hay clases registradas
          </Text>
        }
      />

      {/* Botón añadir clase */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => {
          setEditEventId(null);
          setNewTitle("");
          setDaySchedules({});
          setModalVisible(true);
        }}
      >
        <Ionicons name="add" size={30} color="#fff" />
      </TouchableOpacity>

      {/* Modal añadir/editar clase */}
      <Modal visible={modalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <ScrollView>
              <Text style={styles.modalTitle}>
                {editEventId ? "Editar Clase" : "Añadir Clase"}
              </Text>
              <TextInput
                style={styles.input}
                placeholder="Nombre de la clase"
                value={newTitle}
                onChangeText={setNewTitle}
              />

              {/* Selección de días */}
              {daysOfWeek.map((day) => (
                <View key={day} style={styles.dayRow}>
                  <TouchableOpacity
                    style={[
                      styles.dayButton,
                      daySchedules[day] && styles.dayButtonSelected,
                    ]}
                    onPress={() =>
                      setSelectedDay(selectedDay === day ? null : day)
                    }
                  >
                    <Text
                      style={{
                        color: daySchedules[day] ? "#fff" : "#000",
                      }}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>

                  {selectedDay === day && (
                    <View style={{ flex: 1, marginLeft: 10 }}>
                      <TouchableOpacity
                        style={styles.input}
                        onPress={() => {
                          setShowPicker({ type: "start", day });
                          setTempDate(new Date());
                        }}
                      >
                        <Text>
                          Inicio: {daySchedules[day]?.start || "Seleccionar"}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={styles.input}
                        onPress={() => {
                          setShowPicker({ type: "end", day });
                          setTempDate(new Date());
                        }}
                      >
                        <Text>
                          Fin: {daySchedules[day]?.end || "Seleccionar"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              ))}

              {showPicker && (
                <DateTimePicker
                  value={tempDate}
                  mode="time"
                  is24Hour={false}
                  display="default"
                  onChange={(event, selectedDate) => {
                    if (event.type === "set" && selectedDate) {
                      setTimeForDay(
                        showPicker.day,
                        showPicker.type,
                        formatTime(selectedDate)
                      );
                    }
                    setShowPicker(null);
                  }}
                />
              )}

              <TouchableOpacity style={styles.button} onPress={saveEvent}>
                <Text style={styles.buttonText}>
                  {editEventId ? "Guardar Cambios" : "Agregar"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.button, { backgroundColor: "gray" }]}
                onPress={() => setModalVisible(false)}
              >
                <Text style={styles.buttonText}>Cancelar</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Modal de tareas */}
      <Modal visible={tasksModalVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedEvent && (
              <ScrollView>
                <Text style={styles.modalTitle}>{selectedEvent.title}</Text>

                {Object.entries(selectedEvent.schedule).map(([day, times]) => (
                  <Text key={day} style={styles.eventTime}>
                    {day}: {times.start} - {times.end}
                  </Text>
                ))}

                <Text style={[styles.modalTitle, { marginTop: 20 }]}>
                  Tareas
                </Text>

                {(!selectedEvent.tasks || selectedEvent.tasks.length === 0) && (
                  <Text style={{ color: "#777" }}>No hay tareas</Text>
                )}

                {selectedEvent.tasks?.map((task) => (
                  <View key={task.id} style={styles.taskItem}>
                    <Text>
                      • {task.description} ({task.date})
                    </Text>
                    <TouchableOpacity
                      style={styles.taskDeleteBtn}
                      onPress={() => deleteTask(task.id)}
                    >
                      <MaterialIcons name="delete" size={16} color="#fff" />
                    </TouchableOpacity>
                  </View>
                ))}

                <TextInput
                  style={styles.input}
                  placeholder="Descripción de la tarea"
                  value={newTaskDescription}
                  onChangeText={setNewTaskDescription}
                />

                <TouchableOpacity
                  style={styles.input}
                  onPress={() => setShowTaskDatePicker(true)}
                >
                  <Text>Fecha: {formatDate(newTaskDate)}</Text>
                </TouchableOpacity>

                {showTaskDatePicker && (
                  <DateTimePicker
                    value={newTaskDate}
                    mode="date"
                    display="default"
                    onChange={(event, selectedDate) => {
                      if (event.type === "set" && selectedDate) {
                        setNewTaskDate(selectedDate);
                      }
                      setShowTaskDatePicker(false);
                    }}
                  />
                )}

                <TouchableOpacity style={styles.button} onPress={addTask}>
                  <Text style={styles.buttonText}>Agregar Tarea</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.button, { backgroundColor: "gray" }]}
                  onPress={() => setTasksModalVisible(false)}
                >
                  <Text style={styles.buttonText}>Cerrar</Text>
                </TouchableOpacity>
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: "#fff" },
  title: { fontSize: 26, fontWeight: "bold", marginBottom: 20 },
  eventItem: { flexDirection: "row", alignItems: "center", paddingVertical: 10 },
  eventTitle: { fontSize: 16, fontWeight: "bold" },
  eventTime: { fontSize: 14, color: "#555" },
  taskCount: { fontSize: 13, color: "#888", marginTop: 4 },
  separator: { height: 1, backgroundColor: "#ddd", marginVertical: 5 },
  actions: { flexDirection: "row", marginLeft: 10 },
  actionBtn: {
    marginLeft: 10,
    backgroundColor: "#000",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: "center",
    alignItems: "center",
  },
  addButton: {
    position: "absolute",
    bottom: 30,
    right: 30,
    backgroundColor: "#000",
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: "center",
    alignItems: "center",
  },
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
    width: "90%",
    maxHeight: "80%",
  },
  modalTitle: { fontSize: 20, fontWeight: "bold", marginBottom: 10 },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 10,
    marginVertical: 8,
    width: "100%",
  },
  dayRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
  },
  dayButton: {
    borderWidth: 1,
    borderColor: "#000",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  dayButtonSelected: {
    backgroundColor: "#000",
    borderColor: "#000",
  },
  button: {
    backgroundColor: "#000",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    width: "100%",
    marginTop: 10,
  },
  buttonText: { color: "#fff", fontWeight: "bold" },
  taskItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginVertical: 5,
  },
  taskDeleteBtn: {
    backgroundColor: "#000",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
});
