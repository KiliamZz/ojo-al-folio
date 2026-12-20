// Ojo al Folio — flujo completo: subir → correo → pagar (Wompi) → analizar → informe.
import { pintar, esc } from './informe.js';
import { EJEMPLO } from './ejemplo.js';

const CFG = window.OAF || {};
const PARAMS = new URLSearchParams(location.search);
const DEMO = PARAMS.has('demo');
const PRECIO = CFG.PRECIO || 29900;
const MAX_PAG = 40;
const PDFJS = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/';
const $ = (s, r = document) => r.querySelector(s);
const plata = (n) => '$' + Number(n).toLocaleString('es-CO');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

const S = {
  paso: 'origen', origen: null, paginas: [], procesando: false, nota: null,
  correo: '', acepto: false, tx: '', trabajo: '', reintento: false, error: null,
};

// ---------------------------------------------------------------- Píxel de Meta
function pixel() {
  if (!CFG.PIXEL_ID || DEMO) return;
  /* eslint-disable */
  !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  /* eslint-enable */
  fbq('init', CFG.PIXEL_ID);
  fbq('track', 'PageView');
}
const evento = (nombre, datos) => { try { if (window.fbq) fbq('track', nombre, datos || {}); } catch (e) { /* nada */ } };

// ---------------------------------------------------------------- Avisos
let tAviso;
function aviso(txt) {
  const a = $('#aviso');
  a.textContent = txt;
  a.classList.add('ver');
  clearTimeout(tAviso);
  tAviso = setTimeout(() => a.classList.remove('ver'), 3800);
}

// ---------------------------------------------------------------- Memoria local (solo en el navegador de la persona)
const idb = {
  abrir: () => new Promise((res, rej) => {
    const r = indexedDB.open('ojoalfolio', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('k');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  }),
  async op(modo, fn) {
    const db = await this.abrir();
    return new Promise((res, rej) => {
      const t = db.transaction('k', modo), req = fn(t.objectStore('k'));
      t.oncomplete = () => res(req && req.result);
      t.onerror = () => rej(t.error);
    });
  },
  poner(k, v) { return this.op('readwrite', (s) => s.put(v, k)).catch(() => null); },
  leer(k) { return this.op('readonly', (s) => s.get(k)).catch(() => null); },
  borrar(k) { return this.op('readwrite', (s) => s.delete(k)).catch(() => null); },
};

// ---------------------------------------------------------------- Servidor
async function api(accion, datos = {}) {
  if (DEMO) return demoApi(accion);
  if (!CFG.API_URL) return { ok: false, error: 'sin_servidor' };
  const r = await fetch(CFG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ accion, ...datos }),
  });
  return r.json();
}

let demoT = 0;
async function demoApi(accion) {
  await espera(600);
  if (accion === 'firmar') return { ok: true, ref: 'OAF-DEMO', centavos: PRECIO * 100, firma: 'demo', pub: 'demo' };
  if (accion === 'analizar') { demoT = Date.now(); return { ok: true, trabajo: 'demo', paginas: S.paginas.length }; }
  if (accion === 'estado') {
    if (Date.now() - demoT < 9000) return { ok: true, estado: 'trabajando' };
    return { ok: true, estado: 'listo', informe: { ...EJEMPLO, generado: 'demostración' } };
  }
  return { ok: false };
}

// ---------------------------------------------------------------- Leer el PDF (todas las páginas)
let pdfjsMod;
async function pdfjs() {
  if (!pdfjsMod) {
    pdfjsMod = await import(PDFJS + 'pdf.min.mjs');
    pdfjsMod.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.min.mjs';
  }
  return pdfjsMod;
}

function textoDePagina(tc) {
  const items = tc.items.filter((i) => i.str && i.str.trim());
  items.sort((a, b) => (b.transform[5] - a.transform[5]) || (a.transform[4] - b.transform[4]));
  const lineas = [];
  let y = null, linea = [];
  for (const it of items) {
    const yy = it.transform[5];
    if (y !== null && Math.abs(yy - y) > 3) { lineas.push(linea.join(' ')); linea = []; }
    linea.push(it.str.trim());
    y = yy;
  }
  if (linea.length) lineas.push(linea.join(' '));
  return lineas.join('\n');
}

