import { useEffect, useMemo, useState } from 'react';
import {
  OPENING_HOURS, SLOT_STEP_MIN, BOOKING_DAYS_AHEAD, SECTORS,
} from './config/business.js';
import {
  loadState, saveState, resetState, todayISO, addDaysISO, minutesOf, hhmmOf,
  fmtDateLong, fmtDateShort, uid, STATUSES, BLOCKING_STATUSES,
} from './lib/store.js';

// ---------- Lógica de disponibilidad ----------
function overlaps(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}

function freeSlots(state, dateISO, service, professionalId) {
  const dow = new Date(`${dateISO}T12:00:00`).getDay();
  const ranges = OPENING_HOURS[dow];
  if (!ranges || !service) return [];
  const now = new Date();
  const isToday = dateISO === todayISO();
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const slots = [];
  for (const [open, close] of ranges) {
    for (let start = minutesOf(open); start + service.duration <= minutesOf(close); start += SLOT_STEP_MIN) {
      const end = start + service.duration;
      if (isToday && start <= nowMin + 30) continue; // mínimo 30 min de antelación
      const busy = state.appointments.some((a) =>
        a.date === dateISO && a.professionalId === professionalId &&
        BLOCKING_STATUSES.includes(a.status) &&
        overlaps(start, end, minutesOf(a.time), minutesOf(a.time) + a.duration));
      const blocked = state.blocks.some((b) =>
        b.date === dateISO && (b.professionalId === 'all' || b.professionalId === professionalId) &&
        overlaps(start, end, minutesOf(b.from), minutesOf(b.to)));
      if (!busy && !blocked) slots.push(hhmmOf(start));
    }
  }
  return slots;
}

const serviceOf = (state, id) => state.services.find((s) => s.id === id);
const proOf = (state, id) => state.professionals.find((p) => p.id === id);

// ---------- Componente principal ----------
export default function App() {
  const [state, setState] = useState(loadState);
  const [view, setView] = useState('cliente'); // cliente | negocio
  const [toast, setToast] = useState('');

  useEffect(() => { saveState(state); }, [state]);
  useEffect(() => {
    document.title = `${state.settings.name} — Reserva tu cita`;
    document.documentElement.style.setProperty('--brand', state.settings.color);
  }, [state.settings]);

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 3500); };
  const sector = SECTORS[state.settings.sector] || SECTORS.otro;

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-inner">
          <div className="brand">
            <span className="brand-badge">{sector.emoji}</span>
            <div>
              <h1>{state.settings.name}</h1>
              <p>{state.settings.slogan}</p>
              <p className="hero-meta">📍 {state.settings.address} · 📞 {state.settings.phone}</p>
            </div>
          </div>
          <nav className="view-switch" aria-label="Cambiar vista">
            <button className={view === 'cliente' ? 'on' : ''} onClick={() => setView('cliente')}>
              Reservar cita
            </button>
            <button className={view === 'negocio' ? 'on' : ''} onClick={() => setView('negocio')}>
              Vista negocio
            </button>
          </nav>
        </div>
      </header>

      <main className="wrap">
        {view === 'cliente'
          ? <ClientView state={state} setState={setState} showToast={showToast} />
          : <AdminView state={state} setState={setState} showToast={showToast} />}
      </main>

      <footer className="footer">
        <span>ReservaLocal · Demo local: los datos se guardan solo en este navegador.</span>
        <button className="link" onClick={() => { setState(resetState()); showToast('Datos de ejemplo restablecidos'); }}>
          Restablecer demo
        </button>
      </footer>
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

