/* Correr, brincar, vivir — lógica del libro.
   Los capítulos llegan en datos.js (window.LIBRO), que arma herramientas/construir.py
   a partir de las carpetas de capitulos/. Este archivo no se toca para agregar capítulos. */

const L = window.LIBRO;
const $ = s => document.querySelector(s);
const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const PISTAS = L.pistas;
const P = Object.fromEntries(PISTAS.map(p => [p.id, p]));
const N = PISTAS.length;
const INICIO = (PISTAS.find(p => p.fijo === 'inicio') || PISTAS[0]).id;
const FINAL = (PISTAS.find(p => p.fijo === 'final') || {}).id || null;
const CENTRO = L.centro;
const PF = ['pf_01_triatlon.webp', 'pf_06_mar.webp', 'pf_13_acrobacia.webp', 'pf_14_centralpark.webp', 'pf_15_parada_manos.webp', 'pf_20_fideos.webp'].map(f => 'media/base/' + f);
const conFoto = d => !/neutro/.test(d);
const GIROS = [...new Set([...PISTAS.flatMap(p => p.discos.filter(conFoto)), ...(CENTRO ? CENTRO.discos.filter(conFoto) : []), ...PF])];

/* Cada imagen se carga una vez y se anota su tamaño y, si es un disco, si trae un aro claro
   en el borde (algunos discos con foto lo traen; los demás no). */
const IMG = new Map();
function conocer(src) {
  if (!IMG.has(src)) IMG.set(src, new Promise(res => {
    const im = new Image();
    im.onload = () => {
      const o = { w: im.naturalWidth, h: im.naturalHeight, aro: false };
      try {
        const c = document.createElement('canvas'); c.width = c.height = 64;
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, 64, 64);
        const d = x.getImageData(62, 32, 1, 1).data;   // un punto casi en el borde derecho
        o.aro = d[3] > 200 && d[0] + d[1] + d[2] > 480;
      } catch (e) {}
      IMG.get(src).dato = o; res(o);
    };
    im.onerror = () => res({ w: 1, h: 1, aro: false });
    im.src = src;
  }));
  return IMG.get(src);
}
// pone un disco en su <img>, agrandado solo si trae aro
function ponerDisco(img, src) {
  const p = conocer(src);
  img.classList.toggle('aro', !!(p.dato && p.dato.aro));
  img.src = src;
  if (!p.dato) p.then(o => { if (img.getAttribute('src') === src) img.classList.toggle('aro', o.aro); });
}

const minutos = id => Math.max(1, Math.round(P[id].palabras / 200));
const dos = n => String(n).padStart(2, '0');

/* ---------- estado ---------- */
let orden = [];
try { orden = JSON.parse(localStorage.getItem('cbv-orden-2') || '[]').filter(id => P[id]); } catch (e) {}
function guardar() { try { localStorage.setItem('cbv-orden-2', JSON.stringify(orden)); } catch (e) {} }
function marcar(id) { if (!orden.includes(id)) { orden.push(id); guardar(); } }
const porLeer = () => PISTAS.filter(p => !orden.includes(p.id)).map(p => p.id);
const medioPorLeer = () => porLeer().filter(id => id !== INICIO && id !== FINAL);
function siguienteAzar() {
  const medio = medioPorLeer();
  if (medio.length) return medio[Math.floor(Math.random() * medio.length)];
  if (FINAL && !orden.includes(FINAL)) return FINAL;
  return 'centro';
}
const finalDisponible = () => medioPorLeer().length === 0;

/* ---------- disco SVG ---------- */
const C = 200, R_EXT = 188, R_ETQ = 64;
const ANCHO = (R_EXT - 6 - R_ETQ) / Math.max(N, 1);
const radioPista = i => R_EXT - 6 - ANCHO * (i + .5);
const PIV = { x:428, y:-6 }, LARGO = 300;
function anguloBrazo(r) {
  const dx = C - PIV.x, dy = C - PIV.y, d = Math.hypot(dx, dy);
  const base = Math.atan2(dy, dx);
  const cosA = (LARGO * LARGO + d * d - r * r) / (2 * LARGO * d);
  const a = Math.acos(Math.max(-1, Math.min(1, cosA)));
  return (base + a) * 180 / Math.PI;
}
const REPOSO = 98;
function el(tag, at, padre) { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); if (padre) padre.appendChild(e); return e; }

