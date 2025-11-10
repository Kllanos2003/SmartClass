# Servidor Proxy de IA para SmartClass

Este servidor actúa como un proxy seguro entre la aplicación SmartClass y el modelo de IA GPT-oos-20b.

## 🚀 Instalación

```bash
cd server
npm install
```

## ⚙️ Configuración

1. Copia el archivo `.env.example` a `.env`:
```bash
cp .env.example .env
```

2. Edita el archivo `.env` y configura:
   - `AI_API_KEY`: Tu API key del modelo de IA
   - `AI_API_URL`: URL de la API del modelo (ajusta según el proveedor)
   - `AI_CLIENT_TOKEN`: Token de validación para el cliente
   - `PORT`: Puerto del servidor (por defecto 3000)

## 🏃 Ejecución

### Modo desarrollo (con nodemon):
```bash
npm run dev
```

### Modo producción:
```bash
npm start
```

## 📡 Endpoints

### POST /chat
Recibe solicitudes del cliente y las reenvía al modelo de IA.

**Headers:**
```
Authorization: Bearer <AI_CLIENT_TOKEN>
Content-Type: application/json
```

**Body:**
```json
{
  "model": "gpt-oos-20b",
  "messages": [
    { "role": "system", "content": "..." },
    { "role": "user", "content": "..." }
  ],
  "tools": [...],
  "context": {
    "uid": "user_id",
    "timezone": "America/Bogota"
  }
}
```

**Response:**
```json
{
  "assistant": {
    "content": "Respuesta del asistente"
  },
  "tool_calls": [...],
  "reminder_proposals": [...]
}
```

### GET /health
Endpoint de salud para verificar que el servidor está funcionando.

## 🔒 Seguridad

- **NUNCA** expongas la `AI_API_KEY` en el cliente
- Usa HTTPS en producción
- Valida el token del cliente en cada solicitud
- Considera implementar rate limiting
- Usa variables de entorno para las credenciales

## 🌐 Despliegue

Puedes desplegar este servidor en:
- Heroku
- Vercel (como serverless function)
- Google Cloud Functions
- AWS Lambda
- Azure Functions
- Tu propio servidor

## 📝 Notas

- Este es un ejemplo básico. Ajusta según tu proveedor de IA real.
- Si usas un modelo diferente a GPT-oos-20b, ajusta la URL y el formato de la solicitud.
- Considera agregar logging, monitoreo y manejo de errores más robusto.

