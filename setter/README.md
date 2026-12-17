# Setter IA

Agente IA que atiende a las clínicas de estética que ya han escrito o respondido a Rocío Pineda (Agencia de Agentes IA), las cualifica con preguntas cortas y las lleva a una demo o a una llamada de 15 minutos. Rocío cierra; el setter solo abre la puerta.

## Qué hace

- Conversa por mensajes cortos, sin vender en el primer mensaje.
- Detecta cómo gestionan hoy las citas, quién decide y qué hueco ven ellas mismas.
- Propone dos opciones: vídeo de la demo o demo en vivo.
- Cuando hay cita o petición de hablar, envía a Rocío un resumen interno (email y/o webhook).
- No da precios, no promete resultados y no insiste: máximo 3 toques sin respuesta.

## Estructura

| Archivo | Para qué |
| --- | --- |
| `prompts/setter.md` | Instrucciones del agente: aquí se ajusta el tono, las reglas y el flujo |
| `api/chat.js` | Endpoint `POST /api/chat` (Vercel, sin dependencias) |
| `public/index.html` | Pantalla de pruebas para hacer de dueña de clínica |
| `.env.example` | Variables de entorno |

## Puesta en marcha

1. Importa este repositorio en Vercel (proyecto nuevo, sin framework).
2. En Settings > Environment Variables añade `GEMINI_API_KEY` y, para el aviso, `RESEND_API_KEY` + `NOTIFY_EMAIL` o `WEBHOOK_URL`.
3. Despliega y abre la URL: es la pantalla de pruebas.
4. Prueba las 7 objeciones habituales antes de usarlo con clínicas reales.

## Uso desde otra web o desde WhatsApp

```bash
curl -X POST https://TU-PROYECTO.vercel.app/api/chat \
  -H "Content-Type: application/json" \
  -d '{"messages":[{"role":"user","content":"Hola, vi vuestro reel"}]}'
```

Devuelve `{ "reply": "...", "handoff": false }`. Guarda tú el historial y reenvíalo en cada llamada. Para conectarlo a WhatsApp Cloud API, el webhook de Meta llama a este endpoint con el historial del número y devuelve `reply` como respuesta.

## Reglas que no se tocan

- Nunca escribe primero a clínicas en frío: atiende a quien ya ha respondido.
- Nunca dice "bot": dice "agente IA" y, si le preguntan, reconoce que es una IA.
- Sin datos de salud ni de pacientes.
- Quien dice que no, o pide parar, queda cerrado sin más mensajes.
