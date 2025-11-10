// src/screens/ChatScreen.js
// Pantalla principal del chat académico inteligente

import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { getAuth } from "firebase/auth";
import { chatWithAI, getSystemMessage, formatMessage } from "../services/aiClient";
import { executeTool, scheduleReminderFromSuggestion } from "../services/intentTools";

export default function ChatScreen() {
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [reminderProposals, setReminderProposals] = useState([]);
  const flatListRef = useRef(null);
  const auth = getAuth();
  const currentUser = auth.currentUser;

  // Inicializar el chat con un mensaje de bienvenida
  useEffect(() => {
    if (messages.length === 0 && currentUser) {
      const welcomeMessage = {
        id: "welcome",
        role: "assistant",
        content: "¡Hola! Soy tu asistente académico inteligente. ¿En qué puedo ayudarte hoy? Puedes preguntarme sobre tu horario, calificaciones, exámenes o tareas pendientes.",
        timestamp: new Date().toISOString(),
      };
      setMessages([welcomeMessage]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser]);

  // Auto-scroll al final cuando hay nuevos mensajes
  useEffect(() => {
    if (messages.length > 0) {
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [messages]);

  /**
   * Envía un mensaje del usuario y procesa la respuesta de la IA
   */
  const handleSend = async () => {
    if (inputText.trim() === "" || isLoading || !currentUser) return;

    const userMessage = formatMessage("user", inputText.trim());
    const userMessageForUI = {
      id: `user-${Date.now()}`,
      ...userMessage,
    };

    setMessages((prev) => [...prev, userMessageForUI]);
    setInputText("");
    setIsLoading(true);

    try {
      // Construir el historial de mensajes para la IA
      const conversationHistory = [
        { role: "system", content: getSystemMessage() },
        ...messages.map((msg) => ({
          role: msg.role,
          content: msg.content,
        })),
        userMessage,
      ];

      // Llamar al proxy de IA
      const aiResponse = await chatWithAI(conversationHistory, currentUser.uid);

      // Si hay tool_calls, ejecutarlas
      if (aiResponse.toolCalls && aiResponse.toolCalls.length > 0) {
        const toolResults = [];

        for (const toolCall of aiResponse.toolCalls) {
          const result = await executeTool(toolCall);
          toolResults.push({
            tool_call_id: toolCall.id || `tool-${Date.now()}`,
            role: "tool",
            name: toolCall.name,
            content: JSON.stringify(result),
          });
        }

        // Reenviar los resultados a la IA para que genere una respuesta final
        const updatedHistory = [
          ...conversationHistory,
          {
            role: "assistant",
            content: aiResponse.content || "",
            tool_calls: aiResponse.toolCalls,
          },
          ...toolResults,
        ];

        const finalResponse = await chatWithAI(updatedHistory, currentUser.uid);

        // Agregar la respuesta final al chat
        const assistantMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: finalResponse.content || "He procesado tu solicitud.",
          timestamp: new Date().toISOString(),
          toolResults: toolResults.map((tr) => JSON.parse(tr.content)),
        };

        setMessages((prev) => [...prev, assistantMessage]);

        // Procesar propuestas de recordatorios
        if (finalResponse.reminderProposals && finalResponse.reminderProposals.length > 0) {
          setReminderProposals(finalResponse.reminderProposals);
        } else if (aiResponse.reminderProposals && aiResponse.reminderProposals.length > 0) {
          setReminderProposals(aiResponse.reminderProposals);
        }
      } else {
        // Si no hay tool_calls, mostrar la respuesta directamente
        const assistantMessage = {
          id: `assistant-${Date.now()}`,
          role: "assistant",
          content: aiResponse.content || "No pude procesar tu solicitud.",
          timestamp: new Date().toISOString(),
        };

        setMessages((prev) => [...prev, assistantMessage]);

        // Procesar propuestas de recordatorios
        if (aiResponse.reminderProposals && aiResponse.reminderProposals.length > 0) {
          setReminderProposals(aiResponse.reminderProposals);
        }
      }
    } catch (error) {
      console.error("Error en el chat:", error);
      const errorMessage = {
        id: `error-${Date.now()}`,
        role: "assistant",
        content: `Lo siento, hubo un error al procesar tu mensaje: ${error.message}`,
        timestamp: new Date().toISOString(),
        isError: true,
      };
      setMessages((prev) => [...prev, errorMessage]);
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * Programa un recordatorio sugerido
   */
  const handleScheduleReminder = async (reminderProposal) => {
    try {
      const result = await scheduleReminderFromSuggestion(reminderProposal);

      if (result.success) {
        Alert.alert(
          "Recordatorio programado",
          `Se programó el recordatorio: ${reminderProposal.title}`,
          [{ text: "OK" }]
        );

        // Remover la propuesta de la lista
        setReminderProposals((prev) =>
          prev.filter((r) => r !== reminderProposal)
        );

        // Agregar un mensaje de confirmación al chat
        const confirmationMessage = {
          id: `confirmation-${Date.now()}`,
          role: "assistant",
          content: `✓ Recordatorio programado: "${reminderProposal.title}" para el ${new Date(reminderProposal.reminderDate).toLocaleString("es-ES")}`,
          timestamp: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, confirmationMessage]);
      } else {
        Alert.alert("Error", `No se pudo programar el recordatorio: ${result.error}`);
      }
    } catch (error) {
      console.error("Error al programar recordatorio:", error);
      Alert.alert("Error", `Error al programar el recordatorio: ${error.message}`);
    }
  };

  /**
   * Renderiza un mensaje individual
   */
  const renderMessage = ({ item }) => {
    const isUser = item.role === "user";
    const isError = item.isError;

    return (
      <View
        style={[
          styles.messageContainer,
          isUser ? styles.userMessageContainer : styles.assistantMessageContainer,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isUser ? styles.userBubble : styles.assistantBubble,
            isError && styles.errorBubble,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isUser ? styles.userMessageText : styles.assistantMessageText,
            ]}
          >
            {item.content}
          </Text>
        </View>

        {/* Mostrar resultados de herramientas si existen */}
        {item.toolResults && item.toolResults.length > 0 && (
          <View style={styles.toolResultsContainer}>
            {item.toolResults.map((result, index) => {
              if (result.success && result.data) {
                return (
                  <View key={index} style={styles.toolResult}>
                    <Text style={styles.toolResultText}>
                      {formatToolResult(result)}
                    </Text>
                  </View>
                );
              }
              return null;
            })}
          </View>
        )}
      </View>
    );
  };

  /**
   * Formatea el resultado de una herramienta para mostrarlo en el chat
   */
  const formatToolResult = (result) => {
    if (!result.success || !result.data) return "";

    const data = result.data;

    // Formatear horario
    if (Array.isArray(data)) {
      if (data.length === 0) return "No se encontraron resultados.";
      return data
        .map((item, idx) => {
          if (item.title && item.start) {
            return `${idx + 1}. ${item.title}: ${item.start} - ${item.end || ""}`;
          }
          if (item.courseName) {
            return `${idx + 1}. ${item.courseName}: ${item.title || item.description || ""} (${item.date || ""})`;
          }
          return `${idx + 1}. ${JSON.stringify(item)}`;
        })
        .join("\n");
    }

    // Formatear calificaciones
    if (data.courseName && data.average !== undefined) {
      return `Curso: ${data.courseName}\nPromedio: ${data.average.toFixed(2)}`;
    }

    // Formatear objeto de calificaciones por curso
    if (typeof data === "object" && !Array.isArray(data)) {
      return Object.entries(data)
        .map(([course, info]) => {
          if (info.average !== undefined) {
            return `${course}: ${info.average.toFixed(2)}`;
          }
          return `${course}: ${JSON.stringify(info)}`;
        })
        .join("\n");
    }

    return JSON.stringify(data, null, 2);
  };

  /**
   * Renderiza las propuestas de recordatorios
   */
  const renderReminderProposals = () => {
    if (reminderProposals.length === 0) return null;

    return (
      <View style={styles.reminderProposalsContainer}>
        <Text style={styles.reminderProposalsTitle}>Recordatorios sugeridos:</Text>
        {reminderProposals.map((proposal, index) => (
          <View key={index} style={styles.reminderProposal}>
            <Text style={styles.reminderProposalText}>
              {proposal.title}: {proposal.description}
            </Text>
            <Text style={styles.reminderProposalDate}>
              {new Date(proposal.reminderDate).toLocaleString("es-ES")}
            </Text>
            <TouchableOpacity
              style={styles.scheduleButton}
              onPress={() => handleScheduleReminder(proposal)}
            >
              <Text style={styles.scheduleButtonText}>Programar recordatorio</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>
    );
  };

  if (!currentUser) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>Chat Académico</Text>
        <Text style={styles.errorText}>Debes iniciar sesión para usar el chat</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={["bottom"]}>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 90 : 0}
      >
        <Text style={styles.title}>Chat Académico</Text>

        {/* Lista de mensajes */}
        <FlatList
          ref={flatListRef}
          data={messages}
          renderItem={renderMessage}
          keyExtractor={(item) => item.id}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesListContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
        />

        {/* Propuestas de recordatorios */}
        {renderReminderProposals()}

        {/* Indicador de carga */}
        {isLoading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" color="#000" />
            <Text style={styles.loadingText}>Procesando...</Text>
          </View>
        )}

        {/* Campo de entrada y botón enviar */}
        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Escribe un mensaje..."
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={handleSend}
            returnKeyType="send"
            multiline
            editable={!isLoading}
          />
          <TouchableOpacity
            style={[styles.sendButton, isLoading && styles.sendButtonDisabled]}
            onPress={handleSend}
            disabled={isLoading}
          >
            <Ionicons name="send" size={22} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#fff",
  },
  container: {
    flex: 1,
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  title: {
    fontSize: 26,
    fontWeight: "bold",
    color: "#000",
    marginTop: 30,
    marginBottom: 20,
  },
  messagesList: {
    flex: 1,
    marginBottom: 10,
  },
  messagesListContent: {
    paddingVertical: 10,
  },
  messageContainer: {
    marginVertical: 4,
    maxWidth: "80%",
  },
  userMessageContainer: {
    alignSelf: "flex-end",
  },
  assistantMessageContainer: {
    alignSelf: "flex-start",
  },
  messageBubble: {
    padding: 12,
    borderRadius: 16,
  },
  userBubble: {
    backgroundColor: "#DCF8C6",
  },
  assistantBubble: {
    backgroundColor: "#F1F3F5",
  },
  errorBubble: {
    backgroundColor: "#FFE5E5",
    borderWidth: 1,
    borderColor: "#FF0000",
  },
  messageText: {
    fontSize: 15,
    lineHeight: 20,
  },
  userMessageText: {
    color: "#000",
  },
  assistantMessageText: {
    color: "#000",
  },
  toolResultsContainer: {
    marginTop: 8,
    padding: 8,
    backgroundColor: "#E8F4F8",
    borderRadius: 8,
  },
  toolResult: {
    marginVertical: 4,
  },
  toolResultText: {
    fontSize: 13,
    color: "#333",
  },
  reminderProposalsContainer: {
    marginTop: 10,
    marginBottom: 10,
    padding: 12,
    backgroundColor: "#FFF3CD",
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#FFC107",
  },
  reminderProposalsTitle: {
    fontSize: 14,
    fontWeight: "bold",
    marginBottom: 8,
    color: "#856404",
  },
  reminderProposal: {
    marginVertical: 6,
    padding: 8,
    backgroundColor: "#FFF",
    borderRadius: 6,
  },
  reminderProposalText: {
    fontSize: 13,
    color: "#333",
    marginBottom: 4,
  },
  reminderProposalDate: {
    fontSize: 12,
    color: "#666",
    marginBottom: 8,
  },
  scheduleButton: {
    backgroundColor: "#000",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 6,
    alignSelf: "flex-start",
  },
  scheduleButtonText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "600",
  },
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
    color: "#666",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderColor: "#E0E0E0",
    backgroundColor: "#fff",
  },
  input: {
    flex: 1,
    backgroundColor: "#F1F3F5",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  sendButton: {
    backgroundColor: "#000",
    padding: 10,
    borderRadius: 20,
    marginLeft: 8,
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  errorText: {
    fontSize: 16,
    color: "#FF0000",
    textAlign: "center",
    marginTop: 20,
  },
});

