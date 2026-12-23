// js/main.js
// Dashboard de cotizadores Sanaré & Nomad (Firebase)

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import {
  getFirestore,
  collection,
  onSnapshot,
  doc,
  updateDoc,
  getDocFromServer
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

import { getAuth, setPersistence, browserLocalPersistence, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";

// CONFIG FIREBASE

const firebaseConfigSanare = {
  apiKey: "AIzaSyAX1AA7tTnlnApVZlnnuMkB42k3W5IlwoM",
  authDomain: "sanare-cotizador.firebaseapp.com",
  projectId: "sanare-cotizador",
  storageBucket: "sanare-cotizador.firebasestorage.app",
  messagingSenderId: "902613920907",
  appId: "1:902613920907:web:0e73bd5def3cf4396a788e"
};

const firebaseConfigNomad = {
  apiKey: "AIzaSyDhtKZlWpHdhFcnVzWovB93bRSVRkC1sDI",
  authDomain: "cotizador-nomad.firebaseapp.com",
  projectId: "cotizador-nomad",
  storageBucket: "cotizador-nomad.firebasestorage.app",
  messagingSenderId: "736481537624",
  appId: "1:736481537624:web:6f06667cf34bccc532642d"
};

const firebaseConfigNuevoSanare = {
  apiKey: "AIzaSyCUFENXy1PE7Q6lX7c54F8hH3RjStM9Fdc",
  authDomain: "cotizador-30.firebaseapp.com",
  projectId: "cotizador-30",
  storageBucket: "cotizador-30.firebasestorage.app",
  messagingSenderId: "150005004914",
  appId: "1:150005004914:web:5b217c06aa13e34b9960eb"
};

const firebaseConfigPrixzNomad = {
  apiKey: "AIzaSyDhEq8xEJuD0uCNrFzQ9YChRM36WfBYCgk",
  authDomain: "prixz-nomad.firebaseapp.com",
  projectId: "prixz-nomad",
  storageBucket: "prixz-nomad.firebasestorage.app",
  messagingSenderId: "783711568102",
  appId: "1:783711568102:web:5aa7b9baaa64160cd1fb27"
};

// IMPORTANTE: en ambos proyectos el nombre de la colección es "cotizaciones"
const SANARE_COLLECTION = "cotizaciones";
const NOMAD_COLLECTION  = "cotizaciones";

// Inicializar apps
const appSanare = initializeApp(firebaseConfigSanare, "sanareApp");
const appNomad  = initializeApp(firebaseConfigNomad, "nomadApp");
const appNuevoSanare = initializeApp(firebaseConfigNuevoSanare, "nuevoSanareApp");
const appPrixzNomad = initializeApp(firebaseConfigPrixzNomad, "prixzNomadApp");

const dbSanare = getFirestore(appSanare);
const dbNomad  = getFirestore(appNomad);
const dbNuevoSanare = getFirestore(appNuevoSanare);
const dbPrixzNomad = getFirestore(appPrixzNomad);

// La nueva integración queda aislada de las otras fuentes y del acceso local.
const EFRAIN_COLLECTION="cotizaciones_efrain";
const EFRAIN_ACCESS="cotizaciones_efrain_accesos";
const appEfrain=initializeApp(firebaseConfigNuevoSanare,"efrainDashboardApp");
const dbEfrain=getFirestore(appEfrain);
const authEfrain=getAuth(appEfrain);
let efrainRows=[],efrainCanFollow=false,efrainAuthStarted=false,efrainUnsubscribe=null,efrainAuthGeneration=0;
let efrainPending=false;
const efEl=id=>document.getElementById(id);
// Sin panel ni indicador permanente: solo avisar en la tabla general si faltan registros.
function efrainStatus(message,state="info"){
  const node=efEl("efrainSyncStatus");
  node.textContent=state==="error"?message:"";
  node.dataset.state=state;
  efEl("quoteSyncNotice").hidden=state!=="error";
  efEl("efrainRetry").hidden=state!=="error";
}
function efrainClearRows(){if(efrainUnsubscribe){efrainUnsubscribe();efrainUnsubscribe=null}efrainRows=[];efrainCanFollow=false;recomputeAll()}
function efrainError(err){const c=String(err?.code||"");if(c.includes("permission-denied"))return "No se cargaron todas las cotizaciones de SANARE. Falta habilitar la consulta de este navegador en Firebase.";if(c.includes("auth/operation-not-allowed"))return "No se cargaron todas las cotizaciones. Revisa el proveedor Anónimo de Firebase.";if(c.includes("unavailable")||c.includes("network"))return "No se cargaron todas las cotizaciones. Revisa Internet.";return "No se cargaron todas las cotizaciones. Revisa la conexión con Firebase."}
function efrainDevice(user,show){if(user?.uid)efEl("efrainDeviceId").textContent=user.uid;efEl("efrainDeviceInfo").hidden=!show||!efEl("efrainDeviceId").textContent}
async function initEfrainIntegration(force=false){
  if(efrainPending||!window.INNVIDA_DASHBOARD_ROLE||efrainAuthStarted&&!force)return;
  efrainPending=true;efrainAuthStarted=true;
  const generation=++efrainAuthGeneration;efrainClearRows();efrainStatus("Conectando automáticamente con Firebase…","pending");
  let user=null;
  try{
    await setPersistence(authEfrain,browserLocalPersistence);
    await authEfrain.authStateReady();
    user=authEfrain.currentUser||(await signInAnonymously(authEfrain)).user;
    efrainDevice(user,false);
    const acl=await getDocFromServer(doc(dbEfrain,EFRAIN_ACCESS,user.uid));
    if(generation!==efrainAuthGeneration)return;
    const access=acl.exists()?acl.data():{};
    if(access.consultar!==true&&access.seguimiento!==true)throw Object.assign(new Error("Sin permiso"),{code:"permission-denied"});
    efrainCanFollow=access.seguimiento===true;
    efrainUnsubscribe=onSnapshot(collection(dbEfrain,EFRAIN_COLLECTION),{includeMetadataChanges:true},snap=>{
      if(generation!==efrainAuthGeneration)return;
      efrainRows=snap.docs.map(mapEfrainDoc);
      efrainStatus(snap.metadata.fromCache?"Reconectando con Firebase · "+efrainRows.length+" registros en esta sesión":"Sincronizado · "+efrainRows.length+" cotizaciones de Efraín",snap.metadata.fromCache?"pending":"ok");
      recomputeAll();
    },err=>{if(generation!==efrainAuthGeneration)return;efrainClearRows();efrainDevice(user,true);efrainStatus(efrainError(err),"error")});
  }catch(err){if(generation!==efrainAuthGeneration)return;efrainClearRows();efrainDevice(user,true);efrainStatus(efrainError(err),"error")}
  finally{efrainPending=false}
}
efEl("efrainRetry").onclick=()=>initEfrainIntegration(true);
efEl("efrainCopyUid").onclick=async()=>{try{await navigator.clipboard.writeText(efEl("efrainDeviceId").textContent);efEl("efrainCopyUid").textContent="UID copiado";setTimeout(()=>efEl("efrainCopyUid").textContent="Copiar UID",1800)}catch(e){efEl("efrainCopyUid").textContent="Selecciona y copia el UID"}};

// Estatus
const ESTATUS_1_OPCIONES = [
  "Sin seguimiento",
  "Cotización enviada",
  "En negociación",
  "Cerrada / aceptada",
  "Perdida / rechazada",
  "Cancelada"
];

const ESTATUS_2_OPCIONES = [
  "Sin aplicación",
  "Por programar",
  "Programada",
  "Aplicada",
  "No aplicada / vencida",
  "Reprogramada"
];

// Map teléfono -> sede Sanaré
const MAPA_SEDES_SANARE = {
  "722 197 08 36": "Toluca",
  "55 5255 8403": "Narvarte"
};

function obtenerSedePorTelefono(telefono) {
  if (!telefono) return "";
  return MAPA_SEDES_SANARE[telefono.trim()] || "Otra / sin clasificar";
}

// Estado en memoria
let sanareRows = [];
let nomadRows  = [];
let nuevoSanareRows = [];
let prixzNomadRows = [];
let allRows    = [];

// DOM
const tbody = document.getElementById("tablaCotizacionesBody");
const totalGlobalElem       = document.getElementById("totalGlobal");
const totalSanareElem       = document.getElementById("totalSanare");
const totalNomadElem        = document.getElementById("totalNomad");
const totalGlobalCountElem  = document.getElementById("totalGlobalCount");
const totalSanareCountElem  = document.getElementById("totalSanareCount");
const totalNomadCountElem   = document.getElementById("totalNomadCount");
const ticketPromedioElem    = document.getElementById("ticketPromedio");
const contadorFilasElem     = document.getElementById("contadorFilas");

const filtroFechaInicio = document.getElementById("filtroFechaInicio");
const filtroFechaFin    = document.getElementById("filtroFechaFin");
const filtroTexto       = document.getElementById("filtroTexto");
const filtroStatus1     = document.getElementById("filtroStatus1");
const filtroStatus2     = document.getElementById("filtroStatus2");
const btnLimpiarFiltros = document.getElementById("btnLimpiarFiltros");
const btnExportCsvResumen   = document.getElementById("btnExportCsvResumen");
const btnExportCsvDetallado = document.getElementById("btnExportCsvDetallado");
const filtrosMarca = document.querySelectorAll(".filtro-marca");

// Marymar y Ly pueden consultar el dashboard, pero no modificar los dos
// campos de seguimiento que aparecen en la tabla.
function puedeEditarEstatus() {
  return window.INNVIDA_DASHBOARD_ROLE !== "limited";
}

function puedeEditarDetalleCompleto() {
  return window.INNVIDA_DASHBOARD_ROLE === "detail-editor";
}

// Init selects de estatus
function initStatusFilters() {
  ESTATUS_1_OPCIONES.forEach(op => {
    const o = document.createElement("option");
    o.value = op;
    o.textContent = op;
    filtroStatus1.appendChild(o);
  });
  ESTATUS_2_OPCIONES.forEach(op => {
    const o = document.createElement("option");
    o.value = op;
    o.textContent = op;
    filtroStatus2.appendChild(o);
  });
}

function getSelectedValues(selectElem) {
  const values = [];
  for (const opt of selectElem.options) {
    if (opt.selected) values.push(opt.value);
  }
  return values;
}

// Listeners tiempo real
function initRealtimeListeners() {
  onSnapshot(collection(dbSanare, SANARE_COLLECTION), snap => {
    sanareRows = snap.docs.map(d => mapSanareDoc(d));
    recomputeAll();
  }, err => console.error("Sanaré listener error:", err));

  onSnapshot(collection(dbNomad, NOMAD_COLLECTION), snap => {
    nomadRows = snap.docs.map(d => mapNomadDoc(d));
    recomputeAll();
  }, err => console.error("Nomad listener error:", err));

  onSnapshot(collection(dbNuevoSanare, "cotizaciones"), snap => {
    nuevoSanareRows = snap.docs.map(d => mapNuevoSanareDoc(d));
    recomputeAll();
  }, err => console.error("Nuevo Sanare listener error:", err));

  onSnapshot(collection(dbPrixzNomad, "solicitudes"), snap => {
    prixzNomadRows = snap.docs.map(d => mapPrixzNomadDoc(d));
    recomputeAll();
  }, err => console.error("Prixz Nomad listener error:", err));
}

// Map docs
// Convierte montos guardados como número o texto (por ejemplo "$1,234.50")
// y evita presentar una cotización sin importe como si fuera de $0.
function leerMonto(valor) {
  if (typeof valor === "number") {
    return Number.isFinite(valor) && valor > 0 ? valor : null;
  }
  if (typeof valor !== "string" || !valor.trim()) return null;

  const texto = valor.trim().replace(/[^0-9,.-]/g, "");
  if (!texto) return null;
  const numero = Number(texto.replace(/,/g, ""));
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

// Suma conceptos cuando el documento no guardó un total general. Se usa para
// recuperar cotizaciones históricas que sí tienen servicios o medicamentos.
function calcularMontoConceptos(conceptos) {
  if (!Array.isArray(conceptos)) return null;

  let total = 0;
  let encontroMonto = false;
  conceptos.forEach(concepto => {
    if (!concepto || typeof concepto !== "object") return;

    const subtotal = leerMonto(
      concepto.subtotal ?? concepto.importe ?? concepto.total ?? concepto.monto
    );
    if (subtotal !== null) {
      total += subtotal;
      encontroMonto = true;
      return;
    }

    const precio = leerMonto(
      concepto.precioUnitario ?? concepto.precio ?? concepto.price ??
      concepto.costo ?? concepto.valor ?? concepto.BOLSILLO ?? concepto.bolsillo ??
      concepto.innovador?.BOLSILLO ?? concepto.patente?.BOLSILLO
    );
    if (precio === null) return;

    const cantidad = Number(concepto.cantidad ?? concepto.cant ?? concepto.qty ?? 1);
    total += precio * (Number.isFinite(cantidad) && cantidad > 0 ? cantidad : 1);
    encontroMonto = true;
  });

  return encontroMonto && total > 0 ? total : null;
}

function obtenerTotalConRespaldo(totalGuardado, ...listasDeConceptos) {
  const totalDirecto = leerMonto(totalGuardado);
  if (totalDirecto !== null) return totalDirecto;

  let total = 0;
  let encontroMonto = false;
  listasDeConceptos.forEach(lista => {
    const subtotal = calcularMontoConceptos(lista);
    if (subtotal !== null) {
      total += subtotal;
      encontroMonto = true;
    }
  });
  return encontroMonto ? total : null;
}

function mapSanareDoc(docSnap) {
  const data = docSnap.data();
  const servicios = Array.isArray(data.servicios) ? data.servicios : [];
  const medicamentos = Array.isArray(data.medicamentos) ? data.medicamentos : [];
  const total = obtenerTotalConRespaldo(data.total, servicios, medicamentos);

  const telefono = data.telefono || "";
  const sede     = data.sede || obtenerSedePorTelefono(telefono);

  const status1 = data.status1 || "Sin seguimiento";
  const status2 = data.status2 || "Sin aplicación";
  const motivo  = data.motivo  || "";

  return {
    origen: "SANARE",
    idFirestore: docSnap.id,
    collection: SANARE_COLLECTION,
    folio: data.folio || "",
    fechaEmision: data.fechaEmision || "",
    fechaCierre: data.fechaCierre || "",
    fechaProgramacion: data.fechaProgramacion || "",
    fechaValidez: data.fechaValidez || "",
    createdAt: data.createdAt || "",
    paciente: data.paciente || "",
    medico: data.medico || "",
    kam: data.kam || "",
    aseguradora: data.aseguradora || "",
    telefono,
    sede,
    total,
    direccion: data.direccion || "",
    dx: data.dx || "",
    esquema: data.esquema || "",
    servicios,
    medicamentos,
    marca: "SANARE",
    status1,
    status2,
    motivo
  };
}

function mapNomadDoc(docSnap) {
  const data = docSnap.data();
  const pruebas = Array.isArray(data.pruebas) ? data.pruebas : [];
  const total = obtenerTotalConRespaldo(data.total, pruebas);

  const status1 = data.status1 || "Sin seguimiento";
  const status2 = data.status2 || "Sin aplicación";
  const motivo  = data.motivo  || "";

  return {
    origen: "NOMAD",
    idFirestore: docSnap.id,
    collection: NOMAD_COLLECTION,
    folio: data.folio || "",
    fechaEmision: data.fechaEmision || "",
    fechaCierre: data.fechaCierre || "",
    fechaProgramacion: data.fechaProgramacion || "",
    fechaValidez: data.fechaValidez || "",
    createdAt: data.createdAt || "",
    paciente: data.paciente || "",
    medico: data.medico || "",
    kam: data.kam || "",
    aseguradora: data.aseguradora || "",
    telefono: "",
    sede: "",
    total,
    diagnostico: data.diagnostico || "",
    marca: data.marca || "NOMAD",
    pruebas,
    status1,
    status2,
    motivo
  };
}

function mapNuevoSanareDoc(docSnap) {
  const data = docSnap.data();
  const total = obtenerTotalConRespaldo(data.total, data.state?.items);

  // El estado interno del nuevo cotizador (APPROVED, PENDING_*, etc.) no es
  // una aceptación comercial. El seguimiento sólo cambia cuando un usuario
  // selecciona y guarda manualmente el Estatus 1 en este dashboard.
  const status1 = "Sin seguimiento";

  const paciente = data.form ? data.form.paciente : (data.paciente || "");
  const medico = data.form ? data.form.medico : (data.medico || "");
  const sede = data.form ? data.form.sede : "";

  let fechaEmision = "";
  if (data.createdAt) {
      if (typeof data.createdAt.toDate === 'function') {
          fechaEmision = data.createdAt.toDate().toISOString().split('T')[0];
      } else if (typeof data.createdAt === 'number' || typeof data.createdAt === 'string') {
          try { fechaEmision = new Date(data.createdAt).toISOString().split('T')[0]; } catch(e){}
      }
  }

  return {
    origen: "SANARE_NUEVO",
    idFirestore: docSnap.id,
    collection: "cotizaciones",
    folio: data.folio || "",
    fechaEmision: fechaEmision,
    fechaCierre: data.fechaCierre || "",
    fechaProgramacion: "",
    fechaValidez: "",
    createdAt: data.createdAt || "",
    paciente: paciente,
    medico: medico,
    kam: data.kam || "",
    // Estos campos también se pueden completar desde el dashboard por el
    // perfil jefecito. Deben leerse del documento al llegar el snapshot; de
    // otro modo Firebase los guarda, pero la tabla los volvería a mostrar
    // vacíos después de cada actualización.
    aseguradora: data.aseguradora || "",
    telefono: data.telefono || "",
    sede: sede,
    total: total,
    direccion: "",
    dx: "",
    esquema: "",
    servicios: [],
    medicamentos: [],
    marca: "SANARE",
    status1: data.status1 || status1,
    status2: data.status2 || "Sin aplicación",
    motivo: data.motivo || ""
  };
}

function mapEfrainDoc(docSnap){
  const data=docSnap.data();
  const m=Array.isArray(data.medicamentos)?data.medicamentos:[],s=Array.isArray(data.servicios)?data.servicios:[];
  const held=data.total;
  return {
    origen:"SANARE_EFRAIN",idFirestore:docSnap.id,collection:EFRAIN_COLLECTION,
    marca:"SANARE",folio:data.folio||"",fechaEmision:data.fechaEmision||"",fechaValidez:data.fechaValidez||"",
    fechaCierre:data.fechaCierre||"",fechaProgramacion:data.fechaProgramacion||"",createdAt:data.updatedAt||"",
    paciente:data.paciente||"",medico:data.medico||"",kam:data.kam||"",aseguradora:data.aseguradora||"",
    telefono:data.telefono||"",sede:data.sede||"",direccion:data.direccion||"",esquema:data.esquema||"",dx:"",
    total:typeof held==="number"&&Number.isFinite(held)&&held>=0?held:obtenerTotalConRespaldo(held,m,s),
    servicios:s,medicamentos:m,status1:data.status1||"Sin seguimiento",status2:data.status2||"Sin aplicación",motivo:data.motivo||""
  };
}

function mapPrixzNomadDoc(docSnap) {
  const data = docSnap.data();
  const items = Array.isArray(data.items) ? data.items : [];
  let total = obtenerTotalConRespaldo(data.totalGlobal, items);
  
  if (total === null && items.length > 0) {
    total = items.reduce((acc, it) => acc + (parseFloat(it.costo || it.precio || 0) || 0), 0);
  }

  const status1 = data.status1 || "Sin seguimiento";
  const status2 = data.status2 || "Sin aplicación";
  const motivo  = data.motivo  || "";

  let fechaEmision = data.fechaCreacion || data.fechaSolicitud || "";
  if (fechaEmision && fechaEmision.length > 10) {
    fechaEmision = fechaEmision.substring(0, 10);
  }

  return {
    origen: "PRIXZ_NOMAD",
    idFirestore: docSnap.id,
    collection: "solicitudes",
    folio: data.folio || "",
    fechaEmision: fechaEmision,
    fechaCierre: data.fechaCierre || "",
    fechaProgramacion: data.fechaProgramacion || "",
    fechaValidez: data.fechaValidez || "",
    createdAt: data.createdAt || "",
    paciente: data.paciente || "",
    medico: data.medico || "",
    kam: data.kam || "",
    aseguradora: data.aseguradora || "",
    telefono: data.telefono || "",
    sede: data.sede || data.ciudad || "",
    total: total,
    diagnostico: data.diagnostico || "",
    marca: "NOMAD",
    pruebas: items,
    status1: status1,
    status2: status2,
    motivo: motivo
  };
}

function recomputeAll() {
  allRows = [...efrainRows, ...sanareRows, ...nomadRows, ...nuevoSanareRows, ...prixzNomadRows];
  aplicarFiltrosYRender();
}

function aplicarFiltrosYRender() {
  let filas = [...allRows];

  const marcasSeleccionadas = Array.from(filtrosMarca)
    .filter(cb => cb.checked)
    .map(cb => cb.value);
  if (marcasSeleccionadas.length > 0) {
    filas = filas.filter(r => marcasSeleccionadas.includes(r.marca));
  }

  const inicio = filtroFechaInicio.value;
  const fin    = filtroFechaFin.value;
  if (inicio) filas = filas.filter(r => r.fechaEmision && r.fechaEmision >= inicio);
  if (fin)    filas = filas.filter(r => r.fechaEmision && r.fechaEmision <= fin);

  const texto = filtroTexto.value.trim().toLowerCase();
  if (texto) {
    filas = filas.filter(r =>
      (r.folio || "").toLowerCase().includes(texto) ||
      (r.paciente || "").toLowerCase().includes(texto) ||
      (r.medico || "").toLowerCase().includes(texto) ||
      (r.kam || "").toLowerCase().includes(texto)
    );
  }

  const st1 = getSelectedValues(filtroStatus1);
  const st2 = getSelectedValues(filtroStatus2);
  if (st1.length) filas = filas.filter(r => st1.includes(r.status1));
  if (st2.length) filas = filas.filter(r => st2.includes(r.status2));

  actualizarResumenNomad();
  renderTabla(filas);
  actualizarTotales(filas);
  actualizarGraficos(filas);
}

function renderTabla(filas) {
  tbody.innerHTML = "";
  filas.forEach(row => {
    const tr = document.createElement("tr");
    tr.dataset.id = row.idFirestore;
    tr.dataset.marca = row.marca;
    tr.dataset.collection = row.collection;

    const esEfrain=row.origen==="SANARE_EFRAIN";
    const puedeSeguimiento=esEfrain?efrainCanFollow&&puedeEditarEstatus():puedeEditarEstatus();
    const obtenerBaseDeDatos = () => {
      if (esEfrain) return dbEfrain;
      if (row.origen === "SANARE_NUEVO") return dbNuevoSanare;
      if (row.origen === "SANARE") return dbSanare;
      if (row.origen === "PRIXZ_NOMAD") return dbPrixzNomad;
      return dbNomad;
    };

    // Nuevo Sanaré conserva paciente, médico y sede dentro de form. Los demás
    // orígenes guardan los datos directamente en el documento.
    const campoFirestore = campo => {
      if (row.origen === "SANARE_NUEVO" && ["paciente", "medico", "sede"].includes(campo)) {
        return `form.${campo}`;
      }
      return campo;
    };

    const guardarCampo = async (campo, valor, control) => {
      const campoRemoto = campoFirestore(campo);
      const anterior = row[campo];
      control.disabled = true;
      control.classList.add("guardando");
      try {
        await updateDoc(doc(obtenerBaseDeDatos(), row.collection, row.idFirestore), {
          [campoRemoto]: valor
        });
        row[campo] = valor;
        control.classList.add("guardado");
        return true;
      } catch (e) {
        console.error(`Error guardando ${campo}:`, e);
        row[campo] = anterior;
        alert("No se pudo guardar el cambio en Firebase. Revisa tus permisos y vuelve a intentarlo.");
        return false;
      } finally {
        control.disabled = false;
        control.classList.remove("guardando");
        window.setTimeout(() => control.classList.remove("guardado"), 1400);
      }
    };

    const crearCeldaTexto = (campo, valor, opciones = {}) => {
      const td = document.createElement("td");
      const textoVisible = valorActual => opciones.formatear
        ? opciones.formatear(valorActual)
        : (valorActual ?? "");
      if (esEfrain || !puedeEditarDetalleCompleto()) {
        td.textContent = textoVisible(valor);
        if (opciones.alinearDerecha) td.style.textAlign = "right";
        return td;
      }

      td.className = "celda-edicion-detalle";
      td.title = "Haz clic para editar";
      td.tabIndex = 0;
      if (opciones.alinearDerecha) td.style.textAlign = "right";
      td.textContent = textoVisible(valor);

      const abrirEditor = () => {
        if (td.querySelector("input")) return;
        const input = document.createElement("input");
        input.type = opciones.tipo || "text";
        input.value = row[campo] ?? "";
        if (opciones.step) input.step = opciones.step;
        if (opciones.min !== undefined) input.min = opciones.min;
        input.className = "input-edicion-detalle";
        input.setAttribute("aria-label", `${campo} de ${row.folio || "cotización"}`);
        td.textContent = "";
        td.appendChild(input);
        input.focus();
        input.select();

        let cerrado = false;
        const restaurarTexto = () => {
          td.textContent = textoVisible(row[campo]);
        };
        const guardarYcerrar = async () => {
          if (cerrado) return;
          cerrado = true;
          let valorNuevo;
          if (opciones.tipo === "number") {
            const numero = Number(input.value);
            if (input.value.trim() === "" || !Number.isFinite(numero) || numero < 0) {
              alert("El total debe ser un número mayor o igual a cero.");
              restaurarTexto();
              return;
            }
            valorNuevo = numero;
          } else {
            valorNuevo = input.value.trim();
          }
          if (valorNuevo !== row[campo]) await guardarCampo(campo, valorNuevo, input);
          restaurarTexto();
        };
        input.addEventListener("blur", guardarYcerrar);
        input.addEventListener("keydown", e => {
          if (e.key === "Enter") {
            e.preventDefault();
            guardarYcerrar();
          }
          if (e.key === "Escape") {
            cerrado = true;
            restaurarTexto();
          }
        });
      };
      td.addEventListener("click", abrirEditor);
      td.addEventListener("keydown", e => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          abrirEditor();
        }
      });
      return td;
    };

    const tdMarca   = document.createElement("td"); tdMarca.textContent = row.marca;
    const tdFolio   = crearCeldaTexto("folio", row.folio);
    const tdFecha   = document.createElement("td"); tdFecha.textContent = row.fechaEmision || "";

    const tdFechaCierre = document.createElement("td");
    const inpFechaCierre = document.createElement("input");
    inpFechaCierre.type = "date";
    inpFechaCierre.value = row.fechaCierre || "";
    inpFechaCierre.title = "Fecha de cierre";
    if(esEfrain&&!puedeSeguimiento)inpFechaCierre.disabled=true;
    tdFechaCierre.appendChild(inpFechaCierre);

    const tdPac     = crearCeldaTexto("paciente", row.paciente);
    const tdMed     = crearCeldaTexto("medico", row.medico);
    const tdKam     = crearCeldaTexto("kam", row.kam);
    const tdAseg    = crearCeldaTexto("aseguradora", row.aseguradora);
    const tdTotal   = crearCeldaTexto("total", row.total, { tipo: "number", step: "0.01", min: "0", formatear: formatearMoneda, alinearDerecha: true });
    const tdTel     = crearCeldaTexto("telefono", row.telefono);
    const tdSede    = crearCeldaTexto("sede", row.sede);

    const tdStatus1 = document.createElement("td");
    const sel1 = document.createElement("select");
    ESTATUS_1_OPCIONES.forEach(op => {
      const o = document.createElement("option");
      o.value = o.textContent = op;
      if (op === row.status1) o.selected = true;
      sel1.appendChild(o);
    });
    sel1.disabled = !puedeSeguimiento;
    if (!puedeSeguimiento) sel1.title = "No tienes permiso para modificar Estatus 1";
    tdStatus1.appendChild(sel1);

    const tdStatus2 = document.createElement("td");
    const sel2 = document.createElement("select");
    ESTATUS_2_OPCIONES.forEach(op => {
      const o = document.createElement("option");
      o.value = o.textContent = op;
      if (op === row.status2) o.selected = true;
      sel2.appendChild(o);
    });
    sel2.disabled = !puedeSeguimiento;
    if (!puedeSeguimiento) sel2.title = "No tienes permiso para modificar Estatus 2";
    tdStatus2.appendChild(sel2);

    const tdMotivo = document.createElement("td");
    const inpMotivo = document.createElement("input");
    inpMotivo.type = "text";
    inpMotivo.value = row.motivo || "";
    inpMotivo.placeholder = "Motivo / comentario...";
    if(esEfrain&&!puedeSeguimiento)inpMotivo.disabled=true;
    tdMotivo.appendChild(inpMotivo);

    const guardarSeguimiento = async () => {
      if(esEfrain&&!puedeSeguimiento)return;
      const cambios = { motivo: inpMotivo.value, fechaCierre: inpFechaCierre.value || "" };
      if (puedeSeguimiento) {
        cambios.status1 = sel1.value;
        cambios.status2 = sel2.value;
      }
      try {
        await updateDoc(doc(obtenerBaseDeDatos(), row.collection, row.idFirestore), cambios);
      } catch (e) {
        console.error("Error actualizando seguimiento:", e);
        alert("No se pudo guardar el cambio en Firebase. Revisa tus permisos y vuelve a intentarlo.");
      }
    };

    // La fecha de cierre se registra de forma independiente: poner una fecha
    // nunca debe aceptar/cerrar una cotización automáticamente.
    inpFechaCierre.addEventListener("change", guardarSeguimiento);

    if (puedeSeguimiento) {
      sel1.addEventListener("change", guardarSeguimiento);
      sel2.addEventListener("change", guardarSeguimiento);
    }
    inpMotivo.addEventListener("blur", guardarSeguimiento);
    inpMotivo.addEventListener("keydown", e => {
      if (e.key === "Enter") {
        e.preventDefault();
        guardarSeguimiento();
      }
    });

    tr.appendChild(tdMarca);
    tr.appendChild(tdFolio);
    tr.appendChild(tdFecha);
    tr.appendChild(tdFechaCierre);
    tr.appendChild(tdPac);
    tr.appendChild(tdMed);
    tr.appendChild(tdKam);
    tr.appendChild(tdAseg);
    tr.appendChild(tdTotal);
    tr.appendChild(tdTel);
    tr.appendChild(tdSede);
    tr.appendChild(tdStatus1);
    tr.appendChild(tdStatus2);
    tr.appendChild(tdMotivo);

    tbody.appendChild(tr);
  });

  contadorFilasElem.textContent = filas.length + " filas";
}

// Helper: define si una fila debe excluirse del resumen global
function esExcluidaDeResumenGlobal(row) {
  const st1 = (row.status1 || "").toLowerCase();
  const st2 = (row.status2 || "").toLowerCase();

  const exclStatus1 =
    st1 === "perdida / rechazada" ||
    st1 === "cancelada";

  const exclStatus2 =
    st2 === "no aplicada / vencida";

  return exclStatus1 || exclStatus2;
}

// Totales
function actualizarTotales(filas) {
  // Para el resumen global excluimos:
  // - Estatus 1: "Perdida / rechazada" y "Cancelada"
  // - Estatus 2: "No aplicada / vencida"
  const filasResumen = filas.filter(r => !esExcluidaDeResumenGlobal(r));

  const totalGlobal = filasResumen.reduce((acc, r) => acc + (r.total || 0), 0);
  const sanare = filasResumen.filter(r => r.marca === "SANARE");
  const nomad  = filasResumen.filter(r => r.marca === "NOMAD");
  const totalSanare = sanare.reduce((a,r) => a + (r.total || 0), 0);
  const totalNomad  = nomad.reduce((a,r) => a + (r.total || 0), 0);
  const ticket      = filasResumen.length ? totalGlobal / filasResumen.length : 0;

  totalGlobalElem.textContent = formatearMoneda(totalGlobal);
  totalSanareElem.textContent = formatearMoneda(totalSanare);
  totalNomadElem.textContent  = formatearMoneda(totalNomad);
  totalGlobalCountElem.textContent = filasResumen.length;
  totalSanareCountElem.textContent = sanare.length;
  totalNomadCountElem.textContent  = nomad.length;
  ticketPromedioElem.textContent   = formatearMoneda(ticket);
}

// Charts
let chartKams, chartSedes, chartPruebas, chartMeses, chartStatus1;

function crearOActualizarChart(ref, id, type, data, options) {
  const ctx = document.getElementById(id);
  if (!ctx) return null;
  if (ref instanceof Chart) {
    ref.data = data;
    ref.options = options || {};
    ref.update();
    return ref;
  }
  return new Chart(ctx, { type, data, options });
}

function actualizarGraficos(filas) {
  // KAM
  const porKam = {};
  filas.forEach(r => {
    const k = r.kam || "Sin KAM";
    porKam[k] = (porKam[k] || 0) + (r.total || 0);
  });
  chartKams = crearOActualizarChart(chartKams, "chartKams", "bar", {
    labels: Object.keys(porKam),
    datasets: [{ label: "Total por KAM", data: Object.values(porKam) }]
  }, { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }}});

  // Sedes Sanaré
  const sanare = filas.filter(r => r.marca === "SANARE");
  const porSede = {};
  sanare.forEach(r => {
    const s = r.sede || "Sin sede";
    porSede[s] = (porSede[s] || 0) + (r.total || 0);
  });
  chartSedes = crearOActualizarChart(chartSedes, "chartSedes", "bar", {
    labels: Object.keys(porSede),
    datasets: [{ label: "Total por sede", data: Object.values(porSede) }]
  }, { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }}});

  // Pruebas Nomad (solo pruebas, excluyendo biomarcadores)