function crearDisco(opc = {}) {
  const svg = el('svg', { viewBox:'-12 -30 470 450', role:'img', 'aria-label':'Disco con el recorrido del lector' });
  const uid = 'd' + Math.random().toString(36).slice(2, 7);
  const defs = el('defs', {}, svg);
  el('circle', { cx:C + 6, cy:C + 14, r:R_EXT, fill:'rgba(13,13,13,.10)' }, svg);
  const plato = el('g', { class: opc.giro ? 'giro-lento' : '' }, svg);
  el('circle', { cx:C, cy:C, r:R_EXT, fill:'#0D0D0D' }, plato);
  for (let r = R_EXT - 4; r > R_ETQ + 2; r -= 3) el('circle', { cx:C, cy:C, r, fill:'none', stroke: r % 2 ? '#1b1b1b' : '#151515', 'stroke-width':1 }, plato);
  const leidas = opc.orden || orden;
  const tam = Math.max(5.5, Math.min(10, ANCHO * .62));
  leidas.forEach((id, i) => {
    const r = radioPista(i), ultima = i === leidas.length - 1 && opc.actual;
    el('circle', { cx:C, cy:C, r, fill:'none', stroke: ultima ? '#CC3621' : '#3a3a3a', 'stroke-width': Math.max(1, ANCHO - 3), opacity:.9 }, plato);
    const pid = uid + 'p' + i, rr = r - tam * .35;
    el('path', { id:pid, fill:'none', d:`M ${C - rr} ${C} A ${rr} ${rr} 0 1 1 ${C + rr} ${C} A ${rr} ${rr} 0 1 1 ${C - rr} ${C}` }, defs);
    const t = el('text', { class:'surco-lbl', style:`font-size:${tam}px;${ultima ? 'fill:#0D0D0D' : ''}` }, plato);
    const tp = el('textPath', { href:'#' + pid, startOffset:'2%' }, t);
    tp.textContent = `${i + 1} · ${P[id].titulo}`;
  });
  for (let i = leidas.length; i < N; i++) el('circle', { cx:C, cy:C, r:radioPista(i), fill:'none', stroke:'#2a2a2a', 'stroke-width':1, 'stroke-dasharray':'2 5' }, plato);
  const etq = el('g', {}, plato);
  el('circle', { cx:C, cy:C, r:R_ETQ, fill:'#CC3621' }, etq);
  el('circle', { cx:C, cy:C, r:R_ETQ - 7, fill:'none', stroke:'rgba(13,13,13,.4)', 'stroke-width':1 }, etq);
  const t1 = el('text', { x:C, y:C - 18, 'text-anchor':'middle', class:'surco-lbl', style:'fill:#0D0D0D;font-size:9px' }, etq); t1.textContent = 'LOS TRES';
  const t2 = el('text', { x:C, y:C + 26, 'text-anchor':'middle', class:'surco-lbl', style:'fill:#0D0D0D;font-size:9px' }, etq); t2.textContent = 'PILARES';
  el('circle', { cx:C, cy:C, r:4, fill:'#F2F1EF' }, etq);
  el('path', { d:`M ${C} ${C} L ${C - 120} ${C - 150} A 192 192 0 0 1 ${C - 40} ${C - 186} Z`, fill:'rgba(242,241,239,.05)' }, svg);
  el('path', { d:`M ${C} ${C} L ${C + 120} ${C + 150} A 192 192 0 0 1 ${C + 40} ${C + 186} Z`, fill:'rgba(242,241,239,.05)' }, svg);
  const brazo = el('g', { class:'brazo' }, svg);
  el('circle', { cx:PIV.x, cy:PIV.y, r:15, fill:'#C9C8C6' }, brazo);
  el('circle', { cx:PIV.x, cy:PIV.y, r:6, fill:'#0D0D0D' }, brazo);
  el('line', { x1:PIV.x, y1:PIV.y, x2:PIV.x + LARGO - 20, y2:PIV.y, stroke:'#0D0D0D', 'stroke-width':4, 'stroke-linecap':'round' }, brazo);
  el('rect', { x:PIV.x + LARGO - 22, y:PIV.y - 6, width:24, height:12, rx:2, fill:'#CC3621' }, brazo);
  el('circle', { cx:PIV.x + LARGO, cy:PIV.y, r:2.5, fill:'#0D0D0D' }, brazo);
  const ponerBrazo = (ang, rapido) => { if (rapido) brazo.style.transition = 'none'; brazo.style.transformOrigin = `${PIV.x}px ${PIV.y}px`; brazo.style.transform = `rotate(${ang}deg)`; if (rapido) { brazo.getBoundingClientRect(); brazo.style.transition = ''; } };
  return { svg, plato, brazo, ponerBrazo, uid };
}
const aguja = n => n >= N ? anguloBrazo(R_ETQ - 10) : anguloBrazo(radioPista(Math.max(0, n - 1)));

function mini(dest) {
  const d = crearDisco({ actual:true });
  d.svg.setAttribute('viewBox', '0 0 400 400');
  d.brazo.remove();
  d.svg.querySelectorAll('text').forEach(t => t.remove());
  dest.innerHTML = ''; dest.appendChild(d.svg);
}

/* ---------- pantallas ---------- */
function mostrar(id) {
  if (id !== 'portada') portadaTurno++;
  cerrarMenu();
  document.body.classList.toggle('con-barra', !['portada', 'uso'].includes(id));
  document.body.classList.toggle('leyendo', id === 'pista' || id === 'centro');
  mini($('#mini'));
  if (id !== 'pista') $('#vuelta').textContent = id === 'centro' ? 'El centro' : id === 'fin' ? 'Fin del disco' : `Vuelta ${orden.length} / ${N}`;
  document.querySelectorAll('.pantalla').forEach(s => s.classList.toggle('activa', s.id === id));
  window.scrollTo(0, 0);
}
function listaFunda(ol, interactiva) {
  ol.innerHTML = '';
  ol.classList.toggle('muchas', N > 7);
  PISTAS.forEach((p, i) => {
    const li = document.createElement('li');
    const leida = orden.includes(p.id);
    const bloq = interactiva && !leida && p.id === FINAL && !finalDisponible();
    const d = !interactiva ? minutos(p.id) + ' MIN' : leida ? 'VUELTA ' + (orden.indexOf(p.id) + 1) : bloq ? 'AL FINAL' : minutos(p.id) + ' MIN';
    const cont = `<span>${i + 1}.</span><span class="t">${esc(p.titulo)}</span><span class="d">${d}</span>`;
    if (interactiva) { li.className = leida ? 'leida' : bloq ? 'bloq' : ''; li.innerHTML = bloq ? cont : `<button data-ir="${p.id}">${cont}</button>`; }
    else li.innerHTML = cont;
    ol.appendChild(li);
  });
  if (!CENTRO) return;
  const li = document.createElement('li'); li.className = 'centro';
  const listo = porLeer().length === 0;
  const cont = `<span>◎</span><span class="t">${esc(CENTRO.titulo)}</span><span class="d">${interactiva ? (listo ? 'CENTRO' : 'AL FINAL') : 'CENTRO'}</span>`;
  if (interactiva) { li.classList.toggle('bloq', !listo); li.innerHTML = listo ? `<button data-ir="centro">${cont}</button>` : cont; }
  else li.innerHTML = cont;
  ol.appendChild(li);
}

