import cors from 'cors'
import dotenv from 'dotenv'
import express from 'express'
import nodemailer from 'nodemailer'
import PDFDocument from 'pdfkit'
import { randomUUID } from 'node:crypto'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { google } from 'googleapis'

dotenv.config()

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dataDir = path.join(__dirname, 'data')
const appointmentsFile = path.join(dataDir, 'appointments.json')
const ordersFile = path.join(dataDir, 'orders.json')
const scheduleFile = path.join(dataDir, 'schedule.json')

const app = express()
const port = Number(process.env.PORT ?? 4000)
const allowedOrigins = (process.env.CLIENT_ORIGIN ?? 'http://localhost:5173,http://localhost:5174')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true)
        return
      }

      callback(new Error(`Origen no permitido por CORS: ${origin}`))
    },
  }),
)
app.use(express.json({ limit: '1mb' }))

const defaultSchedule = {
  slots: ['09:00', '10:30', '12:00', '16:00', '18:30'],
}

const services = [
  {
    id: 'primera-consulta',
    title: 'Primera consulta',
    duration: '60 min',
    price: 850,
  },
  {
    id: 'seguimiento',
    title: 'Seguimiento nutricional',
    duration: '35 min',
    price: 520,
  },
  {
    id: 'deportivo',
    title: 'Nutricion deportiva',
    duration: '50 min',
    price: 720,
  },
  {
    id: 'familia',
    title: 'Plan familiar',
    duration: '75 min',
    price: 1250,
  },
]

const products = [
  { id: 'barritas-proteina', name: 'Barritas de proteina', price: 48 },
  { id: 'mix-nueces', name: 'Mix de nueces', price: 72 },
  { id: 'granola', name: 'Granola sin azucar', price: 96 },
]

async function ensureDataFiles() {
  await fs.mkdir(dataDir, { recursive: true })
  await createJsonFileIfMissing(appointmentsFile, [])
  await createJsonFileIfMissing(ordersFile, [])
  await createJsonFileIfMissing(scheduleFile, defaultSchedule)
}

async function createJsonFileIfMissing(file, defaultValue) {
  try {
    await fs.access(file)
  } catch {
    await fs.writeFile(file, JSON.stringify(defaultValue, null, 2))
  }
}

async function readJson(file) {
  await ensureDataFiles()
  const content = await fs.readFile(file, 'utf8')
  return JSON.parse(content)
}

async function writeJson(file, value) {
  await ensureDataFiles()
  await fs.writeFile(file, JSON.stringify(value, null, 2))
}

function isValidTimeSlot(slot) {
  return /^\d{2}:\d{2}$/.test(slot)
}

function normalizeSlots(slots) {
  return [...new Set(slots.map((slot) => String(slot).trim()).filter(Boolean))]
    .filter(isValidTimeSlot)
    .sort()
}

function validateAppointment(body, schedule) {
  const requiredFields = [
    'patientName',
    'patientPhone',
    'serviceId',
    'date',
    'time',
    'modality',
    'paymentMethod',
  ]
  const missingField = requiredFields.find((field) => !String(body[field] ?? '').trim())

  if (missingField) {
    return `Falta el campo ${missingField}.`
  }

  if (!services.some((service) => service.id === body.serviceId)) {
    return 'El servicio seleccionado no existe.'
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(body.date)) {
    return 'La fecha debe usar formato YYYY-MM-DD.'
  }

  if (!isValidTimeSlot(body.time)) {
    return 'La hora debe usar formato HH:mm.'
  }

  if (!schedule.slots.includes(body.time)) {
    return 'El horario seleccionado no esta disponible.'
  }

  if (!['Transferencia', 'Efectivo'].includes(body.paymentMethod)) {
    return 'Selecciona pago por transferencia o efectivo.'
  }

  return null
}

function buildPaymentInstructions(paymentMethod) {
  if (paymentMethod === 'Transferencia') {
    return (
      process.env.BANK_TRANSFER_INSTRUCTIONS ||
      'Te compartiremos los datos bancarios por WhatsApp para completar la transferencia.'
    )
  }

  return 'Puedes pagar en efectivo al llegar a tu consulta.'
}

function parseNumber(value) {
  const normalizedValue = String(value ?? '').trim()

  if (!normalizedValue) {
    return null
  }

  const number = Number(normalizedValue.replace(',', '.'))
  return Number.isFinite(number) ? number : null
}