const nomadFilas = filas.filter(r => r.marca === "NOMAD");
const porPrueba = {};
nomadFilas.forEach(r => {
  if (Array.isArray(r.pruebas)) {
    r.pruebas.forEach(p => {
      if (!p) return;

      const rawName = (p.prueba || "").toString();
      const tipo    = ((p.tipo || p.categoria || p.clasificacion || "") + "").toLowerCase();

      // Heurística para detectar biomarcadores:
      const nombreLower = rawName.toLowerCase();
      const esBiomarcador =
        tipo.includes("biomarc") ||
        tipo.includes("marcador") ||
        nombreLower.includes("biomarc") ||
        nombreLower.includes("marcador tumoral");

      // Si es biomarcador, lo excluimos del gráfico
      if (esBiomarcador) return;

      const nombre = rawName || "Sin nombre";
      const subtotal = Number(p.subtotal || p.total || p.precio || 0);
      porPrueba[nombre] = (porPrueba[nombre] || 0) + subtotal;
    });
  }
});
chartPruebas = crearOActualizarChart(chartPruebas, "chartPruebas", "bar", {
  labels: Object.keys(porPrueba),
  datasets: [{ label: "Total por prueba", data: Object.values(porPrueba) }]
}, { indexAxis: "y", plugins: { legend: { display: false } }, scales: { x: { beginAtZero: true }}});// Meses
  const porMes = {};
  filas.forEach(r => {
    const mes = formatearMes(r.fechaEmision);
    porMes[mes] = (porMes[mes] || 0) + (r.total || 0);
  });
  const labelsMes = Object.keys(porMes).sort();
  chartMeses = crearOActualizarChart(chartMeses, "chartMeses", "line", {
    labels: labelsMes,
    datasets: [{ label: "Total por mes", data: labelsMes.map(l => porMes[l]) }]
  }, { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true }}});

  // Estatus 1
  const conteo = {};
  filas.forEach(r => {
    const st = r.status1 || "Sin seguimiento";
    conteo[st] = (conteo[st] || 0) + 1;
  });
  chartStatus1 = crearOActualizarChart(chartStatus1, "chartStatus1", "pie", {
    labels: Object.keys(conteo),
    datasets: [{ label: "Cotizaciones por estatus 1", data: Object.values(conteo) }]
  }, {
    plugins: {
      legend: { position: "bottom" },
      tooltip: {
        callbacks: {
          label: function(context) {
            const label = context.label || "";
            const value = context.raw || 0;
            const data = context.chart.data.datasets[0].data || [];
            const total = data.reduce((sum, v) => sum + (typeof v === "number" ? v : 0), 0);
            const porcentaje = total ? ((value * 100) / total).toFixed(1) : 0;
            return `${label}: ${value} (${porcentaje}%)`;
          }
        }
      }
    }
  });
}

