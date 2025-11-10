// src/services/automation.js
// Consultas reales a Firestore para obtener datos académicos del estudiante

import { db } from "../config/firebase";
import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
} from "firebase/firestore";
import { getAuth } from "firebase/auth";
import {
  getLocalISODate,
  startOfWeekISO,
  endOfWeekISO,
  parseDateToISO,
  compareDatesISO,
  addDaysISO,
} from "./dateUtils";

const auth = getAuth();

/**
 * Obtiene el UID del usuario actual
 * @returns {string|null} UID del usuario o null si no está autenticado
 */
function getCurrentUserId() {
  const user = auth.currentUser;
  return user ? user.uid : null;
}

/**
 * Obtiene el horario del estudiante para un día específico o para la semana
 * @param {string} dateISO - Fecha en formato ISO (YYYY-MM-DD), opcional (por defecto hoy)
 * @param {boolean} weekView - Si es true, devuelve el horario de toda la semana
 * @returns {Promise<Object>} Horario con clases organizadas por día
 */
export async function getSchedule(dateISO = null, weekView = false) {
  const userId = getCurrentUserId();
  if (!userId) {
    throw new Error("Usuario no autenticado");
  }

  try {
    const schedulesRef = collection(db, "schedules");
    const q = query(schedulesRef, where("userId", "==", userId));
    const snapshot = await getDocs(q);

    if (snapshot.empty) {
      // Si no hay colección "schedules", intenta con "clases" (estructura existente)
      return await getScheduleFromClases(dateISO, weekView);
    }

    const schedules = snapshot.docs.map((doc) => ({
      id: doc.id,
      ...doc.data(),
    }));

    if (weekView) {
      const startWeek = startOfWeekISO(dateISO);
      const endWeek = endOfWeekISO(dateISO);
      return filterScheduleByWeek(schedules, startWeek, endWeek);
    } else {
      const targetDate = dateISO || getLocalISODate();
      const dayName = getDayNameFromISO(targetDate);
      return filterScheduleByDay(schedules, dayName);
    }
  } catch (error) {
    console.error("Error al obtener horario:", error);
    throw error;
  }
}

/**
 * Obtiene el horario desde la colección "clases" (estructura existente)
 */
async function getScheduleFromClases(dateISO = null, weekView = false) {
  const userId = getCurrentUserId();
  const clasesRef = collection(db, "clases");
  const q = query(clasesRef, where("userId", "==", userId));
  const snapshot = await getDocs(q);

  const clases = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  const targetDate = dateISO || getLocalISODate();
  const dayName = getDayNameFromISO(targetDate);

  if (weekView) {
    const weekSchedule = {};
    const days = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
    days.forEach((day) => {
      weekSchedule[day] = clases
        .filter((c) => c.schedule && c.schedule[day])
        .map((c) => ({
          title: c.title,
          start: c.schedule[day].start,
          end: c.schedule[day].end,
          location: c.schedule[day].location || "",
        }));
    });
    return weekSchedule;
  } else {
    return clases
      .filter((c) => c.schedule && c.schedule[dayName])
      .map((c) => ({
        title: c.title,
        start: c.schedule[dayName].start,
        end: c.schedule[dayName].end,
        location: c.schedule[dayName].location || "",
      }));
  }
}

/**
 * Filtra el horario por día
 */
function filterScheduleByDay(schedules, dayName) {
  return schedules.filter((s) => {
    if (s.day === dayName) return true;
    if (s.schedule && s.schedule[dayName]) return true;
    return false;
  });
}

/**
 * Filtra el horario por semana
 */
function filterScheduleByWeek(schedules, startWeek, endWeek) {
  // Implementación simplificada - retorna todos los horarios de la semana
  const weekSchedule = {};
  const days = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"];
  days.forEach((day) => {
    weekSchedule[day] = filterScheduleByDay(schedules, day);
  });
  return weekSchedule;
}

/**
 * Obtiene el nombre del día a partir de una fecha ISO
 */
function getDayNameFromISO(dateISO) {
  const date = new Date(dateISO + "T00:00:00");
  const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  return days[date.getDay()];
}