// ---------- Vista cliente ----------
function ClientView({ state, setState, showToast }) {
  const services = state.services.filter((s) => s.active);
  const pros = state.professionals.filter((p) => p.active);
  const [serviceId, setServiceId] = useState(services[0]?.id || '');
  const [proId, setProId] = useState('any');
  const [date, setDate] = useState(todayISO());
  const [time, setTime] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [note, setNote] = useState('');
  const [confirmed, setConfirmed] = useState(null);
  const [lookupPhone, setLookupPhone] = useState('');

  const service = serviceOf(state, serviceId);
  const days = useMemo(
    () => Array.from({ length: BOOKING_DAYS_AHEAD }, (_, i) => addDaysISO(todayISO(), i)),
    [],
  );

  // Huecos libres: si «cualquiera», une los de todos y recuerda quién puede atender
  const slotOptions = useMemo(() => {
    if (!service) return [];
    if (proId !== 'any') {
      return freeSlots(state, date, service, proId).map((t) => ({ time: t, proId }));
    }
    const byTime = new Map();
    for (const p of pros) {
      for (const t of freeSlots(state, date, service, p.id)) {
        if (!byTime.has(t)) byTime.set(t, { time: t, proId: p.id });
      }
    }
    return [...byTime.values()].sort((a, b) => a.time.localeCompare(b.time));
  }, [state, date, service, proId, pros]);

  const myAppointments = state.appointments
    .filter((a) => state.myAppointmentIds.includes(a.id) && a.status !== 'cancelada')
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));
  const foundByPhone = lookupPhone.replace(/\D/g, '').length >= 9
    ? state.appointments.filter((a) =>
        a.phone.replace(/\D/g, '') === lookupPhone.replace(/\D/g, '') &&
        a.status !== 'cancelada' && a.date >= todayISO())
    : [];

  function book(e) {
    e.preventDefault();
    const chosen = slotOptions.find((s) => s.time === time);
    if (!service || !chosen) { showToast('Elige primero un hueco libre'); return; }
    if (name.trim().length < 2) { showToast('Escribe tu nombre'); return; }
    if (phone.replace(/\D/g, '').length < 9) { showToast('Escribe un teléfono válido de 9 cifras'); return; }
    const appt = {
      id: uid(), date, time, duration: service.duration, serviceId,
      professionalId: chosen.proId, client: name.trim(), phone: phone.trim(),
      note: note.trim(), status: 'pendiente', createdAt: new Date().toISOString(),
    };
    setState((s) => ({
      ...s,
      appointments: [...s.appointments, appt],
      myAppointmentIds: [...s.myAppointmentIds, appt.id],
    }));
    setConfirmed(appt);
    setTime(''); setNote('');
  }

  function cancel(id) {
    setState((s) => ({
      ...s,
      appointments: s.appointments.map((a) => (a.id === id ? { ...a, status: 'cancelada' } : a)),
    }));
    showToast('Cita cancelada. El hueco queda libre.');
  }

  if (confirmed) {
    const svc = serviceOf(state, confirmed.serviceId);
    const pro = proOf(state, confirmed.professionalId);
    return (
      <section className="card confirm">
        <div className="confirm-icon">✅</div>
        <h2>¡Cita reservada, {confirmed.client.split(' ')[0]}!</h2>
        <p className="confirm-detail">
          <strong>{svc?.name}</strong> con <strong>{pro?.name}</strong><br />
          {fmtDateLong(confirmed.date)} a las {confirmed.time} ({confirmed.duration} min)
        </p>
        <p className="muted">
          Tu cita queda <strong>pendiente de confirmación</strong> por el negocio.
          Te avisaremos en el {confirmed.phone}. Si no puedes venir, cancélala
          desde «Mis citas» para liberar el hueco.
        </p>
        <button className="btn" onClick={() => setConfirmed(null)}>Hacer otra reserva</button>
      </section>
    );
  }

  return (
    <>
      <section className="card">
        <h2><span className="step">1</span> Elige servicio</h2>
        <div className="grid services">
          {services.map((s) => (
            <button key={s.id} type="button"
              className={`option ${serviceId === s.id ? 'on' : ''}`}
              onClick={() => { setServiceId(s.id); setTime(''); }}>
              <strong>{s.name}</strong>
              <span>{s.desc}</span>
              <span className="price">{s.price} € · {s.duration} min</span>
            </button>
          ))}
        </div>

        <h2><span className="step">2</span> Profesional</h2>
        <div className="chips">
          <button type="button" className={`chip ${proId === 'any' ? 'on' : ''}`}
            onClick={() => { setProId('any'); setTime(''); }}>Cualquiera</button>
          {pros.map((p) => (
            <button key={p.id} type="button" className={`chip ${proId === p.id ? 'on' : ''}`}
              onClick={() => { setProId(p.id); setTime(''); }}>
              <i className="dot" style={{ background: p.color }} />{p.name} · {p.role}
            </button>
          ))}
        </div>

        <h2><span className="step">3</span> Día y hora</h2>
        <div className="days" role="listbox" aria-label="Día de la cita">
          {days.map((d) => {
            const closed = !OPENING_HOURS[new Date(`${d}T12:00:00`).getDay()];
            return (
              <button key={d} type="button" disabled={closed}
                className={`day ${date === d ? 'on' : ''}`}
                onClick={() => { setDate(d); setTime(''); }}>
                <span>{new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { weekday: 'short' })}</span>
                <strong>{new Date(`${d}T12:00:00`).getDate()}</strong>
                <span>{closed ? 'cerrado' : new Date(`${d}T12:00:00`).toLocaleDateString('es-ES', { month: 'short' })}</span>
              </button>
            );
          })}
        </div>
        {slotOptions.length === 0 ? (
          <p className="muted empty">No quedan huecos este día para ese servicio. Prueba otro día u otro profesional.</p>
        ) : (
          <div className="slots">
            {slotOptions.map((s) => (
              <button key={s.time} type="button" className={`slot ${time === s.time ? 'on' : ''}`}
                onClick={() => setTime(s.time)}>{s.time}</button>
            ))}
          </div>
        )}

        <h2><span className="step">4</span> Tus datos</h2>
        <form onSubmit={book} className="form">
          <label>Nombre
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" autoComplete="name" />
          </label>
          <label>Teléfono móvil
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="612 345 678" inputMode="tel" autoComplete="tel" />
          </label>
          <label className="full">Nota para el negocio (opcional)
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ej.: prefiero entrar puntual, alergia a…" />
          </label>
          <button className="btn big full" type="submit" disabled={!time}>
            {time && service
              ? `Reservar ${service.name} · ${fmtDateShort(date)} ${time} · ${service.price} €`
              : 'Elige un hueco para reservar'}
          </button>
        </form>
      </section>

      <section className="card">
        <h2>Mis citas</h2>
        {myAppointments.length === 0 && foundByPhone.length === 0 && (
          <p className="muted">Aún no tienes citas desde este navegador. Si reservaste desde otro, búscalas con tu teléfono:</p>
        )}
        <div className="form inline">
          <label>Buscar por teléfono
            <input value={lookupPhone} onChange={(e) => setLookupPhone(e.target.value)} placeholder="612 345 678" inputMode="tel" />
          </label>
        </div>
        <AppointmentList state={state} items={[...myAppointments, ...foundByPhone.filter((a) => !myAppointments.some((m) => m.id === a.id))]}
          onCancel={cancel} />
      </section>
    </>
  );
}