let actual = null;
function pintarMenu() {
  listaFunda($('#lista-menu'), true);
  [...$('#lista-menu').children].forEach((li, i) => { if (PISTAS[i] && PISTAS[i].id === actual && $('#pista').classList.contains('activa')) li.classList.add('aqui'); });
  mini($('#mini-menu'));
}
function cerrarMenu() { $('#menu').classList.remove('abierto'); $('#menu-btn').setAttribute('aria-expanded', 'false'); }
$('#menu-btn').onclick = () => { const a = !$('#menu').classList.contains('abierto'); if (a) pintarMenu(); $('#menu').classList.toggle('abierto', a); $('#menu-btn').setAttribute('aria-expanded', a); };
function irDesdeLista(e) { const b = e.target.closest('[data-ir]'); if (!b) return; cerrarMenu(); const id = b.dataset.ir; if (id === 'centro') location.hash = '#centro'; else if (orden.includes(id)) location.hash = '#pista/' + id; else brinco(id); }
$('#lista-menu').addEventListener('click', irDesdeLista);
$('#menu .recorrido').addEventListener('click', cerrarMenu);

function textoConDetalles(p) {
  let h = p.html;
  (p.cascarillas || []).forEach((c, k) => {
    const f = esc(c.frase).replace(/&quot;/g, '"');
    const i = h.indexOf(f);
    if (i >= 0) h = h.slice(0, i) + `<button class="casc" data-p="${p.id}" data-k="${k}">${f}</button>` + h.slice(i + f.length);
  });
  const div = document.createElement('div'); div.innerHTML = h;
  if (p.cita) div.querySelectorAll('p').forEach(par => { if (par.textContent.trim().startsWith(p.cita)) par.classList.add('cita'); });
  return div.innerHTML;
}

let cabeceraT;
function abrirPista(id) {
  const p = P[id]; actual = id;
  marcar(id);
  const vuelta = orden.indexOf(id) + 1;
  const img = $('#p-foto');
  clearInterval(cabeceraT);
  const marco = $('.pista-cab .foto'), url = p.foto || p.discos[0];
  marco.classList.toggle('neutra', !p.foto);
  img.classList.remove('lista'); img.removeAttribute('src');
  img.alt = p.foto ? `Foto de la pista ${p.titulo}` : '';
  marco.style.setProperty('--r', p.foto ? .75 : 1);   // sitio reservado mientras llega la imagen
  conocer(url).then(o => {
    if (actual !== id) return;
    marco.style.setProperty('--r', o.w / o.h);
    img.src = url;
    (img.decode ? img.decode() : Promise.resolve()).catch(() => {}).then(() => { if (actual === id) img.classList.add('lista'); });
  });
  $('#p-titulo').classList.toggle('largo', p.titulo.length > 16);
  $('#p-titulo').style.setProperty('--pal', Math.max(...p.titulo.split(/\s+/).map(x => x.length)));
  $('#p-meta').textContent = `Lado A · Pista ${dos(PISTAS.indexOf(p) + 1)}`;   // el mismo número que lleva en las listas
  $('#p-titulo').textContent = p.titulo;
  $('#p-tiempo').textContent = `${minutos(id)} min de lectura · vuelta ${vuelta} de ${N}`;
  $('#p-texto').innerHTML = textoConDetalles(p);
  $('#vuelta').textContent = `Vuelta ${vuelta} / ${N}`;
  const quedan = porLeer().length;
  const sig = quedan ? (medioPorLeer().length ? 'Lo lleva a una pista que no ha leído, al azar.' : `Solo queda «${P[FINAL] ? P[FINAL].titulo : ''}», la última.`) : CENTRO ? 'Ya leyó todas las pistas: el brinco lo lleva al centro del disco.' : 'Ya leyó todas las pistas.';
  $('#ayuda-brinco').textContent = quedan && medioPorLeer().length ? `${sig} ${quedan === 1 ? 'Queda 1.' : 'Quedan ' + quedan + '.'}` : sig;
  document.querySelector('.escoger').style.display = medioPorLeer().length > 1 ? '' : 'none';
  reproductor(id);
  mostrar('pista');
}