async function leerPdf(file) {
  const lib = await pdfjs();
  let doc;
  try {
    doc = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  } catch (e) {
    if (e && e.name === 'PasswordException') throw new Error('El PDF tiene clave. Descárgalo de nuevo sin clave o súbelo en fotos.');
    throw new Error('No pudimos abrir ese PDF. Prueba descargarlo otra vez o súbelo en fotos.');
  }
  if (doc.numPages > MAX_PAG) throw new Error(`El PDF tiene ${doc.numPages} páginas. El máximo es ${MAX_PAG}.`);
  S.paginas = [];
  for (let i = 1; i <= doc.numPages; i++) {
    S.paginas.push({ img: '', texto: '', cargando: true });
  }
  vista();
  for (let i = 1; i <= doc.numPages; i++) {
    const pag = await doc.getPage(i);
    const base = pag.getViewport({ scale: 1 });
    const escala = Math.min(3, Math.max(1.4, 1700 / base.width));
    const vp = pag.getViewport({ scale: escala });
    const cv = document.createElement('canvas');
    cv.width = Math.round(vp.width); cv.height = Math.round(vp.height);
    const cx = cv.getContext('2d');
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    await pag.render({ canvasContext: cx, viewport: vp }).promise;
    const texto = textoDePagina(await pag.getTextContent());
    S.paginas[i - 1] = { img: cv.toDataURL('image/jpeg', 0.84), texto };
    vista();
  }
  await doc.destroy();
}

// ---------------------------------------------------------------- Leer fotos
async function leerFoto(file) {
  let fuente;
  try { fuente = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch (e) {
    fuente = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error('formato'));
      im.src = URL.createObjectURL(file);
    }).catch(() => null);
  }
  if (!fuente) throw new Error(`No pudimos abrir "${file.name}". Usa fotos JPG o PNG.`);
  const w = fuente.width, h = fuente.height, max = 2200;
  const k = Math.min(1, max / Math.max(w, h));
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * k); cv.height = Math.round(h * k);
  const cx = cv.getContext('2d');
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
  cx.drawImage(fuente, 0, 0, cv.width, cv.height);
  if (fuente.close) fuente.close();
  return { img: cv.toDataURL('image/jpeg', 0.86), texto: '' };
}

