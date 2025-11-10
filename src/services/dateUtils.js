// src/services/dateUtils.js
// Utilidades para manejo de fechas en formato ISO y zona horaria local

/**
 * Obtiene la fecha actual en formato ISO (YYYY-MM-DD) en la zona horaria local
 * @returns {string} Fecha en formato ISO (ej: "2024-01-15")
 */
export function getLocalISODate() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Obtiene el inicio de la semana (Lunes) en formato ISO
 * @param {string} dateISO - Fecha en formato ISO (YYYY-MM-DD), opcional (por defecto hoy)
 * @returns {string} Fecha del lunes en formato ISO
 */
export function startOfWeekISO(dateISO = null) {
  const date = dateISO ? new Date(dateISO + "T00:00:00") : new Date();
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? -6 : 1); // Ajusta para que lunes sea el primer día
  const monday = new Date(date.setDate(diff));
  return formatDateToISO(monday);
}

/**
 * Obtiene el final de la semana (Domingo) en formato ISO
 * @param {string} dateISO - Fecha en formato ISO (YYYY-MM-DD), opcional (por defecto hoy)
 * @returns {string} Fecha del domingo en formato ISO
 */
export function endOfWeekISO(dateISO = null) {
  const date = dateISO ? new Date(dateISO + "T00:00:00") : new Date();
  const day = date.getDay();
  const diff = date.getDate() - day + (day === 0 ? 0 : 7); // Ajusta para que domingo sea el último día
  const sunday = new Date(date.setDate(diff));
  return formatDateToISO(sunday);
}

/**
 * Suma días a una fecha ISO
 * @param {string} dateISO - Fecha en formato ISO (YYYY-MM-DD)
 * @param {number} days - Número de días a sumar (puede ser negativo)
 * @returns {string} Nueva fecha en formato ISO
 */
export function addDaysISO(dateISO, days) {
  const date = new Date(dateISO + "T00:00:00");
  date.setDate(date.getDate() + days);
  return formatDateToISO(date);
}

/**
 * Convierte una fecha Date a formato ISO (YYYY-MM-DD)
 * @param {Date} date - Objeto Date
 * @returns {string} Fecha en formato ISO
 */
function formatDateToISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Obtiene el nombre del día de la semana en español
 * @param {string} dateISO - Fecha en formato ISO (YYYY-MM-DD), opcional (por defecto hoy)
 * @returns {string} Nombre del día (Lunes, Martes, etc.)
 */
export function getDayName(dateISO = null) {
  const date = dateISO ? new Date(dateISO + "T00:00:00") : new Date();
  const days = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
  return days[date.getDay()];
}

/**
 * Convierte una fecha en formato DD/MM/YYYY a ISO (YYYY-MM-DD)
 * @param {string} dateDDMMYYYY - Fecha en formato DD/MM/YYYY
 * @returns {string} Fecha en formato ISO
 */
export function parseDateToISO(dateDDMMYYYY) {
  const [day, month, year] = dateDDMMYYYY.split("/").map(Number);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/**
 * Compara dos fechas ISO
 * @param {string} dateISO1 - Primera fecha en formato ISO
 * @param {string} dateISO2 - Segunda fecha en formato ISO
 * @returns {number} -1 si dateISO1 < dateISO2, 0 si son iguales, 1 si dateISO1 > dateISO2
 */
export function compareDatesISO(dateISO1, dateISO2) {
  const d1 = new Date(dateISO1 + "T00:00:00");
  const d2 = new Date(dateISO2 + "T00:00:00");
  if (d1 < d2) return -1;
  if (d1 > d2) return 1;
  return 0;
}