/* ---------- música: Zaratustra en la obertura, lista de YouTube en el resto ---------- */
const musica = $('#musica');
let fadeT, zaraOk = true;
musica.addEventListener('error', () => { zaraOk = false; });
function volumen(obj, fin) { clearInterval(fadeT); fadeT = setInterval(() => { const v = musica.volume + (obj > musica.volume ? .03 : -.03); if (Math.abs(obj - musica.volume) <= .03) { musica.volume = obj; clearInterval(fadeT); fin && fin(); } else musica.volume = Math.max(0, Math.min(1, v)); }, 60); }
function sonarZara() { if (!zaraOk) return; musica.volume = 0; const pr = musica.play(); if (pr && pr.catch) pr.catch(() => {}); volumen(.45); }
function callarZara() { if (!musica.paused) volumen(0, () => musica.pause()); }

let yt = null, ytListo = false, ytQuiere = false, ytSonando = false, ytCargando = false;
function cargarYT() {
  if (ytCargando || !L.playlist) return; ytCargando = true;
  window.onYouTubeIframeAPIReady = () => {
    yt = new YT.Player('yt', {
      width:'240', height:'135',
      playerVars: { listType:'playlist', list:L.playlist, playsinline:1, rel:0, modestbranding:1 },
      events: {
        onReady: () => { ytListo = true; try { yt.setShuffle(true); yt.setLoop(true); } catch (e) {} if (ytQuiere) empezarYT(); },
        onStateChange: e => { ytSonando = e.data === 1; pintarRepro(); },
        onError: () => { try { yt.nextVideo(); } catch (e) {} }
      }
    });
  };
  const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; document.head.appendChild(s);
}
let ytPrimera = true;
function empezarYT() {
  ytQuiere = true;
  $('#yt-card').classList.add('visible');
  if (!ytListo) { cargarYT(); return; }
  if (ytPrimera) {
    ytPrimera = false;
    // en aleatorio y empezando por una canción al azar
    try { yt.setShuffle(true); const n = (yt.getPlaylist() || []).length; if (n) { yt.playVideoAt(Math.floor(Math.random() * n)); return; } } catch (e) {}
  }
  yt.playVideo();
}
function pausarYT() { ytQuiere = false; if (yt && ytListo) yt.pauseVideo(); }

let modo = null;   // 'zara' | 'lista' | null
function pintarRepro() {
  const b = $('#r-btn'), r = $('#repro');
  if (modo === 'zara') { const s = !musica.paused; r.classList.toggle('sonando', s); b.textContent = s ? 'Pausa' : 'Sonar'; }
  else if (modo === 'lista') { r.classList.toggle('sonando', ytSonando); b.textContent = ytSonando || ytQuiere ? 'Pausa' : 'Sonar'; }
}
musica.addEventListener('play', pintarRepro); musica.addEventListener('pause', pintarRepro);
function reproductor(id) {
  const r = $('#repro');
  if (id === INICIO && zaraOk) {
    modo = 'zara'; pausarYT(); $('#yt-card').classList.remove('visible');
    r.classList.add('visible'); $('#r-etq').textContent = 'Suena en esta pista'; $('#r-tit').textContent = 'Así habló Zaratustra · Richard Strauss';
  } else if (L.playlist) {
    callarZara(); modo = 'lista'; cargarYT();
    r.classList.add('visible'); $('#r-etq').textContent = 'La música del disco'; $('#r-tit').textContent = 'Lista de Alfonso, en orden aleatorio';
    if (ytQuiere) $('#yt-card').classList.add('visible');
  } else { callarZara(); modo = null; r.classList.remove('visible'); }
  pintarRepro();
}
$('#r-btn').onclick = () => {
  if (modo === 'zara') { musica.paused ? sonarZara() : callarZara(); setTimeout(pintarRepro, 80); }
  else if (modo === 'lista') { (ytSonando || ytQuiere) ? pausarYT() : empezarYT(); pintarRepro(); }
};
function apagarMusica() { $('#repro').classList.remove('visible'); callarZara(); pausarYT(); $('#yt-card').classList.remove('visible'); modo = null; }

/* ---------- atleta del brinco: silueta de píxeles que corre y brinca ----------
   Mismo diseño de la tira original (silueta negra punteada que se vuelve de píxeles
   grandes en el aire), pero calculada cuadro a cuadro para que el movimiento sea continuo. */