async function agregarFotos(files) {
  const lista = [...files].filter((f) => /^image\//.test(f.type) || /\.(jpe?g|png|webp|heic|heif)$/i.test(f.name));
  if (!lista.length) return aviso('Elige fotos del certificado.');
  if (S.paginas.length + lista.length > MAX_PAG) return aviso(`Máximo ${MAX_PAG} páginas.`);
  S.origen = 'fotos';
  S.procesando = true;
  const inicio = S.paginas.length;
  lista.forEach(() => S.paginas.push({ img: '', texto: '', cargando: true }));
  S.paso = 'paginas';
  vista();
  for (let i = 0; i < lista.length; i++) {
    try { S.paginas[inicio + i] = await leerFoto(lista[i]); }
    catch (e) { S.paginas[inicio + i] = null; aviso(e.message); }
    vista();
  }
  S.paginas = S.paginas.filter(Boolean);
  S.procesando = false;
  S.nota = S.paginas.length ? { tipo: 'ok', txt: `${S.paginas.length} foto${S.paginas.length > 1 ? 's' : ''}. Revisa que estén en orden y que se lea todo.` } : null;
  if (!S.paginas.length) S.paso = 'origen';
  vista();
}

async function elegirPdf(file) {
  if (!file) return;
  if (file.size > 60 * 1024 * 1024) return aviso('El PDF pesa demasiado (máximo 60 MB).');
  S.origen = 'pdf';
  S.procesando = true;
  S.nota = null;
  S.paso = 'paginas';
  vista();
  try {
    await leerPdf(file);
    const todo = S.paginas.map((p) => p.texto).join('\n');
    if (!todo.trim()) S.nota = { tipo: 'ok', txt: `${S.paginas.length} página${S.paginas.length > 1 ? 's' : ''}. Es un PDF escaneado: lo leeremos como imagen, página por página.` };
    else if (/CERTIFICADO DE TRADICI|MATR[IÍ]CULA INMOBILIARIA|FOLIO DE MATR/i.test(todo)) S.nota = { tipo: 'ok', txt: `Certificado de libertad detectado: ${S.paginas.length} página${S.paginas.length > 1 ? 's' : ''}. Las leeremos todas.` };
    else S.nota = { tipo: 'ojo', txt: 'Este PDF no parece un certificado de libertad (certificado de tradición y libertad). Revisa que sea el archivo correcto antes de pagar.' };
  } catch (e) {
    S.paginas = [];
    S.paso = 'origen';
    aviso(e.message);
  }
  S.procesando = false;
  vista();
}

// ---------------------------------------------------------------- Vistas del flujo
const FASES = ['Pago confirmado', 'Enviando las páginas', 'Leyendo cada parte del certificado', 'Armando tu informe'];
const DATOS_VIVOS = [
  'Siguiendo la cadena de dueños desde la primera anotación…',
  'Revisando si hay embargos o demandas vigentes…',
  'Comprobando qué hipotecas ya se cancelaron…',
  'Buscando falsa tradición y limitaciones al dominio…',
  'Sumando los porcentajes de cada dueño…',
  'Contando las anotaciones para no dejar ninguna por fuera…',
  'Preparando las preguntas para el vendedor…',
];

function abrirFlujo(paso) {
  S.paso = paso || (S.paginas.length ? 'paginas' : 'origen');
  $('#flujo').hidden = false;
  document.body.style.overflow = 'hidden';
  if (!history.state || !history.state.flujo) history.pushState({ flujo: 1 }, '');
  vista();
}
function cerrarFlujo(desdeHistoria) {
  $('#flujo').hidden = true;
  document.body.style.overflow = '';
  if (!desdeHistoria && history.state && history.state.flujo) history.back();
}

function vista() {
  const c = $('#flujo-cuerpo');
  const etapa = { origen: 0, paginas: 0, datos: 1, analizando: 2, error: 2 }[S.paso] ?? 0;
  document.querySelectorAll('.progreso i').forEach((i, n) => i.classList.toggle('on', n <= etapa));
  $('[data-act="atras"]').style.visibility = ['paginas', 'datos'].includes(S.paso) ? 'visible' : 'hidden';
  c.innerHTML = ({ origen: vOrigen, paginas: vPaginas, datos: vDatos, analizando: vAnalizando, error: vError }[S.paso] || vOrigen)();
  if (S.paso === 'datos') { const i = $('#correo'); if (i && !S.correo) setTimeout(() => i.focus(), 50); }
  if (S.paso === 'origen') prepararSoltar();
}

function vOrigen() {
  return `<h2 id="flujo-titulo">${S.reintento ? 'Sube de nuevo el certificado' : 'Sube tu certificado'}</h2>
  <p class="sub">El certificado de tradición y libertad completo, con todas sus páginas.</p>
  ${S.reintento ? '<div class="estado-archivo ok"><svg><use href="#i-check"/></svg><span>Tu pago sigue activo: este segundo intento no tiene costo.</span></div>' : ''}
  <div class="opciones">
    <button class="opcion" data-act="elegir-pdf"><span class="ic"><svg><use href="#i-pdf"/></svg></span>Tengo el PDF<span>El que descargaste en línea</span></button>
    <button class="opcion" data-act="elegir-fotos"><span class="ic"><svg><use href="#i-camara"/></svg></span>Tengo fotos<span>Una foto por cada página</span></button>
  </div>
  <div class="soltar" id="soltar">O arrastra aquí el PDF o las fotos</div>
  <div class="consejo"><b>¿No lo tienes?</b> Se compra en línea en la página de certificados de la Superintendencia de Notariado y Registro con el número de matrícula inmobiliaria. El vendedor te lo puede dar.</div>
  <div class="consejo"><b>Si son fotos:</b> una por página, completa, derecha y con buena luz. Sin dedos ni sombras encima del texto.</div>`;
}

function vPaginas() {
  const listas = S.paginas.filter((p) => !p.cargando).length;
  const fotos = S.origen === 'fotos';
  const pags = S.paginas.map((p, i) => `<div class="pag ${p.cargando ? 'cargando' : ''}">
      ${p.img ? `<img src="${p.img}" alt="Página ${i + 1}">` : ''}
      <span class="num">${i + 1}</span>
      ${fotos && !S.procesando ? `<div class="ctrl">
        <button data-act="quitar" data-i="${i}" aria-label="Quitar página ${i + 1}"><svg><use href="#i-x"/></svg></button>
        ${i > 0 ? `<button data-act="subir" data-i="${i}" aria-label="Mover antes"><svg><use href="#i-arriba"/></svg></button>` : ''}
        ${i < S.paginas.length - 1 ? `<button data-act="bajar" data-i="${i}" aria-label="Mover después"><svg><use href="#i-abajo"/></svg></button>` : ''}
      </div>` : ''}
    </div>`).join('');
  const agregar = fotos && !S.procesando && S.paginas.length < MAX_PAG ? `<button class="pag agregar" data-act="elegir-fotos"><span><svg><use href="#i-mas"/></svg>Agregar página</span></button>` : '';
  const nota = S.nota ? `<div class="estado-archivo ${S.nota.tipo}"><svg><use href="#${S.nota.tipo === 'ok' ? 'i-check' : 'i-ojo'}"/></svg><span>${esc(S.nota.txt)}</span></div>` : '';
  return `<h2 id="flujo-titulo">${S.procesando ? `Preparando páginas… ${listas} de ${S.paginas.length}` : 'Revisa las páginas'}</h2>
    <p class="sub">${fotos ? 'Deben estar todas y en orden, de la primera a la última.' : 'Estas son todas las páginas del PDF. Las leeremos completas.'}</p>
    ${nota}
    <div class="paginas">${pags}${agregar}</div>
    <button class="btn lima grande ancho" data-act="continuar" ${S.procesando || !S.paginas.length ? 'disabled' : ''}>Continuar <svg><use href="#i-flecha"/></svg></button>
    <button class="btn borde ancho" data-act="cambiar">${fotos ? 'Empezar de nuevo' : 'Cambiar archivo'}</button>`;
}

function vDatos() {
  const n = S.paginas.length;
  const sinServidor = !DEMO && !CFG.API_URL;
  return `<h2 id="flujo-titulo">¿A dónde te enviamos el informe?</h2>
    <p class="sub">Lo verás en pantalla apenas esté listo. El correo es tu copia de respaldo.</p>
    <div class="campo">
      <label for="correo">Tu correo</label>
      <input type="email" id="correo" inputmode="email" autocomplete="email" placeholder="nombre@correo.com" value="${esc(S.correo)}">
      <small id="pista-correo"></small>
    </div>
    <label class="casilla"><input type="checkbox" id="acepto" ${S.acepto ? 'checked' : ''}>
      <span>Acepto los <a href="terminos.html" target="_blank" rel="noopener">términos</a> y autorizo el tratamiento de mis datos según la Ley 1581 de 2012. El certificado se usa solo para este informe y no se guarda.</span></label>
    ${S.reintento ? `<button class="btn lima grande ancho" data-act="analizar-otra-vez">Analizar de nuevo · sin costo</button>` : `
    <div class="resumen-pago">
      <div><span>Revisión del certificado</span><span>${n} página${n > 1 ? 's' : ''}</span></div>
      <div class="total"><span>Total</span><span>${plata(PRECIO)}</span></div>
    </div>
    ${S.error ? `<div class="error">${esc(S.error)}</div>` : ''}
    <button class="btn lima grande ancho" data-act="pagar" ${sinServidor ? 'disabled' : ''}>${sinServidor ? 'Estamos activando los pagos' : `Pagar ${plata(PRECIO)}`}</button>
    <p class="seguro"><svg><use href="#i-candado"/></svg> Pago seguro con Wompi: Nequi, PSE, tarjeta o Bancolombia</p>
    ${DEMO ? '<p class="seguro">Modo demostración: no se cobra nada.</p>' : ''}`}`;
}

let tFrases, tBarra, inicioAnalisis = 0;
function vAnalizando() {
  const f = S.fase || 0;
  const primera = S.paginas[0] && S.paginas[0].img;
  return `<h2 id="flujo-titulo" class="centro">Estamos leyendo tu certificado</h2>
    <div class="escaner">${primera ? `<img id="escaneo" src="${primera}" alt="">` : ''}<span class="pagnum" id="pagnum">${S.paginas.length ? `Página 1 de ${S.paginas.length}` : 'Leyendo…'}</span></div>
    <div class="barra-carga"><i id="barra"></i></div>
    <div class="fases">${FASES.map((t, i) => `<div class="fase ${i < f ? 'hecha' : i === f ? 'activa' : ''}"><i><svg><use href="#i-check"/></svg></i>${t}</div>`).join('')}</div>
    <p class="dato-vivo" id="dato-vivo">${S.espera || DATOS_VIVOS[0]}</p>
    <div class="consejo">Tarda entre 1 y 4 minutos. Si cierras esta página, igual te llega a <b>${esc(S.correo || 'tu correo')}</b>.</div>`;
}

function vError() {
  const e = S.error || {};
  return `<h2 id="flujo-titulo">${esc(e.titulo || 'Algo salió mal')}</h2>
    <div class="error">${esc(e.txt || 'Intenta de nuevo en un momento.')}</div>
    ${e.boton ? `<button class="btn lima grande ancho" data-act="${e.accion}">${esc(e.boton)}</button>` : ''}
    <button class="btn borde ancho" data-act="cerrar">Cerrar</button>
    ${S.tx ? `<p class="seguro">Código de tu pago: ${esc(S.tx)}</p>` : ''}`;
}

function animarAnalisis() {
  clearInterval(tFrases); clearInterval(tBarra);
  let k = 0, p = 0;
  tFrases = setInterval(() => {
    k++;
    const d = $('#dato-vivo');
    if (d && !S.espera) d.textContent = DATOS_VIVOS[k % DATOS_VIVOS.length];
    const im = $('#escaneo'), pn = $('#pagnum');
    if (im && S.paginas.length > 1) {
      p = (p + 1) % S.paginas.length;
      if (S.paginas[p] && S.paginas[p].img) { im.src = S.paginas[p].img; if (pn) pn.textContent = `Página ${p + 1} de ${S.paginas.length}`; }
    }
  }, 2600);
  // Barra estimada: se acerca al 95 % según el tamaño; la completa el resultado real.
  const total = 45000 + Math.max(1, S.paginas.length || 6) * 12000;
  tBarra = setInterval(() => {
    const b = $('#barra');
    if (!b) return;
    const x = 1 - Math.exp(-(Date.now() - inicioAnalisis) / total * 2.2);
    b.style.width = Math.min(95, 5 + x * 90) + '%';
  }, 500);
}
function pararAnimacion() { clearInterval(tFrases); clearInterval(tBarra); }

function fase(n, espera) {
  S.fase = n; S.espera = espera || '';
  if (S.paso !== 'analizando') return;
  document.querySelectorAll('.fase').forEach((el, i) => { el.className = 'fase ' + (i < n ? 'hecha' : i === n ? 'activa' : ''); });
  const d = $('#dato-vivo');
  if (d && espera) d.textContent = espera;
}

function errorFlujo(titulo, txt, boton, accion) {
  pararAnimacion();
  S.error = { titulo, txt, boton, accion };
  S.paso = 'error';
  if ($('#flujo').hidden) abrirFlujo('error'); else vista();
}

// ---------------------------------------------------------------- Pago
function validarDatos() {
  const correo = ($('#correo') || {}).value?.trim().toLowerCase() || '';
  S.correo = correo;
  S.acepto = !!($('#acepto') || {}).checked;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(correo)) { aviso('Escribe un correo válido.'); $('#correo')?.focus(); return false; }
  if (!S.acepto) { aviso('Debes aceptar los términos para continuar.'); return false; }
  return true;
}

