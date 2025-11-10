// src/services/aiClient.js
// Cliente para comunicarse con el proxy de IA (nunca desde el cliente directamente)

import Constants from "expo-constants";

// URL del proxy de IA (debe estar en las variables de entorno)
// En Expo, las variables EXPO_PUBLIC_* están disponibles en process.env
const AI_PROXY_URL = Constants.expoConfig?.extra?.aiProxyUrl || 
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_AI_PROXY_URL) || 
  '';
const AI_CLIENT_TOKEN = Constants.expoConfig?.extra?.aiClientToken || 
  (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_AI_CLIENT_TOKEN) || 
  '';

/**
 * Definición de herramientas disponibles para la IA
 */
const TOOLS_DEFINITION = [
  {
    type: "function",
    function: {
      name: "get_schedule",
      description: "Obtiene el horario del estudiante para un día específico o para la semana completa",
      parameters: {
        type: "object",
        properties: {
          dateISO: {
            type: "string",
            description: "Fecha en formato ISO (YYYY-MM-DD), opcional. Si no se proporciona, se usa la fecha de hoy",
          },
          weekView: {
            type: "boolean",
            description: "Si es true, devuelve el horario de toda la semana. Por defecto es false",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_grades",
      description: "Obtiene las calificaciones del estudiante y calcula el promedio de un curso específico o de todos los cursos",
      parameters: {
        type: "object",
        properties: {
          courseName: {
            type: "string",
            description: "Nombre del curso (opcional). Si no se proporciona, devuelve todas las calificaciones agrupadas por curso",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_exams",
      description: "Obtiene los exámenes próximos del estudiante",
      parameters: {
        type: "object",
        properties: {
          dateISO: {
            type: "string",
            description: "Fecha de referencia en formato ISO (opcional, por defecto hoy)",
          },
          daysAhead: {
            type: "number",
            description: "Número de días hacia adelante para buscar exámenes (por defecto 30)",
          },
        },
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_pending_tasks",
      description: "Obtiene las tareas pendientes del estudiante",
      parameters: {
        type: "object",
        properties: {},
      },
    },
  },
  {
    type: "function",
    function: {
      name: "suggest_reminders",
      description: "Sugiere recordatorios para tareas, exámenes o eventos académicos. Esta herramienta solo sugiere, no programa automáticamente",
      parameters: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: ["task", "exam", "class", "custom"],
            description: "Tipo de recordatorio",
          },
          title: {
            type: "string",
            description: "Título del recordatorio",
          },
          description: {
            type: "string",
            description: "Descripción del recordatorio",
          },
          reminderDate: {
            type: "string",
            description: "Fecha y hora del recordatorio en formato ISO (YYYY-MM-DDTHH:mm:ss)",
          },
          metadata: {
            type: "object",
            description: "Metadatos adicionales como courseName, taskId, etc.",
          },
        },
      },
    },
  },
];

/**
 * Envía un mensaje al proxy de IA y obtiene la respuesta
 * @param {Array} messages - Array de mensajes en formato OpenAI (role, content)
 * @param {string} userId - UID del usuario actual (para contexto)
 * @returns {Promise<Object>} Respuesta de la IA con contenido y tool_calls
 */
export async function chatWithAI(messages, userId) {
  if (!AI_PROXY_URL) {
    throw new Error("AI_PROXY_URL no está configurada. Verifica las variables de entorno.");
  }

  try {
    const response = await fetch(AI_PROXY_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(AI_CLIENT_TOKEN && { Authorization: `Bearer ${AI_CLIENT_TOKEN}` }),
      },
      body: JSON.stringify({
        model: "gpt-oos-20b",
        messages,
        tools: TOOLS_DEFINITION,
        context: {
          uid: userId,
          timezone: Constants.expoConfig?.extra?.timezone || 
            (typeof process !== 'undefined' && process.env?.EXPO_PUBLIC_TZ) || 
            "America/Bogota",
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Error en la respuesta del proxy: ${response.status} - ${errorText}`);
    }

    const data = await response.json();

    // La respuesta esperada tiene el formato:
    // {
    //   assistant: { content: "..." },
    //   tool_calls: [...],
    //   reminder_proposals: [...]
    // }
    return {
      content: data.assistant?.content || data.content || "",
      toolCalls: data.tool_calls || data.toolCalls || [],
      reminderProposals: data.reminder_proposals || data.reminderProposals || [],
    };
  } catch (error) {
    console.error("Error al comunicarse con el proxy de IA:", error);
    throw error;
  }
}

/**
 * Crea un mensaje de sistema para inicializar el contexto del chat académico
 * @returns {string} Mensaje de sistema
 */
export function getSystemMessage() {
  return `Eres un asistente académico inteligente para la aplicación SmartClass.
Tu función es ayudar a los estudiantes a:
- Consultar su horario de clases
- Revisar sus calificaciones y promedios
- Ver exámenes próximos
- Gestionar tareas pendientes
- Programar recordatorios para eventos académicos

Responde siempre en español de manera amigable y profesional.
Cuando uses las herramientas disponibles, explica claramente los resultados al estudiante.
Si sugieres recordatorios, explica qué se recordará y cuándo.`;
}

/**
 * Formatea los mensajes para el historial del chat
 * @param {string} role - Rol del mensaje: "user", "assistant", "system"
 * @param {string} content - Contenido del mensaje
 * @returns {Object} Mensaje formateado
 */
export function formatMessage(role, content) {
  return {
    role,
    content,
    timestamp: new Date().toISOString(),
  };
}