const atleta = (() => {
  const cv = $('#atleta'), W = 72, H = 82, SUELO = H - 3;
  const ctx = cv.getContext('2d');
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  cv.width = W * dpr; cv.height = H * dpr;
  const chico = document.createElement('canvas'), cc = chico.getContext('2d', { willReadFrequently:true });
  const rad = g => g * Math.PI / 180, TAU = Math.PI * 2;
  const suave = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const MUSLO = 12.5, PIERNA = 12.5, PIE = 4.6, TORSO = 17, BRAZO = 8.6, ANTE = 8, CAB = 4.3;
  const CICLO = 640, RONDA = 3400, SALTO_EN = 1450, SALTO_DURA = 1250, ALTO = 21;
  const FINO = 1.25, GRUESO = 4.75;   // tamaño del píxel: corriendo y en lo más alto del brinco
  // Ángulos en grados desde la vertical hacia abajo; positivo = hacia adelante.
  // t = muslo, k = flexión de rodilla, a = brazo, e = flexión del codo, tor = inclinación del torso.
  function correr(p) {
    const s = Math.sin(TAU * p);
    // rodilla arriba con la pierna recogida; se estira al pisar
    const pierna = q => ({ t: 24 + 52 * Math.sin(TAU * q), k: 14 + 104 * Math.pow((1 + Math.cos(TAU * (q - .12))) / 2, 1.6) });
    const a = pierna(p), b = pierna(p + .5);
    return { tor:11, t1:a.t, k1:a.k, t2:b.t, k2:b.k, a1:6 - 44 * s, e1:85, a2:6 + 44 * s, e2:85, alt:2.4 * s * s, px:FINO };
  }
  const CLAVES = [
    [.16, { tor:32, t1:72, k1:118, t2:48, k2:112, a1:-55, e1:25, a2:-45, e2:25 }],   // se agacha
    [.30, { tor:4,  t1:38, k1:12,  t2:-22, k2:8,  a1:150, e1:15, a2:130, e2:15 }],   // despega
    [.55, { tor:6,  t1:88, k1:14,  t2:-68, k2:38, a1:115, e1:10, a2:-50, e2:10 }],   // en el aire, zancada abierta
    [.78, { tor:10, t1:48, k1:22,  t2:-8,  k2:30, a1:50,  e1:40, a2:-10, e2:50 }],   // baja
    [.88, { tor:24, t1:58, k1:88,  t2:22,  k2:80, a1:20,  e1:60, a2:-25, e2:60 }]    // cae y amortigua
  ];
  function saltar(u) {
    let i = 0; while (i < CLAVES.length - 1 && u > CLAVES[i + 1][0]) i++;
    const [u0, A] = CLAVES[i], [u1, B] = CLAVES[Math.min(i + 1, CLAVES.length - 1)];
    const w = u1 > u0 ? suave((u - u0) / (u1 - u0)) : 0, o = {};
    for (const c in A) o[c] = A[c] + (B[c] - A[c]) * w;
    const s = (u - .3) / .5;
    o.alt = s > 0 && s < 1 ? ALTO * 4 * s * (1 - s) : 0;
    const g = (u - .14) / .78;   // los píxeles crecen al despegar y vuelven al caer
    o.px = FINO + (GRUESO - FINO) * (g > 0 && g < 1 ? Math.pow(Math.sin(Math.PI * g), 1.1) : 0);
    return o;
  }
  function pose(t) {
    const base = correr(t / CICLO), r = t % RONDA;
    if (r < SALTO_EN || r > SALTO_EN + SALTO_DURA) return base;
    const u = (r - SALTO_EN) / SALTO_DURA, s = saltar(u);
    const w = suave(u / .12) * (1 - suave((u - .9) / .1)), o = {};
    for (const c in base) o[c] = base[c] + (s[c] - base[c]) * w;
    return o;
  }
  const punta = (o, largo, g) => ({ x:o.x + largo * Math.sin(rad(g)), y:o.y + largo * Math.cos(rad(g)) });
  function pierna(t, k) { const o = { x:0, y:0 }, rod = punta(o, MUSLO, t), tob = punta(rod, PIERNA, t - k), pie = punta(tob, PIE, t - k + 82 - k * .25); return [o, rod, tob, pie]; }
  // la silueta completa, en negro, sobre el contexto c
  function silueta(c, P) {
    const p1 = pierna(P.t1, P.k1), p2 = pierna(P.t2, P.k2);
    const bajo = Math.max(p1[2].y, p1[3].y, p2[2].y, p2[3].y) + 1.6;
    const cx = W / 2 - 2, cy = SUELO - bajo - P.alt;
    const O = { x:0, y:0 }, hombro = punta(O, -TORSO, -P.tor), cab = punta(hombro, -(CAB + 3.2), -P.tor - 8);
    const tramo = (a, b, g) => { c.lineWidth = g; c.beginPath(); c.moveTo(cx + a.x, cy + a.y); c.lineTo(cx + b.x, cy + b.y); c.stroke(); };
    c.lineCap = 'round'; c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#000';
    for (const p of [p2, p1]) { tramo(p[0], p[1], 5.8); tramo(p[1], p[2], 4.2); tramo(p[2], p[3], 3); }
    tramo(O, hombro, 7.2); tramo(hombro, cab, 3.4);
    c.beginPath(); c.ellipse(cx + cab.x, cy + cab.y, CAB, CAB * 1.12, rad(P.tor), 0, TAU); c.fill();
    for (const [a, e] of [[P.a2, P.e2], [P.a1, P.e1]]) { const codo = punta(hombro, BRAZO, a), mano = punta(codo, ANTE, a + e); tramo(hombro, codo, 3.6); tramo(codo, mano, 3); }
  }
  function dibujar(P) {
    // 1) la silueta se dibuja pequeña: cada punto del lienzo chico es un píxel del muñeco
    const px = Math.round(P.px * 4) / 4, n = Math.ceil(W / px), m = Math.ceil(H / px);
    if (chico.width !== n || chico.height !== m) { chico.width = n; chico.height = m; }
    cc.setTransform(1 / px, 0, 0, 1 / px, 0, 0); cc.clearRect(0, 0, W + px, H + px);
    silueta(cc, P);
    const d = cc.getImageData(0, 0, n, m).data;
    // 2) se pinta en cuadritos: lleno si el píxel está cubierto, un punto si está en el borde
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0D0D0D';
    const ajustar = v => Math.round(v * dpr) / dpr, punto = Math.max(1 / dpr, ajustar(px * .5)), margen = (px - punto) / 2;
    for (let y = 0; y < m; y++) for (let x = 0; x < n; x++) {
      const a = d[(y * n + x) * 4 + 3];
      if (a > 140) { const x0 = ajustar(x * px), y0 = ajustar(y * px); ctx.fillRect(x0, y0, ajustar((x + 1) * px) - x0, ajustar((y + 1) * px) - y0); }   // sin rendijas entre cuadritos
      else if (a > 55) ctx.fillRect(ajustar(x * px + margen), ajustar(y * px + margen), punto, punto);
    }
  }
  let raf = 0, t0 = 0;
  const cuadro = ts => { dibujar(pose(ts - t0)); raf = requestAnimationFrame(cuadro); };
  const quieto = () => { cancelAnimationFrame(raf); raf = 0; dibujar(correr(.17)); };
  function iniciar() {
    cancelAnimationFrame(raf);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { quieto(); return; }
    t0 = performance.now(); raf = requestAnimationFrame(cuadro);
  }
  return { iniciar, quieto, detener: () => { cancelAnimationFrame(raf); raf = 0; }, pose, dibujar };
})();

