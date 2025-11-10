// server/index.js
// Servidor proxy para la API de IA usando Ollama
// Este servidor debe ejecutarse en el mismo servidor donde corre Ollama
// Ollama debe estar ejecutándose en http://localhost:11434 (por defecto)

const express = require("express");
const cors = require("cors");
require("dotenv").config();

// Usar fetch nativo de Node.js 18+ o importar node-fetch para versiones anteriores
let fetch;
if (typeof globalThis.fetch === 'undefined') {
  // Node.js < 18: necesita node-fetch
  try {
    fetch = require('node-fetch');
  } catch (e) {
    console.error('Error: node-fetch no está instalado. Ejecuta: npm install node-fetch@2');
    console.error('O actualiza Node.js a la versión 18 o superior');
    process.exit(1);
  }
} else {
  // Node.js 18+: usar fetch nativo
  fetch = globalThis.fetch;
}

const app = express();
const PORT = process.env.PORT || 3000;

// Configuración de Ollama
const OLLAMA_URL = process.env.OLLAMA_URL || "http://localhost:11434";
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "gpt-oos-20b";

// Middleware
app.use(cors());
app.use(express.json());

// Validación de token (opcional pero recomendado)
const validateToken = (req, res, next) => {
  const token = req.headers.authorization?.replace("Bearer ", "");
  const validToken = process.env.AI_CLIENT_TOKEN;

  if (validToken && token !== validToken) {
    return res.status(401).json({ error: "Token no válido" });
  }

  next();
};

/**
 * Convierte mensajes de formato OpenAI a formato Ollama
 * Ollama usa un formato similar pero puede requerir ajustes
 */
function convertMessagesForOllama(messages) {
  return messages
    .filter((msg) => msg.role === "system" || msg.role === "user" || msg.role === "assistant")
    .map((msg) => {
      // Ollama espera: role (user/assistant/system) y content
      return {
        role: msg.role,
        content: msg.content || "",
      };
    });
}

/**
 * Convierte herramientas (tools) de OpenAI a formato para incluir en el prompt de Ollama
 * Ollama no tiene soporte nativo para tools como OpenAI, así que las incluimos en el system prompt
 */
function formatToolsForPrompt(tools) {
  if (!tools || tools.length === 0) return "";

  let toolsDescription = "\n\nHerramientas disponibles:\n";
  tools.forEach((tool) => {
    if (tool.type === "function" && tool.function) {
      const func = tool.function;
      toolsDescription += `- ${func.name}: ${func.description || ""}\n`;
      if (func.parameters) {
        toolsDescription += `  Parámetros: ${JSON.stringify(func.parameters, null, 2)}\n`;
      }
    }
  });

  toolsDescription +=
    "\nCuando necesites usar una herramienta, responde EXACTAMENTE en el siguiente formato JSON:\n";
  toolsDescription +=
    '{"tool_calls": [{"id": "call_123", "type": "function", "function": {"name": "nombre_herramienta", "arguments": "{\\"param1\\": \\"valor1\\"}"}}]}\n';
  toolsDescription +=
    "Si no necesitas usar herramientas, responde normalmente con texto.\n";

  return toolsDescription;
}

/**
 * Parsea tool_calls del contenido del asistente (Ollama no tiene soporte nativo)
 */
function parseToolCallsFromContent(content) {
  const toolCalls = [];
  
  try {
    // Intentar parsear JSON del contenido
    const jsonMatch = content.match(/\{[\s\S]*"tool_calls"[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (parsed.tool_calls && Array.isArray(parsed.tool_calls)) {
        return parsed.tool_calls.map((tc) => ({
          id: tc.id || `call_${Date.now()}_${Math.random()}`,
          type: tc.type || "function",
          function: {
            name: tc.function?.name || tc.name,
            arguments:
              typeof tc.function?.arguments === "string"
                ? tc.function.arguments
                : JSON.stringify(tc.function?.arguments || tc.arguments || {}),
          },
        }));
      }
    }
  } catch (error) {
    // Si no se puede parsear, no hay tool_calls
    console.log("No se encontraron tool_calls en la respuesta:", error.message);
  }

  return toolCalls;
}

/**
 * Endpoint POST /chat
 * Recibe solicitudes del cliente y las reenvía a Ollama
 */
app.post("/chat", validateToken, async (req, res) => {
  try {
    const { model, messages, tools, context } = req.body;

    // Validar que se proporcione el modelo y los mensajes
    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({
        error: "Se requieren 'messages' (array) en el body",
      });
    }

    // Usar el modelo de Ollama configurado o el especificado
    const ollamaModel = model || OLLAMA_MODEL;

    // Convertir mensajes para Ollama
    const ollamaMessages = convertMessagesForOllama(messages);

    // Si hay herramientas, agregarlas al system prompt
    let systemPrompt = "";
    if (tools && tools.length > 0) {
      systemPrompt = formatToolsForPrompt(tools);
      // Agregar el system prompt al primer mensaje o crear uno nuevo
      if (ollamaMessages[0]?.role === "system") {
        ollamaMessages[0].content += systemPrompt;
      } else {
        ollamaMessages.unshift({
          role: "system",
          content: (messages.find((m) => m.role === "system")?.content || "") + systemPrompt,
        });
      }
    }

    // Preparar la solicitud para Ollama
    const requestBody = {
      model: ollamaModel,
      messages: ollamaMessages,
      stream: false, // No usar streaming por ahora
      options: {
        temperature: 0.7,
        num_predict: 2000, // Equivalente a max_tokens
      },
    };

    console.log(`Enviando solicitud a Ollama (modelo: ${ollamaModel})...`);

    // Llamar a la API de Ollama
    const aiResponse = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    });

    if (!aiResponse.ok) {
      const errorText = await aiResponse.text();
      console.error("Error en la API de Ollama:", errorText);
      return res.status(aiResponse.status).json({
        error: `Error en la API de Ollama: ${errorText}`,
      });
    }

    const aiData = await aiResponse.json();

    // Procesar la respuesta de Ollama
    const assistantContent = aiData.message?.content || aiData.response || "";
    
    // Intentar parsear tool_calls del contenido
    const toolCalls = parseToolCallsFromContent(assistantContent);
    
    // Limpiar el contenido de tool_calls JSON si existen
    let cleanContent = assistantContent;
    if (toolCalls.length > 0) {
      // Remover el JSON de tool_calls del contenido
      cleanContent = assistantContent.replace(/\{[\s\S]*"tool_calls"[\s\S]*\}/, "").trim();
    }

    // Extraer propuestas de recordatorios si el modelo las sugiere
    const reminderProposals = extractReminderProposals(cleanContent, context);

    // Formatear la respuesta para el cliente
    const response = {
      assistant: {
        content: cleanContent,
      },
      tool_calls: toolCalls,
      reminder_proposals: reminderProposals,
    };

    console.log(`Respuesta de Ollama recibida (tool_calls: ${toolCalls.length})`);
    res.json(response);
  } catch (error) {
    console.error("Error en el endpoint /chat:", error);
    res.status(500).json({
      error: "Error interno del servidor",
      message: error.message,
      stack: process.env.NODE_ENV === "development" ? error.stack : undefined,
    });
  }
});

