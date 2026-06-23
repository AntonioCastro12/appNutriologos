import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import {
  CalendarCheck,
  Check,
  ChevronRight,
  Clock3,
  CreditCard,
  MessageCircle,
  Minus,
  Package,
  Plus,
  Salad,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Users,
  Video,
} from 'lucide-react'
import './App.css'

type Service = {
  id: string
  title: string
  subtitle: string
  duration: string
  price: number
  icon: typeof Stethoscope
}

type Product = {
  id: string
  name: string
  category: string
  price: number
  image: string
}

type Appointment = {
  id: string
  patientName: string
  service: Pick<Service, 'title' | 'duration' | 'price'>
  date: string
  time: string
  status: string
  paymentMethod?: PaymentMethod
  measurements?: Measurements | null
}

type PaymentMethod = 'Transferencia' | 'Efectivo'

type Measurements = {
  weightKg?: number | null
  bodyFatPct?: number | null
  waistCm?: number | null
}

type BookingPayload = {
  patientName: string
  patientPhone: string
  patientEmail: string
  notes: string
  paymentMethod: PaymentMethod
}

type FinishPayload = Measurements & {
  completionNotes: string
}

type RequestState = 'idle' | 'loading' | 'success' | 'error'

const apiBaseUrl = import.meta.env.VITE_API_URL ?? 'http://localhost:4000'
const today = new Date().toISOString().slice(0, 10)
const defaultSlots = ['09:00', '10:30', '12:00', '16:00', '18:30']

const services: Service[] = [
  {
    id: 'primera-consulta',
    title: 'Primera consulta',
    subtitle: 'Historia clinica, mediciones, objetivos y plan inicial.',
    duration: '60 min',
    price: 850,
    icon: Stethoscope,
  },
  {
    id: 'seguimiento',
    title: 'Seguimiento nutricional',
    subtitle: 'Ajustes de menu, progreso y adherencia semanal.',
    duration: '35 min',
    price: 520,
    icon: CalendarCheck,
  },
  {
    id: 'deportivo',
    title: 'Nutricion deportiva',
    subtitle: 'Plan por entrenamiento, carga y metas de composicion.',
    duration: '50 min',
    price: 720,
    icon: Sparkles,
  },
  {
    id: 'familia',
    title: 'Plan familiar',
    subtitle: 'Organizacion de compras, menus y habitos compartidos.',
    duration: '75 min',
    price: 1250,
    icon: Users,
  },
]

const products: Product[] = [
  {
    id: 'barritas-proteina',
    name: 'Barritas de proteina',
    category: 'Snack alto en proteina',
    price: 48,
    image:
      'https://images.unsplash.com/photo-1622484212110-0c65f49c8442?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'mix-nueces',
    name: 'Mix de nueces',
    category: 'Grasas saludables',
    price: 72,
    image:
      'https://images.unsplash.com/photo-1599599810769-bcde5a160d32?auto=format&fit=crop&w=700&q=80',
  },
  {
    id: 'granola',
    name: 'Granola sin azucar',
    category: 'Desayuno practico',
    price: 96,
    image:
      'https://images.unsplash.com/photo-1517093157656-b9eccef91cb1?auto=format&fit=crop&w=700&q=80',
  },
]

const sampleAppointments: Appointment[] = [
  {
    id: 'sample-1',
    patientName: 'Laura Medina',
    service: { title: 'Primera consulta', duration: '60 min', price: 850 },
    date: today,
    time: '09:00',
    status: 'Confirmada',
    paymentMethod: 'Transferencia',
  },
  {
    id: 'sample-2',
    patientName: 'Roberto Gil',
    service: { title: 'Seguimiento', duration: '35 min', price: 520 },
    date: today,
    time: '10:30',
    status: 'Recordatorio enviado',
    paymentMethod: 'Efectivo',
  },
]

