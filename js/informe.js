// Convierte el JSON del análisis en el informe que ve la persona.
// Todo texto que viene del modelo pasa por esc(): nunca se inserta HTML crudo.

export const esc = (s) => String(s ?? '').replace(/ %/g, '\u00a0%').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const NIVEL = {
  verde: { txt: 'Riesgo bajo', luz: 'v' },
  amarillo: { txt: 'Riesgo medio · hay cosas por resolver', luz: 'a' },
  rojo: { txt: 'Riesgo alto', luz: 'r' },
  gris: { txt: 'Sin veredicto', luz: '' },
};

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
export function fecha(f) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(f || '');
  return m ? `${+m[3]} ${MESES[+m[2] - 1]} ${m[1]}` : esc(f || '');
}
const ic = (id) => `<svg><use href="#${id}"/></svg>`;
const lista = (arr, cls) => (arr && arr.length) ? `<ul class="${cls}">${arr.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ul>` : '';
const tarjeta = (titulo, cuerpo, cuenta) => cuerpo ? `<section class="inf-tarjeta"><h3>${titulo}${cuenta != null ? ` <span class="cuenta">${cuenta}</span>` : ''}</h3>${cuerpo}</section>` : '';
const iniciales = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

export function pintar(inf, { ejemplo = false } = {}) {
  const v = inf.veredicto || {}, L = inf.lectura || {}, C = inf.certificado || {}, I = inf.inmueble || {};
  const n = NIVEL[v.semaforo] || NIVEL.gris;
  let h = '';

  // 1. Veredicto
  h += `<section class="veredicto ${esc(v.semaforo || 'gris')}">
    <div class="semaforo" aria-hidden="true"><span class="r ${n.luz === 'r' ? 'on' : ''}"></span><span class="a ${n.luz === 'a' ? 'on' : ''}"></span><span class="v ${n.luz === 'v' ? 'on' : ''}"></span></div>
    <div>
      <p class="nivel">${n.txt}</p>
      <p class="titular">${esc(v.titular)}</p>
      <p class="resumen">${esc(v.resumen)}</p>
      ${v.se_puede_comprar_hoy ? `<p class="hoy"><b>¿Se puede comprar hoy?</b> ${esc(v.se_puede_comprar_hoy)}</p>` : ''}
    </div>
  </section>`;

  // 2. Qué se leyó (para que la persona sepa que se leyó todo)
  const chips = [];
  chips.push(`${ic('i-check')} ${esc(L.paginas_con_contenido)} de ${esc(L.paginas_recibidas)} páginas leídas`);
  chips.push(`${ic('i-check')} ${esc(L.anotaciones_leidas)} anotaciones`);
  if (C.fecha_expedicion) chips.push(`Certificado del ${fecha(C.fecha_expedicion)}${C.dias_desde_expedicion != null ? ` · hace ${esc(C.dias_desde_expedicion)} días` : ''}`);
  if (C.estado_folio && C.estado_folio !== 'no_se_ve') chips.push(`Folio ${C.estado_folio === 'activo' ? 'activo' : 'CERRADO'}`);
  if (inf.confianza) chips.push(`Confianza ${esc(inf.confianza.nivel)}`);
  h += `<div class="lectura">${chips.map((c) => `<span>${c}</span>`).join('')}</div>`;

  if (!inf.es_certificado) {
    h += `<div class="banda mal"><b>Esto no parece un certificado de tradición y libertad.</b> ${esc(L.motivo_incompleto || '')}</div>`;
  } else if (!L.completo) {
    h += `<div class="banda ojo"><b>La lectura no quedó completa.</b> ${esc(L.motivo_incompleto || '')} Por eso no damos un semáforo verde.</div>`;
  }
  if (inf.puede_reintentar) {
    h += `<div class="banda ojo no-imprimir"><b>Puedes subirlo de nuevo sin pagar otra vez.</b> Sube todas las páginas completas y legibles. <button class="btn tinta chico" data-act="reintentar" style="margin-top:10px">Subir de nuevo</button></div>`;
  }
  if (C.dias_desde_expedicion != null && C.dias_desde_expedicion > 30) {
    h += `<div class="banda ojo"><b>Este certificado tiene ${esc(C.dias_desde_expedicion)} días.</b> Pueden haber pasado cosas después. Antes de pagar, pide uno nuevo (se compra en línea en minutos).</div>`;
  }

  // 3. El inmueble
  const datos = [
    ['Matrícula', C.matricula], ['Oficina de registro', C.oficina], ['Tipo', I.tipo],
    ['Dirección', I.direccion], ['Municipio', [I.municipio, I.departamento].filter(Boolean).join(', ')],
    ['Barrio o vereda', I.vereda_barrio], ['Área', I.area], ['Cédula catastral', I.cedula_catastral],
    ['Zona', I.urbano_rural && I.urbano_rural !== 'no_se_ve' ? (I.urbano_rural === 'urbano' ? 'Urbana' : 'Rural') : ''],
    ['Viene de la matrícula', I.matricula_matriz], ['Se dividió en', I.segregadas],
  ].filter(([, x]) => x);
  h += tarjeta('El inmueble', `<div class="datos">${datos.map(([k, x]) => `<div><span class="k">${k}</span><span class="v">${esc(x)}</span></div>`).join('')}</div>${I.linderos ? `<p class="hito p" style="color:var(--suave);font-size:.9375rem"><b>Linderos:</b> ${esc(I.linderos)}</p>` : ''}`);

  // 4. Dueños
  const P = inf.propietarios || [];
  if (P.length) {
    const pc = inf.propiedad_comprobada || {};
    let cuerpo = `<div class="duenos">${P.map((p) => `<div class="dueno"><span class="av">${esc(iniciales(p.nombre))}</span><div><p class="nom">${esc(p.nombre)}${p.tipo_derecho === 'falsa_tradicion' ? '<span class="etiqueta r">Falsa tradición</span>' : ''}</p><p class="como">${esc([p.documento, p.como_lo_adquirio].filter(Boolean).join(' · '))}${p.anotacion ? ` · Anotación ${esc(p.anotacion)}` : ''}</p></div><span class="pct">${esc(p.porcentaje || '')}</span></div>`).join('')}</div>`;
    if (pc.porcentaje_claro != null) {
      const x = Math.max(0, Math.min(100, Number(pc.porcentaje_claro)));
      cuerpo += `<div class="comprobado" role="img" aria-label="${x} % con dueño comprobado"><div class="si" style="width:${x}%">${x.toLocaleString('es-CO')} %</div>${x < 100 ? `<div class="no">${(100 - x).toLocaleString('es-CO')} % sin comprobar</div>` : ''}</div>`;
    }
    if (pc.explicacion) cuerpo += `<p style="color:var(--suave);font-size:.9375rem">${esc(pc.explicacion)}</p>`;
    h += tarjeta('¿Quién es el dueño hoy?', cuerpo, P.length);
  }

  // 5. Alertas
  const A = inf.alertas || [];
  if (A.length) {
    h += tarjeta('Lo que encontramos', A.map((a) => `<article class="alerta ${esc(a.nivel)}">
      <p class="at">${esc(a.titulo)}</p>
      <p class="que">${esc(a.explicacion)}</p>
      ${a.que_hacer ? `<p class="hacer"><b>Qué hacer:</b> ${esc(a.que_hacer)}</p>` : ''}
      <div class="refs">${(a.anotaciones || []).map((x) => `<span class="ref">Anotación ${esc(x)}</span>`).join('')}</div>
      ${a.cita ? `<details><summary>Lo que dice el certificado</summary><blockquote>${esc(a.cita)}</blockquote></details>` : ''}
    </article>`).join(''), A.length);
  }

  // 6. Cargas
  const V = inf.cargas_vigentes || [], X = inf.cargas_canceladas || [];
  if (V.length || X.length) {
    let cuerpo = '';
    if (V.length) cuerpo += `<div class="cargas">${V.map((c) => `<div class="carga"><span class="ref">Anot. ${esc(c.anotacion)}</span><div><p class="tp">${esc(c.tipo)}${c.a_favor_de ? ` · ${esc(c.a_favor_de)}` : ''}</p><p class="ex">${esc([c.fecha ? fecha(c.fecha) : '', c.valor].filter(Boolean).join(' · '))}</p><p class="ex">${esc(c.explicacion)}</p></div></div>`).join('')}</div>`;
    else cuerpo += `<p>No encontramos hipotecas, embargos, demandas ni limitaciones vigentes.</p>`;
    if (X.length) cuerpo += `<p style="color:var(--suave);font-size:.9375rem"><b>Ya canceladas:</b> ${X.map((c) => `${esc(c.tipo)} (anot. ${esc(c.anotacion)}${c.cancelada_por ? `, cancelada en la ${esc(c.cancelada_por)}` : ''})`).join(' · ')}</p>`;
    h += tarjeta('Hipotecas, embargos y limitaciones', cuerpo, V.length ? `${V.length} vigente${V.length > 1 ? 's' : ''}` : 'ninguna vigente');
  }

  // 7. Preguntas, documentos, consejos
  h += tarjeta('Pregúntale al vendedor', (inf.preguntas_vendedor || []).length ? `<ol class="numerada">${inf.preguntas_vendedor.map((x) => `<li><span>${esc(x)}</span></li>`).join('')}</ol>` : '');
  h += tarjeta('Documentos que debes pedir', lista(inf.documentos_pedir, 'vinetas check'));
  h += tarjeta('Nuestros consejos', lista(inf.consejos, 'vinetas'));

  // 8. Historia completa
  const Hs = inf.historia || [];
  if (Hs.length) {
    const corta = Hs.length > 6;
    h += `<section class="inf-tarjeta"><h3>La historia del inmueble <span class="cuenta">${Hs.length} anotaciones</span></h3>
      <div class="linea-tiempo" data-historia>${Hs.map((x, i) => `<div class="hito ${esc(x.estado)}" ${corta && i >= 5 ? 'hidden data-extra' : ''}>
        <span class="n">${esc(x.anotacion)}</span>
        <div><p class="f">${x.fecha ? fecha(x.fecha) : 'Sin fecha legible'}<span class="estado-chip ${esc(x.estado)}">${x.estado === 'vigente' ? 'vigente' : x.estado === 'cancelada' ? 'cancelada' : ''}</span></p>
        <p class="a">${esc(x.acto)}</p>
        ${x.de || x.a ? `<p class="p">${x.de ? `De: ${esc(x.de)}` : ''}${x.de && x.a ? ' → ' : ''}${x.a ? `A: ${esc(x.a)}` : ''}</p>` : ''}
        ${x.valor ? `<p class="p">Valor: ${esc(x.valor)}</p>` : ''}
        ${x.especificacion ? `<p class="esp">${esc(x.especificacion)}</p>` : ''}</div></div>`).join('')}</div>
      ${corta ? `<button class="btn borde chico ver-mas" data-act="ver-historia">Ver las ${Hs.length} anotaciones</button>` : ''}
    </section>`;
  }

  h += tarjeta('Lo que el certificado no muestra', lista(inf.lo_que_no_dice, 'vinetas no'));
  if (inf.confianza && inf.confianza.razon) h += `<p class="legal"><b>Calidad de la lectura:</b> ${esc(inf.confianza.razon)}</p>`;
  h += `<p class="legal">${ejemplo ? 'Ejemplo con datos inventados. ' : ''}Informe informativo basado solo en el texto del certificado${inf.generado ? `, generado el ${esc(inf.generado)}` : ''}. No es asesoría jurídica ni reemplaza el estudio de títulos de un abogado. No guardamos tu certificado ni este informe: guárdalo en PDF o conserva el correo.</p>`;
  return h;
}