function buildMeasurements(body) {
  const weightKg = parseNumber(body.weightKg)
  const bodyFatPct = parseNumber(body.bodyFatPct)
  const waistCm = parseNumber(body.waistCm)

  if (weightKg === null && bodyFatPct === null && waistCm === null) {
    return null
  }

  return {
    weightKg,
    bodyFatPct,
    waistCm,
    recordedAt: new Date().toISOString(),
  }
}

function getPatientHistory(appointments, appointment) {
  return appointments
    .filter((item) => {
      const samePhone =
        item.patientPhone &&
        appointment.patientPhone &&
        item.patientPhone === appointment.patientPhone
      const sameEmail =
        item.patientEmail &&
        appointment.patientEmail &&
        item.patientEmail.toLowerCase() === appointment.patientEmail.toLowerCase()

      return item.id !== appointment.id && (samePhone || sameEmail)
    })
    .sort((left, right) => `${left.date} ${left.time}`.localeCompare(`${right.date} ${right.time}`))
}

function formatMetric(value, suffix) {
  return value === null || value === undefined ? 'Sin registro' : `${value} ${suffix}`
}

function buildFollowUpReportPdf({ appointment, history }) {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ margin: 48, size: 'LETTER' })
    const chunks = []

    doc.on('data', (chunk) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    doc
      .fontSize(20)
      .text('Reporte de seguimiento nutricional', { align: 'center' })
      .moveDown(0.5)
      .fontSize(11)
      .fillColor('#66736f')
      .text(`Paciente: ${appointment.patientName}`)
      .text(`Seguimiento: ${appointment.date} ${appointment.time}`)
      .text(`Modalidad: ${appointment.modality}`)
      .moveDown()

    doc.fillColor('#17362c').fontSize(14).text('Resumen de citas anteriores')
    doc.moveDown(0.4)

    if (history.length === 0) {
      doc.fontSize(10).fillColor('#66736f').text('Aun no hay citas anteriores registradas para este paciente.')
    } else {
      history.forEach((item, index) => {
        const measurements = item.measurements ?? {}
        doc
          .fontSize(11)
          .fillColor('#17362c')
          .text(`${index + 1}. ${item.date} ${item.time} - ${item.service?.title ?? item.serviceId}`)
          .fontSize(10)
          .fillColor('#66736f')
          .text(`Estado: ${item.status}`)
          .text(`Peso: ${formatMetric(measurements.weightKg, 'kg')}`)
          .text(`Grasa corporal: ${formatMetric(measurements.bodyFatPct, '%')}`)
          .text(`Cintura: ${formatMetric(measurements.waistCm, 'cm')}`)

        if (item.completionNotes) {
          doc.text(`Notas: ${item.completionNotes}`)
        }

        doc.moveDown(0.6)
      })
    }

    doc
      .moveDown()
      .fillColor('#17362c')
      .fontSize(14)
      .text('Proxima cita')
      .moveDown(0.4)
      .fontSize(10)
      .fillColor('#66736f')
      .text(`Servicio: ${appointment.service.title}`)
      .text(`Fecha: ${appointment.date}`)
      .text(`Hora: ${appointment.time}`)
      .text(`Pago: ${appointment.paymentMethod}`)
      .moveDown()
      .text('Este reporte se genera automaticamente para facilitar el control del seguimiento.')

    doc.end()
  })
}

function buildAppointmentMessage(appointment) {
  return [
    `Hola ${appointment.patientName}, tu cita de ${appointment.service.title} quedo registrada.`,
    `Fecha: ${appointment.date} a las ${appointment.time}.`,
    `Modalidad: ${appointment.modality}.`,
    `Pago: ${appointment.paymentMethod}.`,
    `Total: $${appointment.service.price} MXN.`,
    buildPaymentInstructions(appointment.paymentMethod),
  ].join('\n')
}

function buildThankYouMessage(appointment) {
  return [
    `Gracias por asistir a tu cita, ${appointment.patientName}.`,
    'Fue un gusto acompanarte en tu proceso nutricional.',
    'Si tienes dudas sobre tu plan, puedes responder este mensaje.',
    'Nos vemos en tu proximo seguimiento.',
  ].join('\n')
}