function pistaCorreo(v) {
  const m = /@([^@\s]+)$/.exec(v || '');
  if (!m) return '';
  const arreglos = { 'gmial.com': 'gmail.com', 'gmal.com': 'gmail.com', 'gmail.co': 'gmail.com', 'gmai.com': 'gmail.com', 'gmail.con': 'gmail.com', 'hotmial.com': 'hotmail.com', 'hotmal.com': 'hotmail.com', 'hotmail.co': 'hotmail.com', 'hotmail.con': 'hotmail.com', 'outlok.com': 'outlook.com', 'yahoo.con': 'yahoo.com', 'yaho.com': 'yahoo.com' };
  const bien = arreglos[m[1].toLowerCase()];
  return bien ? v.replace(/@[^@]+$/, '@' + bien) : '';
}

function cargarWompi() {
  if (window.WidgetCheckout) return Promise.resolve();
  return new Promise((res, rej) => {
    const s = document.createElement('script');
    s.src = 'https://checkout.wompi.co/widget.js';
    s.onload = res;
    s.onerror = () => rej(new Error('wompi'));
    document.head.appendChild(s);
  });
}

async function pagar() {
  if (!validarDatos()) return;
  S.error = null;
  const btn = $('[data-act="pagar"]');
  if (btn) { btn.disabled = true; btn.textContent = 'Abriendo el pago…'; }
  try {
    const f = await api('firmar');
    if (!f.ok) throw new Error(f.error === 'sin_servidor' || f.error === 'pagos_sin_configurar' ? 'Estamos activando los pagos. Intenta más tarde.' : 'No pudimos preparar el pago.');
    await idb.poner('pendiente', { paginas: S.paginas, origen: S.origen, correo: S.correo, acepto: S.acepto, ref: f.ref, t: Date.now() });
    evento('InitiateCheckout', { value: PRECIO, currency: 'COP', num_items: 1 });
    if (DEMO) return pagoTerminado({ id: 'DEMO-' + Date.now(), status: 'APPROVED' });
    await cargarWompi();
    const vuelta = location.origin + location.pathname + '?pago=1';
    const checkout = new window.WidgetCheckout({
      currency: 'COP', amountInCents: f.centavos, reference: f.ref, publicKey: f.pub,
      signature: { integrity: f.firma }, redirectUrl: vuelta, customerData: { email: S.correo },
    });
    // La ventana de Wompi necesita que la página pueda desplazarse (en pantallas bajas no se ve el botón de pagar).
    document.body.style.overflow = '';
    checkout.open((resultado) => {
      if (!$('#flujo').hidden) document.body.style.overflow = 'hidden';
      pagoTerminado(resultado && resultado.transaction);
    });
  } catch (e) {
    S.error = e.message === 'wompi' ? 'No cargó la pasarela de pago. Revisa tu conexión e intenta otra vez.' : e.message;
    vista();
    return;
  }
  if (btn) { btn.disabled = false; btn.textContent = `Pagar ${plata(PRECIO)}`; }
}