/**
 * Obtiene las calificaciones del estudiante y calcula el promedio de un curso específico
 * @param {string} courseName - Nombre del curso (opcional, si no se proporciona devuelve todas las calificaciones)
 * @returns {Promise<Object>} Calificaciones y promedio del curso
 */
export async function getGrades(courseName = null) {
  const userId = getCurrentUserId();
  if (!userId) {
    throw new Error("Usuario no autenticado");
  }

  try {
    // Intenta obtener de la colección "grades"
    const gradesRef = collection(db, "grades");
    let q = query(gradesRef, where("userId", "==", userId));
    if (courseName) {
      q = query(gradesRef, where("userId", "==", userId), where("courseName", "==", courseName));
    }
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const grades = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));

      if (courseName) {
        const average = calculateWeightedAverage(grades);
        return {
          courseName,
          grades,
          average,
        };
      } else {
        // Agrupar por curso
        const courses = {};
        grades.forEach((grade) => {
          const course = grade.courseName || "Sin nombre";
          if (!courses[course]) {
            courses[course] = [];
          }
          courses[course].push(grade);
        });

        // Calcular promedio por curso
        const coursesWithAverage = {};
        Object.keys(courses).forEach((course) => {
          coursesWithAverage[course] = {
            grades: courses[course],
            average: calculateWeightedAverage(courses[course]),
          };
        });

        return coursesWithAverage;
      }
    }

    // Si no hay colección "grades", intenta con "clases" (estructura existente)
    return await getGradesFromClases(courseName);
  } catch (error) {
    console.error("Error al obtener calificaciones:", error);
    throw error;
  }
}

/**
 * Obtiene calificaciones desde la colección "clases"
 */
async function getGradesFromClases(courseName = null) {
  const userId = getCurrentUserId();
  const clasesRef = collection(db, "clases");
  let q = query(clasesRef, where("userId", "==", userId));
  if (courseName) {
    q = query(clasesRef, where("userId", "==", userId), where("title", "==", courseName));
  }
  const snapshot = await getDocs(q);

  const clases = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  if (courseName) {
    const clase = clases.find((c) => c.title === courseName);
    if (clase && clase.grades) {
      const average = calculateWeightedAverage(clase.grades);
      return {
        courseName: clase.title,
        grades: clase.grades,
        average,
      };
    }
    return {
      courseName,
      grades: [],
      average: 0,
    };
  } else {
    const coursesWithGrades = {};
    clases.forEach((clase) => {
      if (clase.grades && clase.grades.length > 0) {
        coursesWithGrades[clase.title] = {
          grades: clase.grades,
          average: calculateWeightedAverage(clase.grades),
        };
      }
    });
    return coursesWithGrades;
  }
}

/**
 * Calcula el promedio ponderado de las calificaciones
 * @param {Array} grades - Array de calificaciones con properties: score (número) y weight (opcional, por defecto 1)
 * @returns {number} Promedio ponderado
 */
function calculateWeightedAverage(grades) {
  if (!grades || grades.length === 0) return 0;

  let totalWeight = 0;
  let weightedSum = 0;

  grades.forEach((grade) => {
    const score = typeof grade.score === "number" ? grade.score : parseFloat(grade.score) || 0;
    const weight = grade.weight || 1;
    weightedSum += score * weight;
    totalWeight += weight;
  });

  return totalWeight > 0 ? weightedSum / totalWeight : 0;
}

/**
 * Obtiene los exámenes próximos del estudiante
 * @param {string} dateISO - Fecha de referencia en formato ISO (opcional, por defecto hoy)
 * @param {number} daysAhead - Número de días hacia adelante para buscar exámenes (por defecto 30)
 * @returns {Promise<Array>} Array de exámenes próximos
 */