async function sendWhatsappMessage({ to, text }) {
  const token = process.env.WHATSAPP_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const enabled = process.env.WHATSAPP_ENABLED === 'true'

  if (!enabled || !token || !phoneNumberId) {
    return { status: 'skipped', reason: 'WhatsApp no configurado.' }
  }

  const response = await fetch(
    `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body: text },
      }),
    },
  )

  const result = await response.json()

  if (!response.ok) {
    return { status: 'failed', details: result }
  }

  return { status: 'sent', details: result }
}

async function uploadWhatsappMedia({ buffer, filename, mimeType }) {
  const token = process.env.WHATSAPP_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const enabled = process.env.WHATSAPP_ENABLED === 'true'

  if (!enabled || !token || !phoneNumberId) {
    return { status: 'skipped', reason: 'WhatsApp no configurado.' }
  }

  const form = new FormData()
  form.append('messaging_product', 'whatsapp')
  form.append('type', mimeType)
  form.append('file', new Blob([buffer], { type: mimeType }), filename)

  const response = await fetch(
    `https://graph.facebook.com/v20.0/${phoneNumberId}/media`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: form,
    },
  )
  const result = await response.json()

  if (!response.ok) {
    return { status: 'failed', details: result }
  }

  return { status: 'uploaded', mediaId: result.id }
}

async function sendWhatsappDocument({ to, buffer, filename, caption }) {
  const upload = await uploadWhatsappMedia({
    buffer,
    filename,
    mimeType: 'application/pdf',
  })

  if (upload.status !== 'uploaded') {
    return upload
  }

  const token = process.env.WHATSAPP_TOKEN
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID
  const response = await fetch(
    `https://graph.facebook.com/v20.0/${phoneNumberId}/messages`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'document',
        document: {
          id: upload.mediaId,
          filename,
          caption,
        },
      }),
    },
  )
  const result = await response.json()

  if (!response.ok) {
    return { status: 'failed', details: result }
  }

  return { status: 'sent', details: result }
}

function hasEmailConfig() {
  const requiredConfig = [
    process.env.SMTP_HOST,
    process.env.SMTP_PORT,
    process.env.SMTP_USER,
    process.env.SMTP_PASS,
    process.env.SMTP_FROM,
  ]

  return !requiredConfig.some((value) => !value)
}

async function sendEmail({ to, subject, text, attachments = [] }) {
  const enabled = process.env.EMAIL_ENABLED === 'true'

  if (!enabled || !to) {
    return { status: 'skipped', reason: 'Correo no configurado o destinatario vacio.' }
  }

  if (!hasEmailConfig()) {
    return { status: 'skipped', reason: 'Faltan variables SMTP.' }
  }

  const transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  })

  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject,
    text,
    attachments,
  })

  return { status: 'sent', messageId: info.messageId }
}

async function sendConfirmationEmail(appointment, attachments = []) {
  return sendEmail({
    to: appointment.patientEmail,
    subject: `Confirmacion de cita - ${appointment.service.title}`,
    text: buildAppointmentMessage(appointment),
    attachments,
  })
}

async function sendThankYouEmail(appointment) {
  return sendEmail({
    to: appointment.patientEmail,
    subject: 'Gracias por tu visita',
    text: buildThankYouMessage(appointment),
  })
}

function getCalendarClient() {
  const clientEmail = process.env.GOOGLE_CLIENT_EMAIL
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n')

  if (!clientEmail || !privateKey || !process.env.GOOGLE_CALENDAR_ID) {
    return null
  }

  return new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/calendar'],
  })
}

function minutesFromDuration(duration) {
  const minutes = Number.parseInt(duration, 10)
  return Number.isNaN(minutes) ? 60 : minutes
}