function pagoTerminado(t) {
  if (!t || !t.id) return; // cerró la ventana sin pagar
  if (t.status === 'DECLINED' || t.status === 'ERROR' || t.status === 'VOIDED') {
    S.error = t.status === 'DECLINED' ? 'El pago fue rechazado. Puedes intentar con otro medio de pago.' : 'El pago no se completó. Intenta de nuevo.';
    S.paso = 'datos';
    vista();
    return;
  }
  S.tx = t.id;
  sessionStorage.setItem('oaf.tx', S.tx);
  analizar();
}

// ---------------------------------------------------------------- Análisis
async function analizar() {
  S.paso = 'analizando';
  S.error = null;
  inicioAnalisis = Date.now();
  if ($('#flujo').hidden) abrirFlujo('analizando'); else vista();
  animarAnalisis();
  fase(1);
  if (!S.paginas.length) {
    const p = await idb.leer('pendiente');
    if (p && p.paginas) Object.assign(S, { paginas: p.paginas, origen: p.origen, correo: p.correo, acepto: p.acepto });
    vista(); animarAnalisis(); fase(1);
  }
  if (!S.paginas.length) return errorFlujo('Sube de nuevo el certificado', 'Tu pago quedó registrado, pero este navegador ya no tiene las páginas. Súbelas otra vez: no tendrás que pagar de nuevo.', 'Subir el certificado', 'reintentar');

  const cuerpo = {
    tx: S.tx, correo: S.correo, acepto: S.acepto, origen: S.origen,
    paginas: S.paginas.map((p) => ({ img: p.img, texto: p.texto || '' })),
  };
  const inicio = Date.now();
  let r;
  for (;;) {
    try { r = await api('analizar', cuerpo); }
    catch (e) { r = { ok: false, error: 'red' }; }
    if (r.ok) break;
    if (r.error === 'pago_pendiente' && Date.now() - inicio < 20 * 60 * 1000) {
      fase(0, 'Esperando que tu banco confirme el pago…');
      await espera(5000);
      continue;
    }
    if (r.error === 'red' && Date.now() - inicio < 60000) { await espera(4000); continue; }
    return errorAnalisis(r);
  }
  if (!sessionStorage.getItem('oaf.compra.' + S.tx)) {
    sessionStorage.setItem('oaf.compra.' + S.tx, '1');
    if (!S.reintento) evento('Purchase', { value: PRECIO, currency: 'COP' });
  }
  S.trabajo = r.trabajo;
  localStorage.setItem('oaf.trabajo', JSON.stringify({ tx: S.tx, trabajo: S.trabajo, correo: S.correo, t: Date.now() }));
  fase(2);
  esperarInforme();
}