/**
 * Extrae propuestas de recordatorios del contenido del mensaje del asistente
 * Esta función puede mejorarse usando análisis de texto más sofisticado
 */
function extractReminderProposals(content, context) {
  const proposals = [];

  // Buscar patrones de recordatorios en el contenido
  // Ejemplo: "Te sugiero programar un recordatorio para..."
  // Esto es una implementación básica - puedes mejorarla con NLP

  if (!content) return proposals;

  // Buscar fechas en el texto
  const datePattern = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/g;
  const dates = content.match(datePattern);

  if (dates && dates.length > 0) {
    // Si se encuentran fechas, crear propuestas básicas
    dates.forEach((date, index) => {
      proposals.push({
        type: "custom",
        title: `Recordatorio ${index + 1}`,
        description: "Recordatorio sugerido por el asistente",
        reminderDate: date,
        metadata: {},
      });
    });
  }

  return proposals;
}

/**
 * Endpoint para verificar que Ollama está disponible
 */
app.get("/health", async (req, res) => {
  try {
    // Verificar que Ollama esté corriendo
    const ollamaResponse = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: "GET",
    });

    if (!ollamaResponse.ok) {
      return res.status(503).json({
        status: "error",
        message: "Ollama no está disponible",
        timestamp: new Date().toISOString(),
      });
    }

    const models = await ollamaResponse.json();
    const modelExists = models.models?.some((m) => m.name === OLLAMA_MODEL);

    res.json({
      status: "ok",
      ollama_url: OLLAMA_URL,
      model: OLLAMA_MODEL,
      model_available: modelExists,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    res.status(503).json({
      status: "error",
      message: "No se pudo conectar con Ollama",
      error: error.message,
      timestamp: new Date().toISOString(),
    });
  }
});

/**
 * Endpoint para listar modelos disponibles en Ollama
 */
app.get("/models", async (req, res) => {
  try {
    const ollamaResponse = await fetch(`${OLLAMA_URL}/api/tags`, {
      method: "GET",
    });

    if (!ollamaResponse.ok) {
      return res.status(503).json({
        error: "No se pudo obtener la lista de modelos de Ollama",
      });
    }

    const data = await ollamaResponse.json();
    res.json({
      models: data.models || [],
      ollama_url: OLLAMA_URL,
    });
  } catch (error) {
    res.status(500).json({
      error: "Error al obtener modelos",
      message: error.message,
    });
  }
});

// Iniciar el servidor
app.listen(PORT, "0.0.0.0", async () => {
  console.log(`🚀 Servidor proxy de IA corriendo en el puerto ${PORT}`);
  console.log(`📡 Endpoint: http://localhost:${PORT}/chat`);
  console.log(`🤖 Ollama URL: ${OLLAMA_URL}`);
  console.log(`📦 Modelo: ${OLLAMA_MODEL}`);
  
  // Verificar que Ollama esté disponible al iniciar
  try {
    const healthCheck = await fetch(`${OLLAMA_URL}/api/tags`);
    if (healthCheck.ok) {
      console.log(` Ollama está disponible`);
    } else {
      console.warn(`  Ollama no está respondiendo correctamente`);
    }
  } catch (error) {
    console.error(`Error al conectar con Ollama: ${error.message}`);
    console.error(`   Asegúrate de que Ollama esté ejecutándose en ${OLLAMA_URL}`);
  }
});

// Manejo de errores no capturados
process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", error);
});

module.exports = app;