function formatearMes(fecha) {
  if (!fecha) return "Sin fecha";
  const partes = fecha.split("-");
  if (partes.length < 2) return "Sin fecha";
  const [y, m] = partes;
  return y + "-" + m;
}

// CSV
function formatearListaParaCsv(lista, soloNombres = false) {
  // Convierte arreglos de objetos (servicios, medicamentos, pruebas) en texto legible
  if (!Array.isArray(lista) || !lista.length) return "";
  return lista.map(item => {
    if (soloNombres && typeof item === "string") return item.trim();
    if (soloNombres && (!item || typeof item !== "object")) return "";
    if (item === null || typeof item !== "object") return String(item);

    const nombre    = (item.prueba || item.nombre || item.descripcion || item.concepto || "").toString().trim();
    if (soloNombres) return nombre;
    const codigo    = (item.codigo || item.clave || "").toString().trim();
    const cantidad  = (item.cantidad || item.cant || "").toString().trim();
    const subtotal  = (item.subtotal || item.total || item.precio || "").toString().trim();

    const partes = [];
    if (nombre)   partes.push(nombre);
    if (codigo)   partes.push("cod:" + codigo);
    if (cantidad) partes.push("cant:" + cantidad);
    if (subtotal) partes.push("sub:" + subtotal);

    const texto = partes.join(" | ");
    return texto || JSON.stringify(item);
  }).filter(texto => !soloNombres || texto).join(" || ");
}