function errorAnalisis(r) {
  const e = r.error;
  if (e === 'pago_no_aprobado') return errorFlujo('El pago no fue aprobado', 'Wompi no aprobó el pago, así que no hicimos ningún cobro. Puedes intentar con otro medio.', 'Intentar el pago otra vez', 'volver-pago');
  if (e === 'pago_ya_usado') return errorFlujo('Este pago ya se usó', 'Cada pago incluye un informe (y una segunda subida si faltaban páginas). Para otro certificado, haz un pago nuevo.', 'Revisar otro certificado', 'otro');
  if (e === 'demasiadas_paginas' || e === 'archivo_muy_grande') return errorFlujo('El archivo es muy grande', 'Sube máximo 40 páginas. Tu pago sigue activo.', 'Subir de nuevo', 'reintentar');
  return errorFlujo('No pudimos empezar el análisis', 'Tu pago está a salvo. Intenta otra vez en un momento; no se cobra de nuevo.', 'Intentar de nuevo', 'reanudar');
}

async function esperarInforme() {
  const inicio = Date.now();
  let fallos = 0;
  for (;;) {
    await espera(5000);
    let r;
    try { r = await api('estado', { tx: S.tx, trabajo: S.trabajo }); fallos = 0; }
    catch (e) { if (++fallos > 12) return errorFlujo('Se perdió la conexión', `Tu informe se sigue haciendo y te llegará a ${S.correo || 'tu correo'}. También puedes reintentar aquí.`, 'Reintentar', 'esperar'); continue; }
    if (r.ok && r.estado === 'trabajando') {
      if (Date.now() - inicio > 60000) fase(3);
      if (Date.now() - inicio > 15 * 60 * 1000) return errorFlujo('Está tardando más de lo normal', `Te llegará a ${S.correo || 'tu correo'} apenas termine.`, 'Seguir esperando', 'esperar');
      continue;
    }
    if (r.ok && r.estado === 'listo') return listo(r.informe);
    if (r.estado === 'error') {
      localStorage.removeItem('oaf.trabajo');
      return errorFlujo('No pudimos terminar el análisis', 'Tu pago está a salvo y no se cobra de nuevo. Dale a "Intentar de nuevo".', 'Intentar de nuevo', 'reanudar');
    }
    return errorFlujo('No encontramos tu análisis', 'Si ya te llegó el informe al correo, todo está bien. Si no, intenta de nuevo con el mismo pago.', 'Intentar de nuevo', 'reanudar');
  }
}