export async function getExams(dateISO = null, daysAhead = 30) {
  const userId = getCurrentUserId();
  if (!userId) {
    throw new Error("Usuario no autenticado");
  }

  try {
    const targetDate = dateISO || getLocalISODate();
    const endDate = addDaysISO(targetDate, daysAhead);

    // Intenta obtener de la colección "exams"
    const examsRef = collection(db, "exams");
    const q = query(
      examsRef,
      where("userId", "==", userId),
      orderBy("date", "asc")
    );
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const exams = snapshot.docs
        .map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
        .filter((exam) => {
          const examDate = exam.dateISO || parseDateToISO(exam.date) || exam.date;
          return compareDatesISO(examDate, targetDate) >= 0 && compareDatesISO(examDate, endDate) <= 0;
        });

      return exams;
    }

    // Si no hay colección "exams", busca en "clases"
    return await getExamsFromClases(targetDate, endDate);
  } catch (error) {
    console.error("Error al obtener exámenes:", error);
    throw error;
  }
}

/**
 * Obtiene exámenes desde la colección "clases"
 */
async function getExamsFromClases(startDate, endDate) {
  const userId = getCurrentUserId();
  const clasesRef = collection(db, "clases");
  const q = query(clasesRef, where("userId", "==", userId));
  const snapshot = await getDocs(q);

  const clases = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  const exams = [];
  clases.forEach((clase) => {
    if (clase.exams && Array.isArray(clase.exams)) {
      clase.exams.forEach((exam) => {
        const examDate = exam.dateISO || parseDateToISO(exam.date) || exam.date;
        if (compareDatesISO(examDate, startDate) >= 0 && compareDatesISO(examDate, endDate) <= 0) {
          exams.push({
            id: `${clase.id}-exam-${exam.id || Math.random()}`,
            courseName: clase.title,
            title: exam.title || "Examen",
            date: exam.date,
            dateISO: examDate,
            location: exam.location || "",
            description: exam.description || "",
          });
        }
      });
    }
  });

  // Ordenar por fecha
  exams.sort((a, b) => compareDatesISO(a.dateISO, b.dateISO));

  return exams;
}

/**
 * Obtiene las tareas pendientes del estudiante
 * @returns {Promise<Array>} Array de tareas pendientes
 */
export async function getPendingTasks() {
  const userId = getCurrentUserId();
  if (!userId) {
    throw new Error("Usuario no autenticado");
  }

  try {
    const today = getLocalISODate();

    // Intenta obtener de la colección "tasks"
    const tasksRef = collection(db, "tasks");
    const q = query(
      tasksRef,
      where("userId", "==", userId),
      where("completed", "==", false),
      orderBy("date", "asc")
    );
    const snapshot = await getDocs(q);

    if (!snapshot.empty) {
      const tasks = snapshot.docs
        .map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }))
        .filter((task) => {
          const taskDate = task.dateISO || parseDateToISO(task.date) || task.date;
          return compareDatesISO(taskDate, today) >= 0;
        });

      return tasks;
    }

    // Si no hay colección "tasks", busca en "clases"
    return await getTasksFromClases(today);
  } catch (error) {
    console.error("Error al obtener tareas:", error);
    throw error;
  }
}

/**
 * Obtiene tareas desde la colección "clases"
 */
async function getTasksFromClases(today) {
  const userId = getCurrentUserId();
  const clasesRef = collection(db, "clases");
  const q = query(clasesRef, where("userId", "==", userId));
  const snapshot = await getDocs(q);

  const clases = snapshot.docs.map((doc) => ({
    id: doc.id,
    ...doc.data(),
  }));

  const tasks = [];
  clases.forEach((clase) => {
    if (clase.tasks && Array.isArray(clase.tasks)) {
      clase.tasks.forEach((task) => {
        if (!task.completed) {
          const taskDate = task.dateISO || parseDateToISO(task.date) || task.date;
          if (compareDatesISO(taskDate, today) >= 0) {
            tasks.push({
              id: `${clase.id}-task-${task.id || Math.random()}`,
              courseName: clase.title,
              description: task.description || "Tarea sin descripción",
              date: task.date,
              dateISO: taskDate,
              priority: task.priority || "medium",
            });
          }
        }
      });
    }
  });

  // Ordenar por fecha
  tasks.sort((a, b) => compareDatesISO(a.dateISO, b.dateISO));

  return tasks;
}

