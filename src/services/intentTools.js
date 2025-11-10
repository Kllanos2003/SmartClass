// src/services/intentTools.js
// Ejecutor de herramientas que procesa las tool_calls de la IA y ejecuta las consultas correspondientes

import {
  getSchedule,
  getGrades,
  getExams,
  getPendingTasks,
} from "./automation";
import { scheduleLocalReminder } from "./scheduler";

/**
 * Ejecuta una herramienta específica basada en el tool_call de la IA
 * @param {Object} toolCall - Objeto con name (nombre de la herramienta) y arguments (parámetros)
 * @returns {Promise<Object>} Resultado de la ejecución de la herramienta
 */
export async function executeTool(toolCall) {
  const { name, arguments: args } = toolCall;

  try {
    switch (name) {
      case "get_schedule":
        return await executeGetSchedule(args);

      case "get_grades":
        return await executeGetGrades(args);

      case "get_exams":
        return await executeGetExams(args);

      case "get_pending_tasks":
        return await executeGetPendingTasks(args);

      case "suggest_reminders":
        return await executeSuggestReminders(args);

      default:
        return {
          success: false,
          error: `Herramienta desconocida: ${name}`,
        };
    }
  } catch (error) {
    console.error(`Error al ejecutar herramienta ${name}:`, error);
    return {
      success: false,
      error: error.message || "Error desconocido",
    };
  }
}

/**
 * Ejecuta la herramienta get_schedule
 * @param {Object} args - Argumentos: { dateISO?, weekView? }
 * @returns {Promise<Object>} Resultado con el horario
 */
async function executeGetSchedule(args) {
  try {
    const { dateISO, weekView = false } = args || {};
    const schedule = await getSchedule(dateISO, weekView);

    return {
      success: true,
      data: schedule,
      message: weekView
        ? "Horario de la semana obtenido correctamente"
        : "Horario del día obtenido correctamente",
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Ejecuta la herramienta get_grades
 * @param {Object} args - Argumentos: { courseName? }
 * @returns {Promise<Object>} Resultado con las calificaciones
 */
async function executeGetGrades(args) {
  try {
    const { courseName } = args || {};
    const grades = await getGrades(courseName);

    return {
      success: true,
      data: grades,
      message: courseName
        ? `Calificaciones de ${courseName} obtenidas correctamente`
        : "Todas las calificaciones obtenidas correctamente",
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Ejecuta la herramienta get_exams
 * @param {Object} args - Argumentos: { dateISO?, daysAhead? }
 * @returns {Promise<Object>} Resultado con los exámenes
 */
async function executeGetExams(args) {
  try {
    const { dateISO, daysAhead = 30 } = args || {};
    const exams = await getExams(dateISO, daysAhead);

    return {
      success: true,
      data: exams,
      message: `Exámenes próximos obtenidos correctamente (${exams.length} encontrados)`,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Ejecuta la herramienta get_pending_tasks
 * @param {Object} args - Argumentos: {}
 * @returns {Promise<Object>} Resultado con las tareas pendientes
 */
async function executeGetPendingTasks(args) {
  try {
    const tasks = await getPendingTasks();

    return {
      success: true,
      data: tasks,
      message: `Tareas pendientes obtenidas correctamente (${tasks.length} encontradas)`,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Ejecuta la herramienta suggest_reminders
 * Esta herramienta solo sugiere recordatorios, no los programa automáticamente
 * @param {Object} args - Argumentos: { type, title, description, reminderDate, metadata? }
 * @returns {Promise<Object>} Resultado con la sugerencia de recordatorio
 */
async function executeSuggestReminders(args) {
  try {
    const { type, title, description, reminderDate, metadata = {} } = args || {};

    if (!type || !title || !description || !reminderDate) {
      return {
        success: false,
        error: "Faltan parámetros requeridos: type, title, description, reminderDate",
      };
    }

    // Validar que la fecha sea válida
    const date = new Date(reminderDate);
    if (isNaN(date.getTime())) {
      return {
        success: false,
        error: "La fecha del recordatorio no es válida",
      };
    }

    // Retornar la sugerencia (no programar automáticamente)
    // El usuario decidirá si quiere programar el recordatorio
    return {
      success: true,
      data: {
        type,
        title,
        description,
        reminderDate,
        metadata,
        scheduled: false, // Indica que aún no está programado
      },
      message: "Recordatorio sugerido correctamente. El usuario puede programarlo si lo desea.",
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Programa un recordatorio basado en una sugerencia
 * @param {Object} reminderSuggestion - Sugerencia de recordatorio con type, title, description, reminderDate, metadata
 * @returns {Promise<Object>} Resultado de la programación
 */
export async function scheduleReminderFromSuggestion(reminderSuggestion) {
  try {
    const { type, title, description, reminderDate, metadata } = reminderSuggestion;

    const notificationId = await scheduleLocalReminder(
      type,
      title,
      description,
      reminderDate,
      metadata
    );

    if (notificationId) {
      return {
        success: true,
        notificationId,
        message: "Recordatorio programado correctamente",
      };
    } else {
      return {
        success: false,
        error: "No se pudo programar el recordatorio",
      };
    }
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
}

/**
 * Ejecuta múltiples herramientas en paralelo
 * @param {Array} toolCalls - Array de tool_calls a ejecutar
 * @returns {Promise<Array>} Array de resultados
 */
export async function executeMultipleTools(toolCalls) {
  const results = await Promise.all(
    toolCalls.map((toolCall) => executeTool(toolCall))
  );
  return results;
}