function AppointmentList({ state, items, onCancel, onStatus }) {
  if (items.length === 0) return null;
  return (
    <ul className="appt-list">
      {items.map((a) => {
        const svc = serviceOf(state, a.serviceId);
        const pro = proOf(state, a.professionalId);
        return (
          <li key={a.id} className="appt">
            <div className="appt-when">
              <strong>{a.time}</strong>
              <span>{fmtDateShort(a.date)}</span>
            </div>
            <div className="appt-main">
              <strong>{svc?.name || 'Servicio'}</strong> · {a.client}
              <span className="muted"> con {pro?.name} · {a.duration} min · {a.phone}{a.note ? ` · “${a.note}”` : ''}</span>
            </div>
            <span className={`status ${STATUSES[a.status].cls}`}>{STATUSES[a.status].label}</span>
            {onStatus && (
              <select value={a.status} aria-label="Cambiar estado"
                onChange={(e) => onStatus(a.id, e.target.value)}>
                {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
              </select>
            )}
            {onCancel && ['pendiente', 'confirmada'].includes(a.status) && (
              <button type="button" className="btn ghost danger" onClick={() => onCancel(a.id)}>Cancelar</button>
            )}
          </li>
        );
      })}
    </ul>
  );
}

// ---------- Vista negocio ----------
function AdminView({ state, setState, showToast }) {
  const [tab, setTab] = useState('agenda');
  const [day, setDay] = useState(todayISO());
  const [range, setRange] = useState('dia'); // dia | semana

  const weekStart = useMemo(() => {
    const d = new Date(`${todayISO()}T12:00:00`);
    const shift = (d.getDay() + 6) % 7; // lunes = 0
    return addDaysISO(todayISO(), -shift);
  }, []);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDaysISO(weekStart, i));
  const weekAppts = state.appointments.filter((a) => weekDays.includes(a.date));
  const activeWeek = weekAppts.filter((a) => BLOCKING_STATUSES.includes(a.status));
  const cancellations = weekAppts.filter((a) => a.status === 'cancelada' || a.status === 'no_presentado').length;
  const revenue = activeWeek.reduce((sum, a) => sum + (serviceOf(state, a.serviceId)?.price || 0), 0);
  const openMinutes = weekDays.reduce((sum, d) => {
    const ranges = OPENING_HOURS[new Date(`${d}T12:00:00`).getDay()] || [];
    return sum + ranges.reduce((s, [o, c]) => s + minutesOf(c) - minutesOf(o), 0);
  }, 0) * Math.max(1, state.professionals.filter((p) => p.active).length);
  const bookedMinutes = activeWeek.reduce((sum, a) => sum + a.duration, 0);
  const occupancy = openMinutes ? Math.min(100, Math.round((bookedMinutes / openMinutes) * 100)) : 0;
  const pending = state.appointments.filter((a) => a.status === 'pendiente' && a.date >= todayISO()).length;

  const visible = state.appointments
    .filter((a) => (range === 'dia' ? a.date === day : weekDays.includes(a.date)))
    .sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`));

  const setStatus = (id, status) =>
    setState((s) => ({ ...s, appointments: s.appointments.map((a) => (a.id === id ? { ...a, status } : a)) }));

  return (
    <>
      <section className="stats">
        <div className="stat"><strong>{activeWeek.length}</strong><span>citas esta semana</span></div>
        <div className="stat"><strong>{occupancy}%</strong><span>ocupación semanal</span></div>
        <div className="stat"><strong>{revenue} €</strong><span>ingresos previstos semana</span></div>
        <div className="stat"><strong>{cancellations}</strong><span>cancelaciones / no presentados</span></div>
        <div className="stat warn"><strong>{pending}</strong><span>pendientes de confirmar</span></div>
      </section>

      <nav className="tabs" aria-label="Secciones del negocio">
        {[['agenda', 'Agenda'], ['bloqueos', 'Bloquear huecos'], ['servicios', 'Servicios'],
          ['equipo', 'Equipo'], ['ajustes', 'Ajustes del negocio']].map(([k, label]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>
        ))}
      </nav>

      {tab === 'agenda' && (
        <section className="card">
          <div className="agenda-head">
            <div className="chips">
              <button className={`chip ${range === 'dia' ? 'on' : ''}`} onClick={() => setRange('dia')}>Día</button>
              <button className={`chip ${range === 'semana' ? 'on' : ''}`} onClick={() => setRange('semana')}>Semana</button>
            </div>
            {range === 'dia' && (
              <div className="day-nav">
                <button className="btn ghost" onClick={() => setDay(addDaysISO(day, -1))}>←</button>
                <strong>{fmtDateLong(day)}</strong>
                <button className="btn ghost" onClick={() => setDay(addDaysISO(day, 1))}>→</button>
                <button className="btn ghost" onClick={() => setDay(todayISO())}>Hoy</button>
              </div>
            )}
          </div>
          {visible.length === 0
            ? <p className="muted empty">Sin citas en este periodo.</p>
            : <AppointmentList state={state} items={visible} onStatus={setStatus} />}
          <p className="muted small">Cambia el estado de cada cita con el desplegable: pendiente → confirmada → completada, o cancelada / no presentado.</p>
        </section>
      )}

      {tab === 'bloqueos' && <BlocksAdmin state={state} setState={setState} showToast={showToast} />}
      {tab === 'servicios' && <ServicesAdmin state={state} setState={setState} showToast={showToast} />}
      {tab === 'equipo' && <TeamAdmin state={state} setState={setState} showToast={showToast} />}
      {tab === 'ajustes' && <SettingsAdmin state={state} setState={setState} showToast={showToast} />}
    </>
  );
}

function BlocksAdmin({ state, setState, showToast }) {
  const [date, setDate] = useState(todayISO());
  const [from, setFrom] = useState('13:00');
  const [to, setTo] = useState('14:00');
  const [proId, setProId] = useState('all');
  const [reason, setReason] = useState('');
  const upcoming = state.blocks.filter((b) => b.date >= todayISO())
    .sort((a, b) => `${a.date}${a.from}`.localeCompare(`${b.date}${b.from}`));

  function add(e) {
    e.preventDefault();
    if (minutesOf(to) <= minutesOf(from)) { showToast('La hora de fin debe ser posterior a la de inicio'); return; }
    setState((s) => ({ ...s, blocks: [...s.blocks, { id: uid(), date, from, to, professionalId: proId, reason: reason.trim() }] }));
    setReason(''); showToast('Hueco bloqueado: ya no se puede reservar');
  }

  return (
    <section className="card">
      <h2>Bloquear huecos</h2>
      <p className="muted">Vacaciones, formación, asuntos propios… El cliente no verá esos huecos como libres.</p>
      <form className="form" onSubmit={add}>
        <label>Día<input type="date" value={date} min={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
        <label>Desde<input type="time" value={from} step="1800" onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Hasta<input type="time" value={to} step="1800" onChange={(e) => setTo(e.target.value)} /></label>
        <label>Profesional
          <select value={proId} onChange={(e) => setProId(e.target.value)}>
            <option value="all">Todo el negocio</option>
            {state.professionals.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </label>
        <label className="full">Motivo (interno)
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ej.: vacaciones" />
        </label>
        <button className="btn full" type="submit">Bloquear hueco</button>
      </form>
      <ul className="simple-list">
        {upcoming.map((b) => (
          <li key={b.id}>
            <span><strong>{fmtDateShort(b.date)}</strong> {b.from}–{b.to} · {b.professionalId === 'all' ? 'Todo el negocio' : proOf(state, b.professionalId)?.name}{b.reason ? ` · ${b.reason}` : ''}</span>
            <button className="btn ghost danger" onClick={() => setState((s) => ({ ...s, blocks: s.blocks.filter((x) => x.id !== b.id) }))}>
              Quitar
            </button>
          </li>
        ))}
        {upcoming.length === 0 && <li className="muted">Sin bloqueos próximos.</li>}
      </ul>
    </section>
  );
}

function ServicesAdmin({ state, setState, showToast }) {
  const [form, setForm] = useState({ name: '', duration: 30, price: 20, desc: '' });
  const update = (id, patch) =>
    setState((s) => ({ ...s, services: s.services.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  function add(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setState((s) => ({ ...s, services: [...s.services, { id: uid(), ...form, name: form.name.trim(), active: true }] }));
    setForm({ name: '', duration: 30, price: 20, desc: '' });
    showToast('Servicio añadido');
  }

  return (
    <section className="card">
      <h2>Servicios</h2>
      <ul className="simple-list editable">
        {state.services.map((s) => (
          <li key={s.id} className={s.active ? '' : 'inactive'}>
            <input value={s.name} aria-label="Nombre del servicio" onChange={(e) => update(s.id, { name: e.target.value })} />
            <label className="mini">min
              <input type="number" min="5" step="5" value={s.duration} onChange={(e) => update(s.id, { duration: Number(e.target.value) || 30 })} />
            </label>
            <label className="mini">€
              <input type="number" min="0" value={s.price} onChange={(e) => update(s.id, { price: Number(e.target.value) || 0 })} />
            </label>
            <button className="btn ghost" onClick={() => update(s.id, { active: !s.active })}>
              {s.active ? 'Ocultar' : 'Mostrar'}
            </button>
          </li>
        ))}
      </ul>
      <form className="form" onSubmit={add}>
        <label>Servicio nuevo<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Ej.: Revisión y puesta a punto" /></label>
        <label>Duración (min)<input type="number" min="5" step="5" value={form.duration} onChange={(e) => setForm({ ...form, duration: Number(e.target.value) || 30 })} /></label>
        <label>Precio (€)<input type="number" min="0" value={form.price} onChange={(e) => setForm({ ...form, price: Number(e.target.value) || 0 })} /></label>
        <label>Descripción<input value={form.desc} onChange={(e) => setForm({ ...form, desc: e.target.value })} placeholder="Qué incluye" /></label>
        <button className="btn full" type="submit">Añadir servicio</button>
      </form>
    </section>
  );
}

function TeamAdmin({ state, setState, showToast }) {
  const [form, setForm] = useState({ name: '', role: '', color: '#0f766e' });
  const update = (id, patch) =>
    setState((s) => ({ ...s, professionals: s.professionals.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  function add(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setState((s) => ({ ...s, professionals: [...s.professionals, { id: uid(), ...form, name: form.name.trim(), active: true }] }));
    setForm({ name: '', role: '', color: '#0f766e' });
    showToast('Profesional añadido');
  }

  return (
    <section className="card">
      <h2>Equipo</h2>
      <ul className="simple-list editable">
        {state.professionals.map((p) => (
          <li key={p.id} className={p.active ? '' : 'inactive'}>
            <i className="dot big" style={{ background: p.color }} />
            <input value={p.name} aria-label="Nombre" onChange={(e) => update(p.id, { name: e.target.value })} />
            <input value={p.role} aria-label="Puesto" onChange={(e) => update(p.id, { role: e.target.value })} />
            <button className="btn ghost" onClick={() => update(p.id, { active: !p.active })}>
              {p.active ? 'Ocultar' : 'Mostrar'}
            </button>
          </li>
        ))}
      </ul>
      <form className="form" onSubmit={add}>
        <label>Nombre<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Nombre y apellido" /></label>
        <label>Puesto<input value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} placeholder="Ej.: Fisioterapeuta" /></label>
        <label>Color<input type="color" value={form.color} onChange={(e) => setForm({ ...form, color: e.target.value })} /></label>
        <button className="btn full" type="submit">Añadir profesional</button>
      </form>
    </section>
  );
}

function SettingsAdmin({ state, setState, showToast }) {
  const s = state.settings;
  const set = (patch) => setState((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  return (
    <section className="card">
      <h2>Ajustes del negocio</h2>
      <p className="muted">Así se personaliza ReservaLocal para cada cliente: nombre, sector y color de marca. Los cambios se ven al instante en la vista de reserva.</p>
      <div className="form">
        <label>Nombre del negocio<input value={s.name} onChange={(e) => set({ name: e.target.value })} /></label>
        <label>Sector
          <select value={s.sector} onChange={(e) => set({ sector: e.target.value, color: SECTORS[e.target.value].color })}>
            {Object.entries(SECTORS).map(([k, v]) => <option key={k} value={k}>{v.emoji} {v.label}</option>)}
          </select>
        </label>
        <label className="full">Eslogan<input value={s.slogan} onChange={(e) => set({ slogan: e.target.value })} /></label>
        <label>Color principal<input type="color" value={s.color} onChange={(e) => set({ color: e.target.value })} /></label>
        <label>Teléfono<input value={s.phone} onChange={(e) => set({ phone: e.target.value })} /></label>
        <label className="full">Dirección<input value={s.address} onChange={(e) => set({ address: e.target.value })} /></label>
      </div>
      <button className="btn" onClick={() => showToast('Ajustes guardados en este navegador')}>Guardar ajustes</button>
      <p className="muted small">En un despliegue para un cliente, estos valores se fijan con variables de entorno (ver .env.example) para que la marca salga ya puesta.</p>
    </section>
  );
}