async function listo(inf) {
  pararAnimacion();
  const b = $('#barra'); if (b) b.style.width = '100%';
  localStorage.removeItem('oaf.trabajo');
  await idb.borrar('pendiente');
  sessionStorage.setItem('oaf.informe', JSON.stringify(inf));
  S.reintento = false;
  mostrarInforme(inf);
}

function mostrarInforme(inf) {
  $('#flujo').hidden = true;
  document.body.style.overflow = '';
  $('#venta').hidden = true;
  $('#resultado').hidden = false;
  $('#informe').innerHTML = pintar(inf);
  history.replaceState(null, '', location.pathname + '#informe');
  window.scrollTo(0, 0);
  document.title = 'Tu informe · Ojo al Folio';
}

// ---------------------------------------------------------------- Arrastrar y soltar
function prepararSoltar() {
  const z = $('#soltar');
  if (!z) return;
  if (matchMedia('(pointer: coarse)').matches) { z.hidden = true; return; }
  z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('encima'); });
  z.addEventListener('dragleave', () => z.classList.remove('encima'));
  z.addEventListener('drop', (e) => {
    e.preventDefault(); z.classList.remove('encima');
    const fs = [...e.dataTransfer.files];
    const pdf = fs.find((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name));
    if (pdf) elegirPdf(pdf); else agregarFotos(fs);
  });
}