/* ---------- BRINCO ---------- */
let enBrinco = false, saltarA = null;
function brinco(destino) {
  if (enBrinco) return; enBrinco = true;
  const dest = destino || siguienteAzar();
  const discosDest = dest === 'centro' ? (CENTRO && CENTRO.discos.length ? CENTRO.discos : PF.slice(0, 1)) : P[dest].discos;
  const ov = $('#brinco'), img = $('#v-img');
  if (dest !== 'centro' && P[dest].foto) conocer(P[dest].foto);   // la foto de la cabecera llega lista
  const pool = GIROS.filter(g => !discosDest.includes(g));
  const fotos = pool.slice().sort(() => Math.random() - .5).slice(0, 12);
  if (!fotos.length) fotos.push(discosDest[0]);
  ponerDisco(img, fotos[0]); img.style.transform = 'rotate(0deg)';
  $('#dest').classList.remove('listo'); $('#dest-etq').textContent = 'Brincando…'; $('#dest-tit').textContent = '';
  ov.classList.add('visible', 'cargando'); requestAnimationFrame(() => ov.classList.add('on'));
  let pasaT;
  atleta.quieto();
  const T = [];
  let arrancado = false;
  const GIRO = 3400, CAMBIO = 2500, VUELTAS = 6, PASO = 1100;
  const extra = (discosDest.length - 1) * PASO;
  const arrancar = () => { if (arrancado) return; arrancado = true; ov.classList.remove('cargando');
    atleta.iniciar();
    T.push(setTimeout(() => raf = requestAnimationFrame(cuadro), 350));
    T.push(setTimeout(mostrarDestino, 350 + GIRO - 300));
    T.push(setTimeout(fin, 350 + GIRO + 1300 + extra));
  };
  let t0 = null, raf;
  const pesos = fotos.map((_, i) => 1 + 2.2 * Math.pow(i / Math.max(1, fotos.length - 1), 1.6));
  const suma = pesos.reduce((x, y) => x + y, 0);
  let acum = 0; const marcas = pesos.map(p => (acum += p / suma * CAMBIO));
  let k = 0;
  function cuadro(ts) {
    if (t0 === null) t0 = ts;
    const t = ts - t0, u = Math.min(1, t / GIRO);
    img.style.transform = `rotate(${360 * VUELTAS * (1 - Math.pow(1 - u, 3))}deg)`;
    while (k < marcas.length && t >= marcas[k]) { k++; ponerDisco(img, k < fotos.length ? fotos[k] : discosDest[0]); }
    if (u < 1) raf = requestAnimationFrame(cuadro);
    else if (discosDest.length > 1) {   // varias fotos: pasan una tras otra en el disco
      let j = 0;
      pasaT = setInterval(() => { j = (j + 1) % discosDest.length; ponerDisco(img, discosDest[j]); }, PASO);
    }
  }
  const fin = () => { T.forEach(clearTimeout); atleta.detener(); clearInterval(pasaT); cancelAnimationFrame(raf); ov.classList.remove('on'); setTimeout(() => { ov.classList.remove('visible'); enBrinco = false; }, 450); location.hash = dest === 'centro' ? '#centro' : '#pista/' + dest; };
  saltarA = fin;
  function mostrarDestino() {
    if (dest === 'centro') { $('#dest-etq').textContent = 'Ya no quedan pistas: al centro del disco'; $('#dest-tit').textContent = CENTRO ? CENTRO.titulo : ''; }
    else { $('#dest-etq').textContent = `Vuelta ${orden.length + 1} de ${N}`; $('#dest-tit').textContent = P[dest].titulo; }
    $('#dest').classList.add('listo');
  }
  // arranca cuando todas las imágenes del giro están cargadas (o a los 900 ms, lo que pase primero)
  Promise.all([...fotos, ...discosDest].map(conocer)).then(arrancar, arrancar);
  setTimeout(arrancar, 900);
}
$('#btn-brinco').onclick = () => brinco();
$('#escoger').onclick = () => { window.scrollTo({ top:0, behavior:'smooth' }); setTimeout(() => $('#menu-btn').click(), 300); };
$('#saltar').onclick = () => saltarA && saltarA();

/* ---------- su disco ---------- */
function abrirDisco() {
  const d = crearDisco({ actual:true, giro:true });
  $('#disco-grande').innerHTML = ''; $('#disco-grande').appendChild(d.svg);
  d.ponerBrazo(orden.length ? aguja(orden.length) : REPOSO, true);
  listaFunda($('#lista-mapa'), true);
  mostrar('disco');
}
$('#lista-mapa').addEventListener('click', irDesdeLista);

