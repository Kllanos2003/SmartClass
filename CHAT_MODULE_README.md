# Módulo de Chat Académico Inteligente - SmartClass

Este documento describe el módulo de Chat Académico Inteligente integrado en SmartClass-App, que permite a los estudiantes interactuar con un asistente IA para consultar información académica.

##  Características

- **Chat conversacional** con modelo GPT-oos-20b
- **Consultas a Firestore** para:
  - Horario de clases (día o semana)
  - Calificaciones y promedios
  - Exámenes próximos
  - Tareas pendientes
- **Programación de recordatorios** con notificaciones locales
- **Interfaz moderna** y fácil de usar

##  Configuración

### 1. Variables de Entorno

Crea un archivo `.env` en la raíz del proyecto (puedes usar `env.example.txt` como referencia):

```env
# AI Proxy Configuration
EXPO_PUBLIC_AI_PROXY_URL=https://your-domain.com/chat
EXPO_PUBLIC_AI_CLIENT_TOKEN=your_client_token_for_validation
EXPO_PUBLIC_TZ=America/Bogota
```

### 2. Servidor Proxy de IA

El servidor proxy debe estar configurado y ejecutándose. Ver la carpeta `server/` para más detalles.

**Importante:** El servidor proxy es necesario porque:
- Mantiene las API keys seguras (nunca en el cliente)
- Valida las solicitudes del cliente
- Procesa las llamadas a la IA de forma segura

### 3. Estructura de Datos en Firestore

El módulo busca datos en las siguientes colecciones:

#### Colección `schedules` (opcional)
```javascript
{
  userId: "user_id",
  day: "Lunes",
  start: "08:00",
  end: "10:00",
  title: "Matemáticas",
  location: "Aula 101"
}
```

#### Colección `grades` (opcional)
```javascript
{
  userId: "user_id",
  courseName: "Programación 1",
  score: 4.5,
  weight: 1,
  description: "Parcial 1"
}
```

#### Colección `exams` (opcional)
```javascript
{
  userId: "user_id",
  courseName: "Programación 1",
  title: "Examen Final",
  date: "15/12/2024",
  dateISO: "2024-12-15",
  location: "Aula 201"
}
```

#### Colección `tasks` (opcional)
```javascript
{
  userId: "user_id",
  courseName: "Programación 1",
  description: "Entregar proyecto final",
  date: "20/12/2024",
  dateISO: "2024-12-20",
  completed: false,
  priority: "high"
}
```

**Nota:** Si estas colecciones no existen, el módulo intentará usar la colección `clases` existente que ya tiene estructura similar.

### 4. Permisos de Notificaciones

El módulo solicitará permisos de notificaciones la primera vez que se intente programar un recordatorio. Asegúrate de que `expo-notifications` esté instalado:

```bash
npm install expo-notifications
```

## 📱 Uso

### Acceder al Chat

1. Abre la aplicación SmartClass
2. Navega a la pestaña "Chat IA" en la barra de navegación inferior
3. Inicia una conversación con el asistente

### Ejemplos de Consultas

- **Horario:** "Muéstrame mi horario de hoy"
- **Horario semanal:** "¿Cuál es mi horario de esta semana?"
- **Calificaciones:** "¿Cuál es mi promedio en Programación 1?"
- **Todas las calificaciones:** "Muéstrame todas mis calificaciones"
- **Exámenes:** "¿Qué exámenes tengo esta semana?"
- **Tareas:** "Enumera mis tareas pendientes"
- **Recordatorios:** "Recuérdame el examen de Matemáticas el día 15 a las 8 AM"

## 🛠️ Arquitectura

### Servicios

- **`dateUtils.js`**: Utilidades para manejo de fechas
- **`automation.js`**: Consultas a Firestore
- **`scheduler.js`**: Programación de notificaciones locales
- **`aiClient.js`**: Cliente para comunicarse con el proxy de IA
- **`intentTools.js`**: Ejecutor de herramientas (tool_calls)

### Pantalla

- **`ChatScreen.js`**: Pantalla principal del chat con interfaz conversacional

### Navegación

- El chat está disponible en la pestaña "Chat IA" del `TabNavigator`

## 🔧 Desarrollo

### Ejecutar en Desarrollo

```bash
cd SmartClass-App
npm install
expo start
```

### Probar el Chat

1. Inicia sesión en la aplicación
2. Navega a la pestaña "Chat IA"
3. Prueba las siguientes consultas:
   - "Muéstrame mi horario de hoy"
   - "¿Cuál es mi promedio en [nombre del curso]?"
   - "¿Qué exámenes tengo esta semana?"
   - "Enumera mis tareas pendientes"

### Debugging

- Los errores se muestran en la consola y en el chat
- Verifica que el servidor proxy esté funcionando
- Verifica que las variables de entorno estén configuradas correctamente
- Verifica que el usuario esté autenticado en Firebase

## 📝 Notas Importantes

1. **Seguridad:** Nunca expongas las API keys en el cliente. Usa siempre el servidor proxy.

2. **Estructura de Datos:** El módulo es compatible con la estructura existente de `clases`, pero funciona mejor con las colecciones específicas (`schedules`, `grades`, `exams`, `tasks`).

3. **Notificaciones:** Las notificaciones son locales y se programan en el dispositivo. No se sincronizan entre dispositivos.

4. **Modelo de IA:** El módulo está configurado para usar `gpt-oos-20b`. Si usas un modelo diferente, ajusta la configuración en `aiClient.js` y `server/index.js`.

## 🐛 Solución de Problemas

### El chat no responde
- Verifica que el servidor proxy esté funcionando
- Verifica que `EXPO_PUBLIC_AI_PROXY_URL` esté configurada correctamente
- Revisa la consola para ver errores

### No se obtienen datos de Firestore
- Verifica que el usuario esté autenticado
- Verifica que existan datos en las colecciones correspondientes
- Revisa las reglas de seguridad de Firestore

### Las notificaciones no funcionan
- Verifica que se hayan concedido los permisos de notificaciones
- Verifica que `expo-notifications` esté instalado
- Revisa la consola para ver errores

## 📚 Referencias

- [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [Firebase Firestore](https://firebase.google.com/docs/firestore)
- [React Navigation](https://reactnavigation.org/)