// ---------------------------------------------------------------- Acciones
const ACCIONES = {
  'empezar': () => { evento('ViewContent', { content_name: 'Subir certificado' }); abrirFlujo(); },
  'cerrar': () => { if (S.paso === 'analizando') aviso('Tu informe sigue en proceso y te llegará al correo.'); pararAnimacion(); cerrarFlujo(); },
  'atras': () => { S.paso = S.paso === 'datos' ? 'paginas' : 'origen'; vista(); },
  'elegir-pdf': () => $('#archivo-pdf').click(),
  'elegir-fotos': () => $('#archivo-fotos').click(),
  'quitar': (el) => { S.paginas.splice(+el.dataset.i, 1); if (!S.paginas.length) { S.paso = 'origen'; S.nota = null; } vista(); },
  'subir': (el) => { const i = +el.dataset.i; [S.paginas[i - 1], S.paginas[i]] = [S.paginas[i], S.paginas[i - 1]]; vista(); },
  'bajar': (el) => { const i = +el.dataset.i; [S.paginas[i + 1], S.paginas[i]] = [S.paginas[i], S.paginas[i + 1]]; vista(); },
  'cambiar': () => { S.paginas = []; S.nota = null; S.paso = 'origen'; vista(); },
  'continuar': () => { if (S.paginas.length) { S.paso = 'datos'; vista(); } },
  'pagar': () => pagar(),
  'analizar-otra-vez': () => { if (validarDatos()) analizar(); },
  'volver-pago': () => { S.error = null; S.tx = ''; S.paso = 'datos'; vista(); },
  'reanudar': () => analizar(),
  'esperar': () => { S.paso = 'analizando'; vista(); animarAnalisis(); fase(2); esperarInforme(); },
  'reintentar': () => {
    S.reintento = true; S.paginas = []; S.nota = null; S.error = null;
    S.tx = S.tx || sessionStorage.getItem('oaf.tx') || '';
    $('#resultado').hidden = true; $('#venta').hidden = false;
    abrirFlujo('origen');
  },
  'otro': () => { sessionStorage.removeItem('oaf.informe'); sessionStorage.removeItem('oaf.tx'); location.href = location.pathname; },
  'imprimir': () => {
    document.querySelectorAll('[data-extra]').forEach((x) => { x.hidden = false; });
    window.print();
  },
  'ver-historia': (el) => { document.querySelectorAll('[data-extra]').forEach((x) => { x.hidden = false; }); el.remove(); },
  'ver-ejemplo': () => { $('.ejemplo-marco').classList.add('abierto'); },
};

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const fn = ACCIONES[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'correo') {
    const p = pistaCorreo(e.target.value.trim());
    const pista = $('#pista-correo');
    if (pista) pista.innerHTML = p ? `¿Quisiste decir <a href="#" data-act="usar-pista" data-v="${esc(p)}">${esc(p)}</a>?` : '';
  }
});
ACCIONES['usar-pista'] = (el) => { const i = $('#correo'); i.value = el.dataset.v; $('#pista-correo').textContent = ''; };

$('#archivo-pdf').addEventListener('change', (e) => { const f = e.target.files[0]; e.target.value = ''; elegirPdf(f); });
$('#archivo-fotos').addEventListener('change', (e) => { const fs = [...e.target.files]; e.target.value = ''; agregarFotos(fs); });
window.addEventListener('popstate', () => { if (!$('#flujo').hidden) { pararAnimacion(); cerrarFlujo(true); } });
$('#flujo').addEventListener('click', (e) => { if (e.target.id === 'flujo' && S.paso !== 'analizando') cerrarFlujo(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#flujo').hidden && S.paso !== 'analizando') cerrarFlujo(); });

// ---------------------------------------------------------------- Arranque
async function arrancar() {
  pixel();
  $('#ejemplo-informe').innerHTML = pintar(EJEMPLO, { ejemplo: true });

  // Volvió de Wompi (algunos medios de pago redirigen)
  const idWompi = PARAMS.get('id');
  if (idWompi) {
    history.replaceState(null, '', location.pathname);
    const p = await idb.leer('pendiente');
    if (p) Object.assign(S, { paginas: p.paginas || [], origen: p.origen, correo: p.correo, acepto: p.acepto });
    S.tx = idWompi;
    sessionStorage.setItem('oaf.tx', S.tx);
    return analizar();
  }
  // Ya tenía un informe abierto en esta pestaña
  const guardado = sessionStorage.getItem('oaf.informe');
  if (location.hash === '#informe' && guardado) {
    S.tx = sessionStorage.getItem('oaf.tx') || '';
    return mostrarInforme(JSON.parse(guardado));
  }
  // Tenía un análisis en curso y recargó la página
  try {
    const t = JSON.parse(localStorage.getItem('oaf.trabajo') || 'null');
    if (t && Date.now() - t.t < 3 * 3600 * 1000) {
      Object.assign(S, { tx: t.tx, trabajo: t.trabajo, correo: t.correo });
      const p = await idb.leer('pendiente');
      if (p && p.paginas) S.paginas = p.paginas;
      S.paso = 'analizando';
      inicioAnalisis = t.t;
      abrirFlujo('analizando');
      animarAnalisis();
      fase(2);
      return esperarInforme();
    }
    localStorage.removeItem('oaf.trabajo');
  } catch (e) { localStorage.removeItem('oaf.trabajo'); }
  if (location.hash === '#empezar') abrirFlujo();
}
arrancar();
