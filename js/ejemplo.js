// Informe de ejemplo. TODOS los datos son inventados (personas, entidades, números).
export const EJEMPLO = {
  es_certificado: true,
  lectura: { paginas_recibidas: 5, paginas_con_contenido: 5, legibilidad: 'buena', completo: true, motivo_incompleto: null, anotaciones_leidas: 12, ultima_anotacion: 12, numeros_faltantes: [], tiene_cierre: true },
  certificado: { matricula: '000-00000 (ejemplo)', oficina: 'Oficina de registro de ejemplo', fecha_expedicion: '2026-12-02', dias_desde_expedicion: 4, estado_folio: 'activo' },
  inmueble: { tipo: 'Casa', urbano_rural: 'urbano', direccion: 'Calle 00 # 00-00, Barrio Ejemplo', municipio: 'Fusagasugá', departamento: 'Cundinamarca', vereda_barrio: 'Barrio Ejemplo', cedula_catastral: null, area: '96 m² de lote', linderos: 'Constan en la escritura de la anotación 1.', matricula_matriz: null, segregadas: null },
  veredicto: {
    semaforo: 'rojo',
    titular: 'Tiene un embargo vigente: no compres todavía',
    resumen: 'La dueña es una sola persona y tiene el 100 %. Pero sobre la casa pesa un embargo de 2025 y una hipoteca con un banco que siguen vigentes.',
    se_puede_comprar_hoy: 'No. Primero el juzgado tiene que levantar el embargo y el banco cancelar la hipoteca; eso debe verse registrado en un certificado nuevo.'
  },
  propietarios: [{ nombre: 'MARTA LUCÍA EJEMPLO PÉREZ', documento: 'C.C. ••••4821', porcentaje: '100 %', como_lo_adquirio: 'La compró en 2014 a Jorge Ejemplo Ruiz', anotacion: 6, tipo_derecho: 'dominio_pleno' }],
  propiedad_comprobada: { porcentaje_claro: 100, explicacion: 'La cadena de ventas es clara desde 1998 y no hay otros dueños ni cuotas.' },
  alertas: [
    { nivel: 'rojo', titulo: 'Embargo vigente', explicacion: 'Una cooperativa le está cobrando una deuda a la dueña y un juzgado embargó la casa en marzo de 2025. Mientras siga el embargo, la casa no se puede escriturar a tu nombre.', que_hacer: 'Pide el número del proceso y el paz y salvo de la cooperativa. No entregues plata hasta que el levantamiento del embargo aparezca registrado en un certificado nuevo.', anotaciones: [9], cita: 'ESPECIFICACION: MEDIDA CAUTELAR: 0429 EMBARGO EJECUTIVO CON ACCION PERSONAL' },
    { nivel: 'amarillo', titulo: 'Hipoteca con un banco', explicacion: 'La dueña hipotecó la casa en 2016 para un crédito. Es común, pero el banco tiene derecho sobre la casa hasta que se pague.', que_hacer: 'Pide el paz y salvo del banco y que la cancelación de la hipoteca se firme antes o el mismo día de la venta.', anotaciones: [7], cita: 'ESPECIFICACION: GRAVAMEN: 0204 HIPOTECA ABIERTA SIN LIMITE DE CUANTIA' },
    { nivel: 'amarillo', titulo: 'Afectación a vivienda familiar', explicacion: 'La casa está protegida como vivienda de la familia. Para venderla, también debe firmar el esposo o compañero de la dueña.', que_hacer: 'Pide que el cónyuge firme la escritura o que se levante la afectación ante notario.', anotaciones: [8], cita: 'ESPECIFICACION: LIMITACION AL DOMINIO: 0304 AFECTACION A VIVIENDA FAMILIAR' },
    { nivel: 'verde', titulo: 'Dueña clara y certificado reciente', explicacion: 'Una sola dueña con el 100 %, folio activo y certificado de hace 4 días.', que_hacer: 'Verifica que la cédula de quien te vende coincida con la del certificado.', anotaciones: [6], cita: 'ESPECIFICACION: MODO DE ADQUISICION: 0125 COMPRAVENTA' }
  ],
  cargas_vigentes: [
    { tipo: 'Embargo ejecutivo', a_favor_de: 'Cooperativa de Ejemplo', anotacion: 9, fecha: '2025-03-14', valor: null, explicacion: 'Bloquea la venta hasta que el juzgado lo levante.' },
    { tipo: 'Hipoteca abierta', a_favor_de: 'Banco de Ejemplo S.A.', anotacion: 7, fecha: '2016-08-22', valor: null, explicacion: 'Se cancela con el paz y salvo del banco y una escritura de cancelación.' },
    { tipo: 'Afectación a vivienda familiar', a_favor_de: null, anotacion: 8, fecha: '2016-08-22', valor: null, explicacion: 'Para vender se necesita la firma del cónyuge.' }
  ],
  cargas_canceladas: [{ tipo: 'Hipoteca', anotacion: 3, cancelada_por: 5 }],
  historia: [
    { anotacion: 1, fecha: '1998-05-11', acto: 'Se construye la casa y se abre este folio', especificacion: '0911 DECLARACION DE CONSTRUCCION', de: null, a: 'Luis Ejemplo Gómez', valor: null, estado: 'informativa' },
    { anotacion: 2, fecha: '2003-02-03', acto: 'Luis vende la casa a Jorge', especificacion: '0125 COMPRAVENTA', de: 'Luis Ejemplo Gómez', a: 'Jorge Ejemplo Ruiz', valor: '$38.000.000', estado: 'informativa' },
    { anotacion: 3, fecha: '2003-02-03', acto: 'Jorge hipoteca la casa', especificacion: '0204 HIPOTECA', de: 'Jorge Ejemplo Ruiz', a: 'Banco de Ejemplo', valor: null, estado: 'cancelada' },
    { anotacion: 4, fecha: '2009-10-19', acto: 'Se actualiza la nomenclatura (dirección)', especificacion: '0904 ACTUALIZACION DE NOMENCLATURA', de: null, a: null, valor: null, estado: 'informativa' },
    { anotacion: 5, fecha: '2014-06-30', acto: 'Se cancela la hipoteca de la anotación 3', especificacion: '0843 CANCELACION HIPOTECA', de: 'Banco de Ejemplo', a: 'Jorge Ejemplo Ruiz', valor: null, estado: 'informativa' },
    { anotacion: 6, fecha: '2014-07-02', acto: 'Jorge vende la casa a Marta', especificacion: '0125 COMPRAVENTA', de: 'Jorge Ejemplo Ruiz', a: 'Marta Lucía Ejemplo Pérez', valor: '$120.000.000', estado: 'informativa' },
    { anotacion: 7, fecha: '2016-08-22', acto: 'Marta hipoteca la casa con un banco', especificacion: '0204 HIPOTECA ABIERTA SIN LIMITE DE CUANTIA', de: 'Marta Lucía Ejemplo Pérez', a: 'Banco de Ejemplo S.A.', valor: null, estado: 'vigente' },
    { anotacion: 8, fecha: '2016-08-22', acto: 'La casa queda como vivienda familiar', especificacion: '0304 AFECTACION A VIVIENDA FAMILIAR', de: null, a: null, valor: null, estado: 'vigente' },
    { anotacion: 9, fecha: '2025-03-14', acto: 'Un juzgado embarga la casa por una deuda con una cooperativa', especificacion: '0429 EMBARGO EJECUTIVO CON ACCION PERSONAL', de: 'Cooperativa de Ejemplo', a: 'Marta Lucía Ejemplo Pérez', valor: null, estado: 'vigente' },
    { anotacion: 10, fecha: '2025-04-01', acto: 'Se corrige el número de cédula de la dueña', especificacion: '0901 ACLARACION', de: null, a: null, valor: null, estado: 'informativa' },
    { anotacion: 11, fecha: '2025-09-09', acto: 'Se inscribe la valorización municipal', especificacion: '0212 VALORIZACION', de: 'Municipio', a: null, valor: null, estado: 'informativa' },
    { anotacion: 12, fecha: '2026-01-20', acto: 'Se cancela la valorización (ya pagada)', especificacion: '0842 CANCELACION VALORIZACION', de: 'Municipio', a: null, valor: null, estado: 'informativa' }
  ],
  preguntas_vendedor: [
    '¿Por qué está embargada la casa y en qué va el proceso con la cooperativa?',
    '¿Cuánto debe todavía al banco por la hipoteca de 2016?',
    '¿Cómo se pagan el embargo y la hipoteca antes de la firma: con tu plata o con la del comprador?',
    '¿Su esposo o compañero firmará la escritura?',
    '¿Está al día en el predial y en los servicios?'
  ],
  documentos_pedir: [
    'Certificado de tradición nuevo, con menos de 30 días, después de levantar el embargo',
    'Paz y salvo del banco y escritura de cancelación de la hipoteca',
    'Auto del juzgado que ordena levantar el embargo',
    'Escritura de compraventa de 2014 (anotación 6)',
    'Paz y salvo del impuesto predial'
  ],
  consejos: [
    'No entregues arras ni anticipos mientras el embargo siga vigente.',
    'Si pagas con crédito, el banco hará su propio estudio de títulos: este embargo lo frenaría.',
    'Pide un estudio de títulos a un abogado antes de firmar la promesa de compraventa.'
  ],
  lo_que_no_dice: [
    'Si la casa debe predial, valorización o servicios.',
    'El estado físico de la casa y si lo construido coincide con lo registrado.',
    'Quién vive hoy en la casa.',
    'El uso del suelo permitido por el municipio.'
  ],
  confianza: { nivel: 'alta', razon: 'Las 5 páginas se leyeron completas y sin partes borrosas.' },
  generado: null
};