/* ---------- centro y fin ---------- */
function dibujarAros() {
  const svg = el('svg', { viewBox:'0 0 400 400', role:'group', 'aria-label':CENTRO.titulo });
  el('circle', { cx:200, cy:212, r:192, fill:'rgba(13,13,13,.10)' }, svg);
  el('circle', { cx:200, cy:200, r:194, fill:'#CC3621' }, svg);
  el('circle', { cx:200, cy:200, r:178, fill:'none', stroke:'rgba(13,13,13,.35)', 'stroke-width':1 }, svg);
  const tit = el('text', { x:200, y:96, 'text-anchor':'middle', class:'av', style:'font-size:40px;fill:#0D0D0D' }, svg);
  el('tspan', { x:200, dy:0 }, tit).textContent = 'Los tres';
  el('tspan', { x:200, dy:40 }, tit).textContent = 'pilares';
  const num = ['I', 'II', 'III'];
  const C2 = 232, bandas = [[92, 66], [62, 38], [34, 12]];
  CENTRO.pilares.slice(0, 3).forEach((pil, i) => {
    const [ro, ri] = bandas[i];
    const g = el('g', { 'data-i':i, tabindex:0, role:'button', 'aria-label':pil.titulo }, svg);
    const r = (ro + ri) / 2;
    el('circle', { cx:200, cy:C2, r, fill:'none', stroke:'#CC3621', 'stroke-width':ro - ri, class:'aro' }, g);
    el('circle', { cx:200, cy:C2, r:ro, fill:'none', stroke:'rgba(13,13,13,.6)', 'stroke-width':1.2 }, g);
    const n = el('text', { class:'aro-n', x:200, y:C2 + r + 4.5, 'text-anchor':'middle' }, g);
    n.textContent = num[i];
    const abrir = () => alternarPilar(i, true);
    g.addEventListener('click', abrir);
    g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  });
  el('circle', { cx:200, cy:C2, r:12, fill:'none', stroke:'rgba(13,13,13,.6)', 'stroke-width':1.2 }, svg);
  el('circle', { cx:200, cy:C2, r:4, fill:'#F2F1EF' }, svg);
  $('#aros').innerHTML = ''; $('#aros').appendChild(svg);
}
function alternarPilar(i, irA) {
  const divs = [...document.querySelectorAll('.pilar')];
  const abrir = !divs[i].classList.contains('abierto');
  divs.forEach((d, k) => { const a = k === i && abrir; d.classList.toggle('abierto', a); d.querySelector('button').setAttribute('aria-expanded', a); });
  document.querySelectorAll('#aros g[data-i]').forEach((g, k) => g.classList.toggle('activo', k === i && abrir));
  if (abrir && irA) setTimeout(() => divs[i].scrollIntoView({ behavior:'smooth', block:'start' }), 50);
}
function abrirCentro() {
  if (!CENTRO) { location.hash = '#fin'; return; }
  dibujarAros();
  const caja = $('#pilares'); caja.innerHTML = '';
  CENTRO.pilares.forEach((pil, i) => {
    const div = document.createElement('div'); div.className = 'pilar';
    div.innerHTML = `<button aria-expanded="false"><span class="n">${['I', 'II', 'III', 'IV', 'V'][i] || i + 1}</span><span class="t av">${esc(pil.titulo)}</span><span class="mas">+</span></button><div class="cuerpo">${pil.html}</div>`;
    div.querySelector('button').onclick = () => alternarPilar(i, false);
    caja.appendChild(div);
  });
  apagarMusica();
  mostrar('centro');
}
function abrirFin() {
  const d = crearDisco({});
  $('#disco-fin').innerHTML = ''; $('#disco-fin').appendChild(d.svg);
  d.ponerBrazo(anguloBrazo(R_ETQ - 10), true);
  setTimeout(() => d.ponerBrazo(REPOSO), 700);
  $('#orden-fin').innerHTML = orden.map(id => esc(P[id].titulo)).concat(CENTRO ? [esc(CENTRO.titulo)] : []).join(' <span>→</span> ');
  apagarMusica();
  mostrar('fin');
}
$('#btn-cerrar').onclick = () => { const c = $('#cerrado'); c.classList.add('visible'); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.add('on'))); };
$('#volver-poner').onclick = () => { orden = []; guardar(); const c = $('#cerrado'); c.classList.remove('on'); setTimeout(() => c.classList.remove('visible'), 600); location.hash = '#portada'; };