async function createCalendarEvent(appointment) {
  const auth = getCalendarClient()

  if (!auth) {
    return { status: 'skipped', reason: 'Google Calendar no configurado.' }
  }

  const startDate = new Date(`${appointment.date}T${appointment.time}:00`)
  const endDate = new Date(startDate)
  endDate.setMinutes(
    endDate.getMinutes() + minutesFromDuration(appointment.service.duration),
  )

  const calendar = google.calendar({ version: 'v3', auth })
  const response = await calendar.events.insert({
    calendarId: process.env.GOOGLE_CALENDAR_ID,
    requestBody: {
      summary: `${appointment.service.title} - ${appointment.patientName}`,
      description: [
        `Telefono: ${appointment.patientPhone}`,
        `Email: ${appointment.patientEmail || 'Sin email'}`,
        `Modalidad: ${appointment.modality}`,
        `Pago: ${appointment.paymentMethod}`,
        `Notas: ${appointment.notes || 'Sin notas'}`,
      ].join('\n'),
      start: {
        dateTime: startDate.toISOString(),
        timeZone: process.env.TIME_ZONE ?? 'America/Mexico_City',
      },
      end: {
        dateTime: endDate.toISOString(),
        timeZone: process.env.TIME_ZONE ?? 'America/Mexico_City',
      },
    },
  })

  return { status: 'created', eventId: response.data.id, htmlLink: response.data.htmlLink }
}

app.get('/api/health', (_request, response) => {
  response.json({ ok: true, service: 'nutri-pro-api' })
})

app.get('/api/services', (_request, response) => {
  response.json({ services })
})

app.get('/api/products', (_request, response) => {
  response.json({ products })
})

app.get('/api/schedule', async (_request, response, next) => {
  try {
    const schedule = await readJson(scheduleFile)
    response.json({ schedule })
  } catch (error) {
    next(error)
  }
})

app.put('/api/schedule', async (request, response, next) => {
  try {
    const slots = normalizeSlots(request.body.slots ?? [])

    if (slots.length === 0) {
      response.status(400).json({ error: 'Agrega al menos un horario valido.' })
      return
    }

    const schedule = {
      slots,
      updatedAt: new Date().toISOString(),
    }

    await writeJson(scheduleFile, schedule)
    response.json({ schedule })
  } catch (error) {
    next(error)
  }
})

app.get('/api/appointments', async (_request, response, next) => {
  try {
    const appointments = await readJson(appointmentsFile)
    response.json({ appointments: appointments.slice().reverse() })
  } catch (error) {
    next(error)
  }
})

app.post('/api/appointments', async (request, response, next) => {
  try {
    const schedule = await readJson(scheduleFile)
    const validationError = validateAppointment(request.body, schedule)

    if (validationError) {
      response.status(400).json({ error: validationError })
      return
    }

    const appointments = await readJson(appointmentsFile)
    const slotIsTaken = appointments.some(
      (appointment) =>
        appointment.date === request.body.date &&
        appointment.time === request.body.time &&
        appointment.status !== 'Cancelada',
    )

    if (slotIsTaken) {
      response.status(409).json({ error: 'Ese horario ya esta ocupado.' })
      return
    }

    const service = services.find((item) => item.id === request.body.serviceId)
    const appointment = {
      id: randomUUID(),
      patientName: String(request.body.patientName).trim(),
      patientPhone: String(request.body.patientPhone).replace(/\D/g, ''),
      patientEmail: String(request.body.patientEmail ?? '').trim(),
      notes: String(request.body.notes ?? '').trim(),
      measurements: buildMeasurements(request.body.measurements ?? request.body),
      service,
      serviceId: service.id,
      date: request.body.date,
      time: request.body.time,
      modality: request.body.modality,
      paymentMethod: request.body.paymentMethod,
      status: 'Confirmada',
      createdAt: new Date().toISOString(),
    }
    const history = getPatientHistory(appointments, appointment)
    const followUpPdf =
      appointment.serviceId === 'seguimiento'
        ? await buildFollowUpReportPdf({ appointment, history })
        : null
    const followUpPdfAttachment = followUpPdf
      ? [
          {
            filename: `seguimiento-${appointment.patientName.replace(/\s+/g, '-').toLowerCase()}.pdf`,
            content: followUpPdf,
            contentType: 'application/pdf',
          },
        ]
      : []

    const [whatsapp, email, whatsappReport, calendar] = await Promise.allSettled([
      sendWhatsappMessage({
        to: appointment.patientPhone,
        text: buildAppointmentMessage(appointment),
      }),
      sendConfirmationEmail(appointment, followUpPdfAttachment),
      followUpPdf
        ? sendWhatsappDocument({
            to: appointment.patientPhone,
            buffer: followUpPdf,
            filename: 'historial-nutricional.pdf',
            caption: 'Te compartimos tu reporte de seguimiento nutricional.',
          })
        : Promise.resolve({ status: 'skipped', reason: 'No aplica para este servicio.' }),
      createCalendarEvent(appointment),
    ])

    const integrations = {
      whatsapp: whatsapp.status === 'fulfilled' ? whatsapp.value : { status: 'failed' },
      email: email.status === 'fulfilled' ? email.value : { status: 'failed' },
      whatsappReport:
        whatsappReport.status === 'fulfilled' ? whatsappReport.value : { status: 'failed' },
      calendar: calendar.status === 'fulfilled' ? calendar.value : { status: 'failed' },
    }

    appointments.push({ ...appointment, integrations })
    await writeJson(appointmentsFile, appointments)

    response.status(201).json({ appointment: { ...appointment, integrations } })
  } catch (error) {
    next(error)
  }
})