function exportarCsv(nombre, filas, detallado = false) {
  if (!filas.length) {
    alert("No hay filas para exportar.");
    return;
  }

  let encabezados, rows;
  if (!detallado) {
    encabezados = [
      "marca","folio","fechaEmision","fechaCierre","paciente","medico","kam",
      "aseguradora","total","telefono","sede","status1","status2","motivo"
    ];
    rows = filas.map(r => [
      r.marca || "", r.folio || "", r.fechaEmision || "", r.fechaCierre || "",
      r.paciente || "", r.medico || "", r.kam || "",
      r.aseguradora || "", r.total ?? "",
      r.telefono || "", r.sede || "",
      r.status1 || "", r.status2 || "", r.motivo || ""
    ]);
    if (filas.some(r => r.marca === "NOMAD")) {
      encabezados.push("prueba");
      rows.forEach((row, i) => {
        const { marca, pruebas } = filas[i];
        row.push(marca === "NOMAD" ? formatearListaParaCsv(pruebas, true) : "");
      });
    }
  } else {
    encabezados = [
      "marca","folio","fechaEmision","fechaCierre","fechaProgramacion","fechaValidez",
      "paciente","medico","kam","aseguradora","total",
      "telefono","sede",
      "direccion","dx","esquema",
      "servicios","medicamentos",
      "diagnostico","pruebas",
      "status1","status2","motivo"
    ];
    rows = filas.map(r => [
      r.marca || "", r.folio || "", r.fechaEmision || "", r.fechaCierre || "",
      r.fechaProgramacion || "", r.fechaValidez || "",
      r.paciente || "", r.medico || "", r.kam || "",
      r.aseguradora || "", r.total ?? "",
      r.telefono || "", r.sede || "",
      r.direccion || "", r.dx || "", r.esquema || "",
      formatearListaParaCsv(r.servicios || []),
      formatearListaParaCsv(r.medicamentos || []),
      r.diagnostico || "",
      formatearListaParaCsv(r.pruebas || []),
      r.status1 || "", r.status2 || "", r.motivo || ""
    ]);
  }

  const sep = ";"; // Usamos ';' y forzamos a Excel a reconocerlo con la primera línea
  // Agregamos BOM para que Excel respete UTF-8 y muestre bien acentos y caracteres especiales
  let csv = "\uFEFF";
  csv += "sep=" + sep + "\n";
  csv += encabezados.join(sep) + "\n";

  rows.forEach(r => {
    const linea = r.map((v, i) => {
      if (v === null || v === undefined) return "";
      const str = String(v).replace(/"/g, '""');
      if (encabezados[i] === "prueba" && /[;"\r\n]/.test(str)) return '"' + str + '"';
      if (str.includes(sep) || str.includes("\n")) return `"\${str}"`;
      return str;
    }).join(sep);
    csv += linea + "\n";
  });

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatearMoneda(valor) {
  const num = leerMonto(valor);
  if (num === null) return "Sin monto";
  return num.toLocaleString("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 0
  });
}

// UI events
function initUIEvents() {
  filtroFechaInicio.addEventListener("change", aplicarFiltrosYRender);
  filtroFechaFin.addEventListener("change", aplicarFiltrosYRender);
  filtroTexto.addEventListener("input", aplicarFiltrosYRender);
  filtroStatus1.addEventListener("change", aplicarFiltrosYRender);
  filtroStatus2.addEventListener("change", aplicarFiltrosYRender);
  filtrosMarca.forEach(cb => cb.addEventListener("change", aplicarFiltrosYRender));

  btnLimpiarFiltros.addEventListener("click", () => {
    filtroFechaInicio.value = "";
    filtroFechaFin.value = "";
    filtroTexto.value = "";
    for (const o of filtroStatus1.options) o.selected = false;
    for (const o of filtroStatus2.options) o.selected = false;
    filtrosMarca.forEach(cb => cb.checked = true);
    aplicarFiltrosYRender();
  });

  btnExportCsvResumen.addEventListener("click", () => {
    exportarCsv("cotizaciones_resumen.csv", getFilasFiltradasParaExport(), false);
  });
  btnExportCsvDetallado.addEventListener("click", () => {
    exportarCsv("cotizaciones_detallado.csv", getFilasFiltradasParaExport(), true);
  });
}

function getFilasFiltradasParaExport() {
  let filas = [...allRows];

  const marcasSeleccionadas = Array.from(filtrosMarca)
    .filter(cb => cb.checked)
    .map(cb => cb.value);
  if (marcasSeleccionadas.length > 0) {
    filas = filas.filter(r => marcasSeleccionadas.includes(r.marca));
  }

  const inicio = filtroFechaInicio.value;
  const fin    = filtroFechaFin.value;
  if (inicio) filas = filas.filter(r => r.fechaEmision && r.fechaEmision >= inicio);
  if (fin)    filas = filas.filter(r => r.fechaEmision && r.fechaEmision <= fin);

  const texto = filtroTexto.value.trim().toLowerCase();
  if (texto) {
    filas = filas.filter(r =>
      (r.folio || "").toLowerCase().includes(texto) ||
      (r.paciente || "").toLowerCase().includes(texto) ||
      (r.medico || "").toLowerCase().includes(texto) ||
      (r.kam || "").toLowerCase().includes(texto)
    );
  }

  const st1 = getSelectedValues(filtroStatus1);
  const st2 = getSelectedValues(filtroStatus2);
  if (st1.length) filas = filas.filter(r => st1.includes(r.status1));
  if (st2.length) filas = filas.filter(r => st2.includes(r.status2));

  return filas;
}

function init() {
  initStatusFilters();
  initUIEvents();
  initRealtimeListeners();
  const onSession=()=>{aplicarFiltrosYRender();initEfrainIntegration()};
  document.addEventListener("innvida-session-ready",onSession);
  if(window.INNVIDA_DASHBOARD_ROLE)initEfrainIntegration();
}

document.addEventListener("DOMContentLoaded", init);

// Indicadores mensuales independientes del rango de fechas de la tabla.
function normalizarNomad(value) {
  return String(value || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
}
function tipoPagoNomad(value) {
  const text = normalizarNomad(value);
  if (!text || ["sin aseguradora", "sin dato", "sin datos", "n/a", "na", "—", "-"].includes(text)) return "sinClasificar";
  // El campo también contiene métodos de pago. No son nombres de aseguradoras.
  if (/\b(bolsillo|particular|efectivo|contado|transferencia|deposito|tarjeta|debito|credito|spei|autopago|autofinanciado)\b/.test(text) || text === "paciente") return "bolsillo";
  return "aseguradora";
}
function calcularResumenNomad(rows, now = new Date(), filasPago = null) {
  const year = now.getFullYear(), month = now.getMonth(), day = now.getDate();
  const key = (y,m) => new Date(y,m,1).getFullYear() + "-" + String(new Date(y,m,1).getMonth()+1).padStart(2,"0");
  const actualKey = key(year,month), anteriorKey = key(year,month-1);
  const lastPreviousDay = new Date(year,month,0).getDate();
  const cutoff = Math.min(day,lastPreviousDay);
  const valid = rows.filter(r => r.marca === "NOMAD" && !esExcluidaDeResumenGlobal(r));
  const inMonth = (r,k,limit) => {
    const date = String(r.fechaEmision || "").slice(0,10);
    const n = Number(date.slice(8,10));
    const maxDay = new Date(Number(k.slice(0,4)),Number(k.slice(5,7)),0).getDate();
    return /^\d{4}-\d{2}-\d{2}$/.test(date) && date.slice(0,7) === k && n >= 1 && n <= Math.min(limit,maxDay);
  };
  const actual = valid.filter(r => inMonth(r,actualKey,day));
  const anterior = valid.filter(r => inMonth(r,anteriorKey,cutoff));
  const anteriorCompleto = valid.filter(r => inMonth(r,anteriorKey,lastPreviousDay));
  const amount = r => Number.isFinite(Number(r.total)) ? Number(r.total) : 0;
  const sum = list => list.reduce((a,r)=>a+amount(r),0);
  const total = sum(actual), previous = sum(anterior);
  const esCerrada = r => ["cerrada", "aceptada", "cerrada / aceptada"].includes(normalizarNomad(r.status1));
  const cerradasActual = actual.filter(esCerrada);
  const montoCerrado = sum(cerradasActual);
  const montoCerradoAnterior = sum(anterior.filter(esCerrada));
  const variacionCerrada = montoCerradoAnterior ? (montoCerrado - montoCerradoAnterior) / montoCerradoAnterior * 100 : null;
  const kams = new Map(), insurers = new Map();
  const payment = { bolsillo:0, aseguradora:0, sinClasificar:0 };
  const add = (map,name,value) => {
    const k = normalizarNomad(name);
    if (!k) return;
    const entry = map.get(k) || {name:String(name).trim(),value:0};
    entry.value += value; map.set(k,entry);
  };
  actual.forEach(r => {
    if (["cerrada", "cerrada / aceptada"].includes(normalizarNomad(r.status1))) add(kams,r.kam,amount(r));
  });
  // La frecuencia de aseguradoras usa únicamente cierres del mes actual.
  cerradasActual.forEach(r => {
    if (tipoPagoNomad(r.aseguradora) === "aseguradora") add(insurers,r.aseguradora,1);
  });
  // Origen del pago: únicamente cotizaciones del mes calendario actual.
  const basePago = rows.filter(r => r.marca === "NOMAD" && inMonth(r,actualKey,day));
  basePago.forEach(r => {
    const type = tipoPagoNomad(r.aseguradora); payment[type]++;
  });
  const leaders = map => {
    const entries = [...map.values()].sort((a,b)=>b.value-a.value || a.name.localeCompare(b.name,"es"));
    return entries.filter(e=>e.value === entries[0]?.value);
  };
  return {actual, anterior, total, previous, basePago, cerradasActual, montoCerrado, montoCerradoAnterior, variacionCerrada, previousFull:sum(anteriorCompleto), ticket:actual.length?total/actual.length:0,
    previousTicket:anterior.length?previous/anterior.length:0, payment, kams:leaders(kams), insurers:leaders(insurers),
    delta:total-previous, growth:previous ? (total-previous)/previous*100 : null, cutoff};
}
function actualizarResumenNomad() {
  const selected = Array.from(filtrosMarca).filter(c=>c.checked).map(c=>c.value);
  const onlyNomad = selected.length === 1 && selected[0] === "NOMAD";
  document.getElementById("resumenGeneral").hidden = onlyNomad;
  document.getElementById("resumenNomad").hidden = !onlyNomad;
  if (!onlyNomad) return;
  const text = filtroTexto.value.trim().toLowerCase();
  const s1 = getSelectedValues(filtroStatus1), s2 = getSelectedValues(filtroStatus2);
  const rows = allRows.filter(r => (!text || [r.folio,r.paciente,r.medico,r.kam].some(v=>String(v||"").toLowerCase().includes(text))) &&
    (!s1.length || s1.includes(r.status1)) && (!s2.length || s2.includes(r.status2)));
  const filasPago = rows.filter(r =>
    (!filtroFechaInicio.value || (r.fechaEmision && r.fechaEmision >= filtroFechaInicio.value)) &&
    (!filtroFechaFin.value || (r.fechaEmision && r.fechaEmision <= filtroFechaFin.value)));
  const now = new Date(), m = calcularResumenNomad(rows,now,filasPago);
  const pct = n => new Intl.NumberFormat("es-MX",{maximumFractionDigits:1}).format(n)+" %";
  const set = (id,value,detail) => {
    document.getElementById(id).textContent = value;
    document.getElementById(id+"Detalle").textContent = detail;
  };
  document.getElementById("nomadPeriodo").textContent = now.toLocaleDateString("es-MX",{month:"long",year:"numeric"}) + " · al día " + now.getDate();
  set("nomadMonto",formatearMoneda(m.montoCerrado),m.cerradasActual.length+" cotizaciones cerradas / aceptadas · NOMAD y Prixz NOMAD");
  set("nomadTicket",formatearMoneda(m.ticket),"Monto del mes / número de cotizaciones vigentes");
  set("nomadKam",m.kams.map(e=>e.name).join(" / ") || "Sin cierres con KAM",m.kams.length?formatearMoneda(m.kams[0].value)+" confirmado por KAM"+(m.kams.length>1?" · empate":""):"Solo estatus Cerrada o Cerrada / aceptada");
  set("nomadAseguradora",m.insurers.map(e=>e.name).join(" / ") || "Sin aseguradora registrada",m.insurers.length?m.insurers[0].value+" cotizaciones por aseguradora · mes actual"+(m.insurers.length>1?" · empate":""):"Sin aseguradoras registradas en el mes actual");
  const share = n => m.basePago.length ? pct(n/m.basePago.length*100) : "—";
  set("nomadPago", "Bolsillo "+share(m.payment.bolsillo)+" · Aseguradora "+share(m.payment.aseguradora),"Sin clasificar: "+share(m.payment.sinClasificar)+" · Base: "+m.basePago.length+" cotizaciones del mes actual");
  set("nomadComparacion",m.variacionCerrada === null ? (m.montoCerrado ? "Sin base comparable" : "Sin movimiento") : (m.variacionCerrada>0?"+":"")+pct(m.variacionCerrada),"Solo cerradas / aceptadas · Actual: "+formatearMoneda(m.montoCerrado)+" · Anterior al día "+m.cutoff+": "+formatearMoneda(m.montoCerradoAnterior));
}
// Actualizar el período si el dashboard permanece abierto al cambiar de día.
setInterval(actualizarResumenNomad, 60000);