/* ---------- portada y uso ---------- */
let portadaTurno = 0, pfK = 0;
function girarPortada() {
  const turno = ++portadaTurno, img = $('#port-img');
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  PF.forEach(conocer);
  function ciclo() {
    if (turno !== portadaTurno) return;
    const fotos = GIROS.slice().sort(() => Math.random() - .5).slice(0, 10);
    pfK = (pfK + 1) % PF.length;
    const GIRO = 3000, CAMBIO = 2200;
    const pesos = fotos.map((_, i) => 1 + 2.2 * Math.pow(i / Math.max(1, fotos.length - 1), 1.6));
    const suma = pesos.reduce((x, y) => x + y, 0); let acum = 0;
    const marcas = pesos.map(p => (acum += p / suma * CAMBIO));
    let t0 = null, k = 0;
    function cuadro(ts) {
      if (turno !== portadaTurno) return;
      if (t0 === null) t0 = ts;
      const t = ts - t0, u = Math.min(1, t / GIRO);
      img.style.transform = `rotate(${360 * 5 * (1 - Math.pow(1 - u, 3))}deg)`;
      while (k < marcas.length && t >= marcas[k]) { k++; ponerDisco(img, k < fotos.length ? fotos[k] : PF[pfK]); }
      if (u < 1) requestAnimationFrame(cuadro); else setTimeout(ciclo, 3400);
    }
    // gira cuando las imágenes de esta vuelta ya están cargadas: así ninguna aparece a medias
    Promise.all([...fotos, PF[pfK]].map(conocer)).then(() => { if (turno !== portadaTurno) return; ponerDisco(img, fotos[0]); requestAnimationFrame(cuadro); });
  }
  setTimeout(ciclo, 1200);
}
function abrirPortada() {
  listaFunda($('#lista-portada'), false);
  $('#portada').classList.toggle('muchas', N > 7);
  const r = $('#reiniciar'); r.hidden = !orden.length;
  // si ya empezó a leer, el botón lo devuelve a la última pista que abrió
  $('#port-btn').href = orden.length ? '#pista/' + orden[orden.length - 1] : '#uso';
  $('#port-btn-txt').textContent = orden.length ? 'Continuar' : 'Reproducir disco';
  apagarMusica();
  mostrar('portada');
  ejePortada();
  girarPortada();
}
// En computador el disco se pone a la altura del centro del título
function ejePortada() {
  const port = $('#portada');
  if (!port.classList.contains('activa') || !matchMedia('(min-width:900px)').matches) { port.style.removeProperty('--eje'); return; }
  const a = port.getBoundingClientRect(), t = $('.port-tit').getBoundingClientRect();
  if (t.height) port.style.setProperty('--eje', (t.top + t.height / 2 - a.top) + 'px');
}
window.addEventListener('resize', ejePortada);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(ejePortada);
$('#reiniciar').onclick = () => { orden = []; guardar(); abrirPortada(); };
$('#btn-bajar').onclick = () => {
  $('#brazo-uso').style.transform = 'rotate(0deg)';
  sonarZara();
  setTimeout(() => { location.hash = '#pista/' + INICIO; }, 1300);
};
$('#uso-inicio').textContent = P[INICIO].titulo.toUpperCase();
if (FINAL) $('#uso-final').innerHTML = `Termina con <b>${esc(P[FINAL].titulo.toUpperCase())}</b>.`;
if (L.musica_intro) { $('#musica-intro').hidden = false; $('#musica-intro-texto').innerHTML = L.musica_intro; }

/* ---------- cascarillas ---------- */
document.addEventListener('click', e => { const b = e.target.closest('.casc'); if (!b) return; $('#nota-texto').textContent = P[b.dataset.p].cascarillas[+b.dataset.k].nota; $('#nota').classList.add('abierta'); });
$('#cerrar-nota').onclick = () => $('#nota').classList.remove('abierta');

/* ---------- tamaño de letra: A− y A+, seis pasos ---------- */
const LETRAS = [.9, 1, 1.12, 1.26, 1.42, 1.6], LETRA_NORMAL = 1;
let letra = LETRA_NORMAL;
try { const g = localStorage.getItem('cbv-letra-2'); if (g !== null) letra = Math.max(0, Math.min(LETRAS.length - 1, +g || 0)); } catch (e) {}
function ponerLetra() {
  document.documentElement.style.setProperty('--letra', LETRAS[letra]);
  $('#letra-menos').disabled = letra === 0;
  $('#letra-mas').disabled = letra === LETRAS.length - 1;
}
function cambiarLetra(paso) {
  letra = Math.max(0, Math.min(LETRAS.length - 1, letra + paso));
  try { localStorage.setItem('cbv-letra-2', letra); } catch (e) {}
  ponerLetra();
}
$('#letra-menos').onclick = () => cambiarLetra(-1);
$('#letra-mas').onclick = () => cambiarLetra(1);
ponerLetra();

/* ---------- teclado y toques fuera ---------- */
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (enBrinco && saltarA) saltarA();
  cerrarMenu(); $('#nota').classList.remove('abierta');
});
document.addEventListener('click', e => {
  if ($('#menu').classList.contains('abierto') && !e.target.closest('#menu, #menu-btn')) cerrarMenu();
});

/* ---------- rutas ---------- */
function ruta() {
  $('#nota').classList.remove('abierta');
  const h = decodeURIComponent(location.hash.slice(1)) || 'portada';
  if (h.startsWith('pista/') && P[h.slice(6)]) {
    const id = h.slice(6);
    if (id !== INICIO && !orden.includes(INICIO)) marcar(INICIO);
    abrirPista(id);
  }
  else if (h === 'uso') { $('#brazo-uso').style.transform = 'rotate(-28deg)'; apagarMusica(); mostrar('uso'); }
  else if (h === 'disco') abrirDisco();
  else if (h === 'centro') abrirCentro();
  else if (h === 'fin') abrirFin();
  else abrirPortada();
}
window.addEventListener('hashchange', ruta);
window.addEventListener('load', () => setTimeout(() => {
  GIROS.forEach(conocer);
}, 1500));
ruta();