app.get('/api/appointments/:id/follow-up-report', async (request, response, next) => {
  try {
    const appointments = await readJson(appointmentsFile)
    const appointment = appointments.find((item) => item.id === request.params.id)

    if (!appointment) {
      response.status(404).json({ error: 'Cita no encontrada.' })
      return
    }

    const history = getPatientHistory(appointments, appointment)
    const pdf = await buildFollowUpReportPdf({ appointment, history })

    response.setHeader('Content-Type', 'application/pdf')
    response.setHeader(
      'Content-Disposition',
      `attachment; filename="seguimiento-${appointment.id}.pdf"`,
    )
    response.send(pdf)
  } catch (error) {
    next(error)
  }
})

app.post('/api/appointments/:id/complete', async (request, response, next) => {
  try {
    const appointments = await readJson(appointmentsFile)
    const appointmentIndex = appointments.findIndex(
      (item) => item.id === request.params.id,
    )

    if (appointmentIndex === -1) {
      response.status(404).json({ error: 'Cita no encontrada.' })
      return
    }

    const currentAppointment = appointments[appointmentIndex]
    const measurements = buildMeasurements(request.body)
    const completedAppointment = {
      ...currentAppointment,
      status: 'Finalizada',
      completedAt: new Date().toISOString(),
      completionNotes: String(request.body.completionNotes ?? '').trim(),
      measurements: measurements ?? currentAppointment.measurements ?? null,
    }

    const [whatsapp, email] = await Promise.allSettled([
      sendWhatsappMessage({
        to: completedAppointment.patientPhone,
        text: buildThankYouMessage(completedAppointment),
      }),
      sendThankYouEmail(completedAppointment),
    ])

    completedAppointment.integrations = {
      ...(currentAppointment.integrations ?? {}),
      thankYouWhatsapp:
        whatsapp.status === 'fulfilled' ? whatsapp.value : { status: 'failed' },
      thankYouEmail: email.status === 'fulfilled' ? email.value : { status: 'failed' },
    }

    appointments[appointmentIndex] = completedAppointment
    await writeJson(appointmentsFile, appointments)

    response.json({ appointment: completedAppointment })
  } catch (error) {
    next(error)
  }
})

app.post('/api/orders', async (request, response, next) => {
  try {
    const items = Object.entries(request.body.items ?? {})
      .map(([productId, quantity]) => {
        const product = products.find((item) => item.id === productId)
        const numericQuantity = Number(quantity)

        if (!product || numericQuantity <= 0) {
          return null
        }

        return {
          productId,
          name: product.name,
          quantity: numericQuantity,
          price: product.price,
          subtotal: product.price * numericQuantity,
        }
      })
      .filter(Boolean)

    if (items.length === 0) {
      response.status(400).json({ error: 'Agrega al menos un producto.' })
      return
    }

    const order = {
      id: randomUUID(),
      items,
      total: items.reduce((sum, item) => sum + item.subtotal, 0),
      status: 'Pendiente de pago',
      createdAt: new Date().toISOString(),
    }

    const orders = await readJson(ordersFile)
    orders.push(order)
    await writeJson(ordersFile, orders)

    response.status(201).json({ order })
  } catch (error) {
    next(error)
  }
})

app.use((error, _request, response, _next) => {
  console.error(error)
  response.status(500).json({ error: 'Error interno del servidor.' })
})

await ensureDataFiles()

app.listen(port, () => {
  console.log(`Nutri Pro API lista en http://localhost:${port}`)
})
