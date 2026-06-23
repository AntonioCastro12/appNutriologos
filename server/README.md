# Nutri Pro Backend

API Node/Express para citas, horarios, pedidos, WhatsApp, correo y Google Calendar.

## Ejecutar solo backend

```bash
npm install
copy .env.example .env
npm run start
```

API local: `http://localhost:4000`

## Endpoints

- `GET /api/health`
- `GET /api/services`
- `GET /api/products`
- `GET /api/schedule`
- `PUT /api/schedule`
- `GET /api/appointments`
- `POST /api/appointments`
- `GET /api/appointments/:id/follow-up-report`
- `POST /api/appointments/:id/complete`
- `POST /api/orders`

## Datos locales

- `data/schedule.json`: horarios editables.
- `data/appointments.json`: citas generadas.
- `data/orders.json`: pedidos de tienda.

## Confirmaciones

Al crear una cita, el backend intenta:

- Enviar WhatsApp si `WHATSAPP_ENABLED=true`.
- Enviar correo si `EMAIL_ENABLED=true` y el paciente capturo email.
- Adjuntar un PDF con pesajes y citas anteriores cuando el servicio es `seguimiento`.
- Crear evento en Calendar si estan las credenciales de Google.

Si las credenciales no estan configuradas, la cita se guarda de todos modos y la integracion queda como `skipped`.

Al finalizar una cita con `POST /api/appointments/:id/complete`, el backend guarda los pesajes y envia un mensaje de agradecimiento por WhatsApp y correo si las integraciones estan activas.
