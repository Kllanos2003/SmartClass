// src/services/scheduler.js
// Programación de notificaciones locales usando Expo Notifications

import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

// Configuración del comportamiento de las notificaciones
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

/**
 * Solicita permisos para enviar notificaciones
 * @returns {Promise<boolean>} true si se concedieron los permisos, false en caso contrario
 */
export async function ensureNotificationPermissions() {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== "granted") {
      console.warn("Permisos de notificación no concedidos");
      return false;
    }

    // En Android, también se necesita configurar el canal de notificación
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("default", {
        name: "default",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: "#FF231F7C",
      });
    }

    return true;
  } catch (error) {
    console.error("Error al solicitar permisos de notificación:", error);
    return false;
  }
}

/**
 * Programa una notificación local
 * @param {string} title - Título de la notificación
 * @param {string} body - Cuerpo de la notificación
 * @param {Date|string} triggerDate - Fecha y hora en la que se debe mostrar la notificación (Date o ISO string)
 * @param {Object} data - Datos adicionales para la notificación (opcional)
 * @returns {Promise<string|null>} ID de la notificación programada o null si hubo error
 */
export async function scheduleLocalNotification(title, body, triggerDate, data = {}) {
  try {
    const hasPermission = await ensureNotificationPermissions();
    if (!hasPermission) {
      console.warn("No se pueden programar notificaciones sin permisos");
      return null;
    }

    // Convertir triggerDate a Date si es string
    const date = typeof triggerDate === "string" ? new Date(triggerDate) : triggerDate;

    // Verificar que la fecha sea válida y en el futuro
    if (isNaN(date.getTime()) || date <= new Date()) {
      console.warn("La fecha de la notificación debe ser válida y en el futuro");
      return null;
    }

    const notificationId = await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
        priority: Notifications.AndroidNotificationPriority.HIGH,
      },
      trigger: date,
    });

    console.log(`Notificación programada con ID: ${notificationId}`);
    return notificationId;
  } catch (error) {
    console.error("Error al programar notificación:", error);
    return null;
  }
}

/**
 * Programa un recordatorio para una tarea o examen
 * @param {string} type - Tipo de recordatorio: "task", "exam", "class", "custom"
 * @param {string} title - Título del recordatorio
 * @param {string} description - Descripción del recordatorio
 * @param {Date|string} reminderDate - Fecha y hora del recordatorio
 * @param {Object} metadata - Metadatos adicionales (courseName, taskId, etc.)
 * @returns {Promise<string|null>} ID de la notificación programada
 */
export async function scheduleLocalReminder(type, title, description, reminderDate, metadata = {}) {
  const notificationBody = `${description}\n${metadata.courseName ? `Curso: ${metadata.courseName}` : ""}`;
  
  return await scheduleLocalNotification(
    title,
    notificationBody,
    reminderDate,
    {
      type,
      ...metadata,
    }
  );
}

/**
 * Cancela una notificación programada
 * @param {string} notificationId - ID de la notificación a cancelar
 */
export async function cancelScheduledNotification(notificationId) {
  try {
    await Notifications.cancelScheduledNotificationAsync(notificationId);
    console.log(`Notificación ${notificationId} cancelada`);
  } catch (error) {
    console.error("Error al cancelar notificación:", error);
  }
}

/**
 * Cancela todas las notificaciones programadas
 */
export async function cancelAllScheduledNotifications() {
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
    console.log("Todas las notificaciones fueron canceladas");
  } catch (error) {
    console.error("Error al cancelar todas las notificaciones:", error);
  }
}

/**
 * Obtiene todas las notificaciones programadas
 * @returns {Promise<Array>} Array de notificaciones programadas
 */
export async function getAllScheduledNotifications() {
  try {
    const notifications = await Notifications.getAllScheduledNotificationsAsync();
    return notifications;
  } catch (error) {
    console.error("Error al obtener notificaciones programadas:", error);
    return [];
  }
}

/**
 * Programa múltiples recordatorios (ej: recordatorio 1 día antes, 1 hora antes, etc.)
 * @param {string} type - Tipo de recordatorio
 * @param {string} title - Título del recordatorio
 * @param {string} description - Descripción del recordatorio
 * @param {Date|string} eventDate - Fecha del evento
 * @param {Array<Object>} reminderConfigs - Array de configuraciones {hoursBefore: number, label: string}
 * @param {Object} metadata - Metadatos adicionales
 * @returns {Promise<Array<string>>} Array de IDs de notificaciones programadas
 */
export async function scheduleMultipleReminders(
  type,
  title,
  description,
  eventDate,
  reminderConfigs,
  metadata = {}
) {
  const eventDateTime = typeof eventDate === "string" ? new Date(eventDate) : eventDate;
  const notificationIds = [];

  for (const config of reminderConfigs) {
    const reminderDateTime = new Date(eventDateTime);
    reminderDateTime.setHours(reminderDateTime.getHours() - (config.hoursBefore || 0));

    if (reminderDateTime > new Date()) {
      const reminderTitle = `${title} - ${config.label || `Recordatorio ${config.hoursBefore}h antes`}`;
      const id = await scheduleLocalReminder(
        type,
        reminderTitle,
        description,
        reminderDateTime,
        metadata
      );
      if (id) {
        notificationIds.push(id);
      }
    }
  }

  return notificationIds;
}

