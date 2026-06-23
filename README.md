# NutriCentro Vital

Aplicacion React + Node para nutriologos con sitio informativo, agenda, horarios editables, tienda de snacks y backend preparado para WhatsApp Business, correo SMTP y Google Calendar.

## Ejecutar todo en desarrollo

```bash
npm install
copy .env.example .env
npm run dev:all
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:4000`

## Comandos

```bash
npm run dev       # Solo React/Vite
npm run server    # Solo API Node/Express
npm run dev:all   # React + API al mismo tiempo
npm run build     # Compila frontend para produccion
npm run lint      # Revisa calidad del codigo
```

## Backend

El servidor vive en `server/index.js` y expone:

- `GET /api/health`
- `GET /api/services`
- `GET /api/products`
- `GET /api/appointments`
- `GET /api/schedule`
- `PUT /api/schedule`
- `POST /api/appointments`
- `GET /api/appointments/:id/follow-up-report`
- `POST /api/appointments/:id/complete`
- `POST /api/orders`

Los datos locales se guardan en:

- `server/data/appointments.json`
- `server/data/orders.json`
- `server/data/schedule.json`

## Variables de entorno

Copia `.env.example` a `.env` y completa lo necesario.

```env
PORT=4000
CLIENT_ORIGIN=http://localhost:5173,http://localhost:5174
TIME_ZONE=America/Mexico_City
VITE_API_URL=http://localhost:4000
BANK_TRANSFER_INSTRUCTIONS=Realiza tu transferencia a la cuenta del consultorio y envia tu comprobante por WhatsApp.
```

Para WhatsApp Business Cloud API:

```env
WHATSAPP_ENABLED=true
WHATSAPP_TOKEN=token_de_meta
WHATSAPP_PHONE_NUMBER_ID=id_del_numero
```

Para correo SMTP:

```env
EMAIL_ENABLED=true
SMTP_HOST=smtp.gmail.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=correo@tudominio.com
SMTP_PASS=password_o_app_password
SMTP_FROM="NutriCentro Vital <correo@tudominio.com>"
```

Para Google Calendar con cuenta de servicio:

```env
GOOGLE_CALENDAR_ID=calendario@group.calendar.google.com
GOOGLE_CLIENT_EMAIL=cuenta-servicio@proyecto.iam.gserviceaccount.com
GOOGLE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

No subas `.env` a Git. Ya esta ignorado en `.gitignore`.

## Seguimientos y cierre de cita

- Al reservar una cita se intenta enviar confirmacion por WhatsApp y correo.
- Si el servicio es `Seguimiento nutricional`, el correo incluye un PDF con citas y pesajes anteriores.
- Al finalizar una cita desde la agenda, se guardan peso, grasa corporal, cintura y nota final.
- Al finalizar, el backend intenta enviar un mensaje de agradecimiento por WhatsApp y correo.