function App() {
  const [availableSlots, setAvailableSlots] = useState(defaultSlots)
  const [scheduleDraft, setScheduleDraft] = useState(defaultSlots.join(', '))
  const [selectedServiceId, setSelectedServiceId] = useState(services[0].id)
  const [selectedSlot, setSelectedSlot] = useState(defaultSlots[2])
  const [selectedDate, setSelectedDate] = useState(today)
  const [modality, setModality] = useState<'Presencial' | 'En linea'>(
    'Presencial',
  )
  const [cart, setCart] = useState<Record<string, number>>({
    'barritas-proteina': 2,
  })
  const [appointments, setAppointments] =
    useState<Appointment[]>(sampleAppointments)
  const [bookingState, setBookingState] = useState<RequestState>('idle')
  const [bookingMessage, setBookingMessage] = useState('')
  const [scheduleState, setScheduleState] = useState<RequestState>('idle')
  const [scheduleMessage, setScheduleMessage] = useState('')
  const [finishState, setFinishState] = useState<
    Record<string, { state: RequestState; message: string }>
  >({})
  const [orderState, setOrderState] = useState<RequestState>('idle')
  const [orderMessage, setOrderMessage] = useState('')

  const selectedService = services.find(
    (service) => service.id === selectedServiceId,
  )!

  useEffect(() => {
    fetch(`${apiBaseUrl}/api/appointments`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('No se pudo cargar la agenda.')
        }

        return response.json()
      })
      .then((data: { appointments: Appointment[] }) => {
        if (data.appointments.length > 0) {
          setAppointments(data.appointments)
        }
      })
      .catch(() => {
        setAppointments(sampleAppointments)
      })

    fetch(`${apiBaseUrl}/api/schedule`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('No se pudieron cargar los horarios.')
        }

        return response.json()
      })
      .then((data: { schedule: { slots: string[] } }) => {
        if (data.schedule.slots.length > 0) {
          setAvailableSlots(data.schedule.slots)
          setScheduleDraft(data.schedule.slots.join(', '))
          setSelectedSlot((currentSlot) =>
            data.schedule.slots.includes(currentSlot)
              ? currentSlot
              : data.schedule.slots[0],
          )
        }
      })
      .catch(() => {
        setAvailableSlots(defaultSlots)
      })
  }, [])

  const cartTotal = useMemo(
    () =>
      products.reduce(
        (sum, product) => sum + product.price * (cart[product.id] ?? 0),
        0,
      ),
    [cart],
  )

  const cartCount = useMemo(
    () => Object.values(cart).reduce((sum, quantity) => sum + quantity, 0),
    [cart],
  )

  const updateCart = (productId: string, delta: number) => {
    setCart((currentCart) => {
      const nextQuantity = Math.max((currentCart[productId] ?? 0) + delta, 0)
      return {
        ...currentCart,
        [productId]: nextQuantity,
      }
    })
  }

  const createAppointment = async (payload: BookingPayload) => {
    setBookingState('loading')
    setBookingMessage('')

    try {
      const response = await fetch(`${apiBaseUrl}/api/appointments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          serviceId: selectedServiceId,
          date: selectedDate,
          time: selectedSlot,
          modality,
        }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error ?? 'No se pudo crear la cita.')
      }

      setAppointments((currentAppointments) => [
        data.appointment,
        ...currentAppointments.filter((item) => !item.id.startsWith('sample-')),
      ])
      setBookingState('success')
      setBookingMessage(
        'Cita registrada. El backend proceso WhatsApp, correo y Calendar.',
      )
    } catch (error) {
      setBookingState('error')
      setBookingMessage(
        error instanceof Error ? error.message : 'No se pudo crear la cita.',
      )
    }
  }

  const saveSchedule = async () => {
    setScheduleState('loading')
    setScheduleMessage('')

    const slots = scheduleDraft
      .split(/[\n,]+/)
      .map((slot) => slot.trim())
      .filter(Boolean)

    try {
      const response = await fetch(`${apiBaseUrl}/api/schedule`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ slots }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error ?? 'No se pudieron guardar los horarios.')
      }

      setAvailableSlots(data.schedule.slots)
      setScheduleDraft(data.schedule.slots.join(', '))
      setSelectedSlot((currentSlot) =>
        data.schedule.slots.includes(currentSlot)
          ? currentSlot
          : data.schedule.slots[0],
      )
      setScheduleState('success')
      setScheduleMessage('Horarios actualizados.')
    } catch (error) {
      setScheduleState('error')
      setScheduleMessage(
        error instanceof Error
          ? error.message
          : 'No se pudieron guardar los horarios.',
      )
    }
  }

  const finishAppointment = async (
    appointmentId: string,
    payload: FinishPayload,
  ) => {
    setFinishState((current) => ({
      ...current,
      [appointmentId]: { state: 'loading', message: '' },
    }))

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/appointments/${appointmentId}/complete`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      )
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error ?? 'No se pudo finalizar la cita.')
      }

      setAppointments((currentAppointments) =>
        currentAppointments.map((appointment) =>
          appointment.id === appointmentId ? data.appointment : appointment,
        ),
      )
      setFinishState((current) => ({
        ...current,
        [appointmentId]: {
          state: 'success',
          message: 'Cita finalizada y agradecimiento procesado.',
        },
      }))
    } catch (error) {
      setFinishState((current) => ({
        ...current,
        [appointmentId]: {
          state: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'No se pudo finalizar la cita.',
        },
      }))
    }
  }

  const createOrder = async () => {
    setOrderState('loading')
    setOrderMessage('')

    try {
      const response = await fetch(`${apiBaseUrl}/api/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ items: cart }),
      })
      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error ?? 'No se pudo crear el pedido.')
      }

      setOrderState('success')
      setOrderMessage(`Pedido ${data.order.id.slice(0, 8)} creado.`)
    } catch (error) {
      setOrderState('error')
      setOrderMessage(
        error instanceof Error ? error.message : 'No se pudo crear el pedido.',
      )
    }
  }

  return (
    <main>
      <header className="topbar" aria-label="Navegacion principal">
        <a className="brand" href="#inicio" aria-label="NutriCentro Vital">
          <span className="brand-mark">
            <Salad size={20} aria-hidden="true" />
          </span>
          <span>NutriCentro Vital</span>
        </a>

        <nav>
          <a href="#servicios">Servicios</a>
          <a href="#agenda">Agenda</a>
          <a href="#tienda">Tienda</a>
          <a href="#integraciones">Integraciones</a>
        </nav>

        <a className="icon-button" href="#tienda" aria-label="Ver carrito">
          <ShoppingBag size={20} aria-hidden="true" />
          <span>{cartCount}</span>
        </a>
      </header>

      <section className="hero-section" id="inicio">
        <div className="hero-content">
          <div className="hero-copy">
            <p className="eyebrow">Clinica nutricional + agenda automatizada</p>
            <h1>Nutricion profesional con citas, recordatorios y venta de snacks.</h1>
            <p className="hero-text">
              Una experiencia para pacientes que reserva en minutos y deja al
              nutriologo con menos mensajes manuales, mas orden y seguimiento.
            </p>
            <div className="hero-actions">
              <a className="primary-button" href="#agenda">
                <CalendarCheck size={18} aria-hidden="true" />
                Agendar cita
              </a>
              <a className="secondary-button" href="#servicios">
                Ver servicios
                <ChevronRight size={18} aria-hidden="true" />
              </a>
            </div>
          </div>

          <BookingPanel
            availableSlots={availableSlots}
            bookingMessage={bookingMessage}
            bookingState={bookingState}
            modality={modality}
            onSaveSchedule={saveSchedule}
            onScheduleDraftChange={setScheduleDraft}
            onSubmit={createAppointment}
            scheduleDraft={scheduleDraft}
            scheduleMessage={scheduleMessage}
            scheduleState={scheduleState}
            selectedDate={selectedDate}
            selectedService={selectedService}
            selectedServiceId={selectedServiceId}
            selectedSlot={selectedSlot}
            setModality={setModality}
            setSelectedDate={setSelectedDate}
            setSelectedServiceId={setSelectedServiceId}
            setSelectedSlot={setSelectedSlot}
          />
        </div>
      </section>

      <section className="metrics-band" aria-label="Resumen de operaciones">
        <div>
          <strong>{appointments.length}</strong>
          <span>citas en agenda</span>
        </div>
        <div>
          <strong>{availableSlots.length}</strong>
          <span>horarios disponibles</span>
        </div>
        <div>
          <strong>{cartCount}</strong>
          <span>productos en carrito</span>
        </div>
      </section>

      <section className="section-shell" id="servicios">
        <div className="section-heading">
          <p className="eyebrow">Servicios</p>
          <h2>Consultas listas para contratar y agendar.</h2>
        </div>

        <div className="services-grid">
          {services.map((service) => {
            const Icon = service.icon

            return (
              <button
                className={
                  service.id === selectedServiceId
                    ? 'service-card selected'
                    : 'service-card'
                }
                key={service.id}
                onClick={() => setSelectedServiceId(service.id)}
                type="button"
              >
                <span className="service-icon">
                  <Icon size={22} aria-hidden="true" />
                </span>
                <span>
                  <strong>{service.title}</strong>
                  <small>{service.subtitle}</small>
                </span>
                <span className="service-meta">
                  {service.duration} - ${service.price}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <section className="workflow-band" id="integraciones">
        <div className="section-heading">
          <p className="eyebrow">Automatizaciones</p>
          <h2>Flujo preparado para WhatsApp, correo y Google Calendar.</h2>
        </div>

        <div className="workflow-grid">
          <article>
            <span>
              <CalendarCheck size={22} aria-hidden="true" />
            </span>
            <h3>Reserva confirmada</h3>
            <p>
              El formulario crea una solicitud con servicio, fecha, hora,
              modalidad, pago y datos del paciente.
            </p>
          </article>
          <article>
            <span>
              <MessageCircle size={22} aria-hidden="true" />
            </span>
            <h3>Confirmacion automatica</h3>
            <p>
              El backend envia confirmacion por WhatsApp Business y por correo
              si las credenciales estan configuradas.
            </p>
          </article>
          <article>
            <span>
              <Clock3 size={22} aria-hidden="true" />
            </span>
            <h3>Evento en calendario</h3>
            <p>
              La cita queda sincronizada con Google Calendar y bloquea el
              horario para evitar dobles reservas.
            </p>
          </article>
        </div>

        <div className="integration-note">
          <ShieldCheck size={20} aria-hidden="true" />
          <p>
            Las credenciales viven en el servidor. Copia `.env.example` como
            `.env` para activar WhatsApp, correo SMTP y Calendar reales.
          </p>
        </div>
      </section>

      <section className="section-shell" id="agenda">
        <div className="agenda-layout">
          <div className="section-heading">
            <p className="eyebrow">Agenda</p>
            <h2>Vista operativa para el consultorio.</h2>
            <p>
              El equipo puede ver proximas citas, estado de confirmacion y el
              metodo de pago elegido por el paciente.
            </p>
          </div>

          <div className="appointments-list">
            {appointments.map((appointment) => (
              <AppointmentRow
                appointment={appointment}
                finishState={finishState[appointment.id]}
                key={appointment.id}
                onFinish={finishAppointment}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="shop-section" id="tienda">
        <div className="section-heading">
          <p className="eyebrow">Tienda</p>
          <h2>Snacks recomendados para complementar el plan.</h2>
        </div>

        <div className="shop-grid">
          {products.map((product) => (
            <article className="product-card" key={product.id}>
              <img src={product.image} alt={product.name} />
              <div>
                <span>{product.category}</span>
                <h3>{product.name}</h3>
                <p>${product.price} MXN</p>
              </div>
              <div className="quantity-controls" aria-label={product.name}>
                <button
                  aria-label={`Quitar ${product.name}`}
                  onClick={() => updateCart(product.id, -1)}
                  type="button"
                >
                  <Minus size={16} aria-hidden="true" />
                </button>
                <strong>{cart[product.id] ?? 0}</strong>
                <button
                  aria-label={`Agregar ${product.name}`}
                  onClick={() => updateCart(product.id, 1)}
                  type="button"
                >
                  <Plus size={16} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>

        <aside className="checkout-strip" aria-label="Resumen de compra">
          <span>
            <Package size={18} aria-hidden="true" />
            {cartCount} productos seleccionados
          </span>
          <strong>${cartTotal} MXN</strong>
          <button
            disabled={cartCount === 0 || orderState === 'loading'}
            onClick={createOrder}
            type="button"
          >
            <CreditCard size={18} aria-hidden="true" />
            {orderState === 'loading' ? 'Creando...' : 'Preparar pago'}
          </button>
          {orderMessage && (
            <p className={`status-message ${orderState}`}>{orderMessage}</p>
          )}
        </aside>
      </section>
    </main>
  )
}

type BookingPanelProps = {
  availableSlots: string[]
  bookingMessage: string
  bookingState: RequestState
  modality: 'Presencial' | 'En linea'
  onSaveSchedule: () => Promise<void>
  onScheduleDraftChange: (value: string) => void
  onSubmit: (payload: BookingPayload) => Promise<void>
  scheduleDraft: string
  scheduleMessage: string
  scheduleState: RequestState
  selectedDate: string
  selectedService: Service
  selectedServiceId: string
  selectedSlot: string
  setModality: (modality: 'Presencial' | 'En linea') => void
  setSelectedDate: (date: string) => void
  setSelectedServiceId: (serviceId: string) => void
  setSelectedSlot: (slot: string) => void
}

type AppointmentRowProps = {
  appointment: Appointment
  finishState?: { state: RequestState; message: string }
  onFinish: (appointmentId: string, payload: FinishPayload) => Promise<void>
}

function AppointmentRow({
  appointment,
  finishState,
  onFinish,
}: AppointmentRowProps) {
  const [weightKg, setWeightKg] = useState('')
  const [bodyFatPct, setBodyFatPct] = useState('')
  const [waistCm, setWaistCm] = useState('')
  const [completionNotes, setCompletionNotes] = useState('')
  const isFinished = appointment.status === 'Finalizada'

  const parseOptionalNumber = (value: string) =>
    value.trim() === '' ? null : Number(value)

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await onFinish(appointment.id, {
      weightKg: parseOptionalNumber(weightKg),
      bodyFatPct: parseOptionalNumber(bodyFatPct),
      waistCm: parseOptionalNumber(waistCm),
      completionNotes,
    })
  }

  return (
    <article className="appointment-row">
      <span className="time-pill">{appointment.time}</span>
      <span>
        <strong>{appointment.patientName}</strong>
        <small>
          {appointment.service.title} - {appointment.date}
          {appointment.paymentMethod ? ` - ${appointment.paymentMethod}` : ''}
        </small>
        {appointment.measurements && (
          <small>
            Peso: {appointment.measurements.weightKg ?? 's/r'} kg - Cintura:{' '}
            {appointment.measurements.waistCm ?? 's/r'} cm
          </small>
        )}
      </span>
      <em>{appointment.status}</em>

      {!isFinished && (
        <form className="appointment-actions" onSubmit={handleSubmit}>
          <label>
            Peso kg
            <input
              min="0"
              step="0.1"
              type="number"
              value={weightKg}
              onChange={(event) => setWeightKg(event.target.value)}
            />
          </label>
          <label>
            Grasa %
            <input
              min="0"
              step="0.1"
              type="number"
              value={bodyFatPct}
              onChange={(event) => setBodyFatPct(event.target.value)}
            />
          </label>
          <label>
            Cintura cm
            <input
              min="0"
              step="0.1"
              type="number"
              value={waistCm}
              onChange={(event) => setWaistCm(event.target.value)}
            />
          </label>
          <label>
            Nota final
            <input
              type="text"
              value={completionNotes}
              onChange={(event) => setCompletionNotes(event.target.value)}
            />
          </label>
          <button
            className="finish-button"
            disabled={finishState?.state === 'loading'}
            type="submit"
          >
            <Check size={16} aria-hidden="true" />
            {finishState?.state === 'loading' ? 'Finalizando...' : 'Finalizar'}
          </button>
          {finishState?.message && (
            <p className={`status-message ${finishState.state}`}>
              {finishState.message}
            </p>
          )}
        </form>
      )}
    </article>
  )
}

function BookingPanel({
  availableSlots,
  bookingMessage,
  bookingState,
  modality,
  onSaveSchedule,
  onScheduleDraftChange,
  onSubmit,
  scheduleDraft,
  scheduleMessage,
  scheduleState,
  selectedDate,
  selectedService,
  selectedServiceId,
  selectedSlot,
  setModality,
  setSelectedDate,
  setSelectedServiceId,
  setSelectedSlot,
}: BookingPanelProps) {
  const [patientName, setPatientName] = useState('')
  const [patientPhone, setPatientPhone] = useState('')
  const [patientEmail, setPatientEmail] = useState('')
  const [paymentMethod, setPaymentMethod] =
    useState<PaymentMethod>('Transferencia')
  const [notes, setNotes] = useState('')

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    await onSubmit({
      patientName,
      patientPhone,
      patientEmail,
      paymentMethod,
      notes,
    })
  }

  return (
    <form className="booking-panel" aria-label="Reservar cita" onSubmit={handleSubmit}>
      <div className="panel-title">
        <span>
          <CalendarCheck size={20} aria-hidden="true" />
        </span>
        <div>
          <h2>Reserva rapida</h2>
          <p>Selecciona servicio, fecha, pago y canal.</p>
        </div>
      </div>

      <label>
        Nombre del paciente
        <input
          autoComplete="name"
          required
          type="text"
          value={patientName}
          onChange={(event) => setPatientName(event.target.value)}
        />
      </label>

      <div className="two-columns">
        <label>
          WhatsApp
          <input
            autoComplete="tel"
            inputMode="tel"
            placeholder="525512345678"
            required
            type="tel"
            value={patientPhone}
            onChange={(event) => setPatientPhone(event.target.value)}
          />
        </label>

        <label>
          Email
          <input
            autoComplete="email"
            required
            type="email"
            value={patientEmail}
            onChange={(event) => setPatientEmail(event.target.value)}
          />
        </label>
      </div>

      <label>
        Servicio
        <select
          value={selectedServiceId}
          onChange={(event) => setSelectedServiceId(event.target.value)}
        >
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.title}
            </option>
          ))}
        </select>
      </label>

      <div className="two-columns">
        <label>
          Fecha
          <input
            min={today}
            type="date"
            value={selectedDate}
            onChange={(event) => setSelectedDate(event.target.value)}
          />
        </label>

        <label>
          Modalidad
          <select
            value={modality}
            onChange={(event) =>
              setModality(event.target.value as 'Presencial' | 'En linea')
            }
          >
            <option>Presencial</option>
            <option>En linea</option>
          </select>
        </label>
      </div>

      <label>
        Forma de pago
        <select
          value={paymentMethod}
          onChange={(event) =>
            setPaymentMethod(event.target.value as PaymentMethod)
          }
        >
          <option>Transferencia</option>
          <option>Efectivo</option>
        </select>
      </label>

      <fieldset>
        <legend>Horarios disponibles</legend>
        <div className="slot-grid">
          {availableSlots.map((slot) => (
            <button
              className={slot === selectedSlot ? 'slot selected' : 'slot'}
              key={slot}
              onClick={() => setSelectedSlot(slot)}
              type="button"
            >
              {slot}
            </button>
          ))}
        </div>
      </fieldset>

      <label>
        Notas
        <textarea
          rows={3}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </label>

      <div className="booking-summary">
        <span>
          <Check size={18} aria-hidden="true" />
          {selectedService.duration} - {paymentMethod}
        </span>
        <strong>${selectedService.price} MXN</strong>
      </div>

      <button
        className="whatsapp-button"
        disabled={bookingState === 'loading'}
        type="submit"
      >
        <MessageCircle size={18} aria-hidden="true" />
        {bookingState === 'loading' ? 'Registrando...' : 'Confirmar cita'}
      </button>

      <div className="calendar-button automation-caption">
        <Video size={18} aria-hidden="true" />
        WhatsApp + correo + Calendar desde backend
      </div>

      {bookingMessage && (
        <p className={`status-message ${bookingState}`}>{bookingMessage}</p>
      )}

      <section className="schedule-editor" aria-label="Editar horarios">
        <div>
          <h3>Editar horarios</h3>
          <p>Separa horarios con coma o salto de linea. Ejemplo: 09:00, 10:30.</p>
        </div>
        <textarea
          rows={3}
          value={scheduleDraft}
          onChange={(event) => onScheduleDraftChange(event.target.value)}
        />
        <button
          className="schedule-button"
          disabled={scheduleState === 'loading'}
          onClick={onSaveSchedule}
          type="button"
        >
          <Clock3 size={18} aria-hidden="true" />
          {scheduleState === 'loading' ? 'Guardando...' : 'Guardar horarios'}
        </button>
        {scheduleMessage && (
          <p className={`status-message ${scheduleState}`}>{scheduleMessage}</p>
        )}
      </section>
    </form>
  )
}

export default App



