#!/usr/bin/env node
// Hook PreToolUse. Solo actúa en bypassPermissions.
// Las reglas `ask` preguntan también en ese modo y dejan la sesión parada hasta que alguien contesta.
// Aquí se lee la misma lista de `.claude/settings.json` y se deniega con el motivo: el agente lo anota y sigue.
// En los demás modos no hace nada y la regla `ask` pregunta como siempre.
// Si falla, no bloquea: queda la pregunta de la regla. No ve lo que hace un script por dentro.

import { readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const esWindows = process.platform === 'win32';
const escapar = (s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&');

function real(ruta) {
  let actual = resolve(ruta);
  const resto = [];
  for (;;) {
    try {
      return join(realpathSync.native(actual), ...resto);
    } catch {
      const padre = dirname(actual);
      if (padre === actual) return resolve(ruta);
      resto.unshift(actual.slice(padre.length).replace(/^[\\/]+/, ''));
      actual = padre;
    }
  }
}
const barras = (ruta) => ruta.replace(/\\/g, '/');

// --- Órdenes de Bash y PowerShell ---

// Devuelve cada orden, también las que van dentro de paréntesis, llaves o $( ).
export function ordenes(comando) {
  const limpio = comando
    .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\W|$)/g, '$3') // heredoc
    .replace(/@(['"])\r?\n[\s\S]*?\n\1@/g, "''") // here-string de PowerShell
    .replace(/(`|\\)\r?\n/g, ' ');
  const salida = [];
  const leer = (i, cierre) => {
    let texto = '';
    let comilla = null;
    const soltar = () => {
      if (texto.trim()) salida.push(texto.trim().replace(/\s+/g, ' '));
      texto = '';
    };
    for (; i < limpio.length; i++) {
      const c = limpio[i];
      const grupo = c === '(' || (c === '{' && limpio[i - 1] !== '$');
      if (comilla === "'") {
        if (c === "'") comilla = null;
        texto += c;
      } else if (c === cierre && !comilla) {
        soltar();
        return i;
      } else if (grupo && (!comilla || limpio[i - 1] === '$')) {
        const fin = leer(i + 1, c === '(' ? ')' : '}');
        texto += limpio.slice(i, fin + 1);
        i = fin;
      } else if (c === '"') {
        comilla = comilla ? null : '"';
        texto += c;
      } else if (c === "'" && !comilla) {
        comilla = "'";
        texto += c;
      } else if (!comilla && /[;|\n\r]/.test(c)) {
        soltar();
      } else if (!comilla && c === '&' && limpio[i - 1] !== '>' && limpio[i + 1] !== '>') {
        soltar();
      } else {
        texto += c;
      }
    }
    soltar();
    return i;
  };
  leer(0, null);
  return salida;
}

const PREFIJO = /^(?:\w+=(?:"[^"]*"|'[^']*'|\S*) |\$[\w:]+ ?= ?|timeout (?:-\S+ )*\S+ |(?:time|nohup|command|builtin|noglob|xargs|then|do|else|if|while|until|!) |nice (?:-n ?\S+ |-\S+ )?|stdbuf (?:-\S+ )+)/;
const sinPrefijos = (orden) => {
  let o = orden;
  while (PREFIJO.test(o)) o = o.replace(PREFIJO, '');
  return o;
};

// Alias de PowerShell de las órdenes que aparecen en las reglas.
const ALIAS = {
  saps: 'Start-Process', start: 'Start-Process', sp: 'Set-ItemProperty', rp: 'Remove-ItemProperty', ni: 'New-Item',
  spsv: 'Stop-Service', iwr: 'Invoke-WebRequest', irm: 'Invoke-RestMethod', ri: 'Remove-Item', rm: 'Remove-Item', del: 'Remove-Item',
};
const sinAlias = (orden) => orden.replace(/^[\w-]+/, (p) => ALIAS[p.toLowerCase()] ?? p);

export function casaOrden(patron, orden, sinMayusculas = false) {
  const p = patron.replace(/:\*$/, ' *');
  const unico = p.endsWith(' *') && p.indexOf('*') === p.length - 1;
  const cuerpo = (unico ? p.slice(0, -2) : p).split('*').map(escapar).join('[\\s\\S]*');
  return new RegExp(`^${cuerpo}${unico ? '(?: [\\s\\S]*)?' : ''}$`, sinMayusculas ? 'i' : '').test(orden);
}

// --- Rutas de las reglas Edit(...) ---

export function casaRuta(patron, ruta, { raiz, cwd }) {
  let p = barras(patron);
  let bases;
  if (p.startsWith('//')) {
    p = esWindows ? p.slice(2).replace(/^([a-z])(?=\/)/i, '$1:') : p.slice(1);
    bases = [''];
  } else if (p.startsWith('~/')) {
    bases = [homedir()];
    p = p.slice(2);
  } else if (p.startsWith('/')) {
    bases = [raiz];
    p = p.slice(1);
  } else {
    bases = [raiz, cwd];
    p = p.replace(/^\.\//, '');
    // Un nombre suelto, o una sola carpeta seguida de /**, vale a cualquier profundidad.
    if (/^[^/]+(\/\*\*)?$/.test(p)) p = `**/${p}`;
  }
  const expresion = p
    .split(/(\*\*\/|\/\*\*$|\*\*|\*)/)
    .map((t) => ({ '**/': '(?:.*/)?', '/**': '/.*', '**': '.*', '*': '[^/]*' })[t] ?? escapar(t))
    .join('');
  const regla = new RegExp(`^${expresion}(?:/.*)?$`, esWindows ? 'i' : '');
  const destino = barras(real(resolve(cwd, ruta)));
  return bases.some((b) => {
    if (!b) return regla.test(destino);
    const base = barras(real(b)).replace(/\/?$/, '/');
    const dentro = esWindows ? destino.toLowerCase().startsWith(base.toLowerCase()) : destino.startsWith(base);
    return dentro && regla.test(destino.slice(base.length));
  });
}

const ESCRIBEN = /^(tee|mv|rm|sed|set-content|add-content|clear-content|out-file|remove-item|move-item|rename-item|sc|ac)$/i;
const COPIAN = /^(cp|copy-item|copy|cpi)$/i;

// Archivos que una orden de consola escribe a la vista: redirecciones y órdenes conocidas.
export function escritos(orden) {
  const palabras = (orden.match(/(?:"[^"]*"|'[^']*'|[^\s"'>])+|>>?/g) ?? []).map((p) => p.replace(/["']/g, ''));
  const rutas = [];
  palabras.forEach((p, i) => {
    if (/^\d?>>?$/.test(p) && palabras[i + 1]) rutas.push(palabras[i + 1]);
  });
  const args = palabras.slice(1).filter((p) => !/^-|>/.test(p));
  if (/^sed$/i.test(palabras[0]) && !palabras.some((p) => /^(-[a-z]*i|--in-place)/i.test(p))) return rutas;
  if (ESCRIBEN.test(palabras[0])) rutas.push(...args);
  else if (COPIAN.test(palabras[0]) && args.length) rutas.push(args.at(-1));
  return rutas.filter((r) => r && !/^&/.test(r));
}

// --- Decisión ---

export function leerReglas(raiz) {
  const reglas = [];
  for (const archivo of ['settings.json', 'settings.local.json']) {
    let texto;
    try {
      texto = readFileSync(join(raiz, '.claude', archivo), 'utf8');
    } catch {
      continue;
    }
    reglas.push(...(JSON.parse(texto.replace(/^\uFEFF/, '')).permissions?.ask ?? []));
  }
  return reglas.map((texto) => {
    const m = /^([^(]+)(?:\(([\s\S]*)\))?$/.exec(texto);
    return m && { texto, herramienta: m[1], patron: m[2] === '*' ? undefined : m[2] };
  }).filter(Boolean);
}

export function buscarRegla(entrada, reglas, { raiz, cwd }) {
  const { tool_name: herramienta, tool_input: datos = {} } = entrada;
  const edicion = reglas.filter((r) => r.herramienta === 'Edit');
  const ruta = (r) => edicion.find((e) => e.patron === undefined || casaRuta(e.patron, r, { raiz, cwd }));

  if (['Edit', 'Write', 'NotebookEdit'].includes(herramienta)) {
    const archivo = datos.file_path ?? datos.notebook_path;
    const regla = (archivo && ruta(archivo)) || reglas.find((r) => r.herramienta === herramienta && r.patron === undefined);
    return regla ? { regla, objeto: archivo } : null;
  }

  if (['Bash', 'PowerShell'].includes(herramienta) && typeof datos.command === 'string') {
    const ps = herramienta === 'PowerShell';
    for (const original of ordenes(datos.command)) {
      const orden = ps ? sinAlias(sinPrefijos(original)) : sinPrefijos(original);
      const regla = reglas.find((r) => r.herramienta === herramienta && (r.patron === undefined || casaOrden(r.patron, orden, ps)));
      if (regla) {
        // PowerShell no distingue `-d` de `-D`. Si la regla de Bash sí lo hace, esa orden está permitida allí.
        const soloMayusculas = ps && /^git /.test(orden) && !reglas.some((r) => ['Bash', 'PowerShell'].includes(r.herramienta) && (r.patron === undefined || casaOrden(r.patron, orden)));
        return { regla, objeto: orden, soloMayusculas };
      }
      for (const r of escritos(orden)) {
        const e = !/[$`%*]/.test(r) && ruta(r);
        if (e) return { regla: e, objeto: r };
      }
    }
    return null;
  }

  const regla = reglas.find((r) => r.patron === undefined && (casaOrden(r.herramienta, herramienta) || (r.herramienta.startsWith('mcp__') && herramienta.startsWith(`${r.herramienta}__`))));
  return regla ? { regla, objeto: herramienta } : null;
}

export function decidir(entrada, raiz = process.env.CLAUDE_PROJECT_DIR ?? entrada?.cwd ?? process.cwd()) {
  if (entrada?.permission_mode !== 'bypassPermissions') return null;
  const hallada = buscarRegla(entrada, leerReglas(raiz), { raiz, cwd: entrada.cwd ?? raiz });
  if (!hallada) return null;
  const objeto = String(hallada.objeto).slice(0, 160);
  if (hallada.soloMayusculas) return `«${objeto}»: en PowerShell la regla ${hallada.regla.texto} no distingue mayúsculas. Esta orden está permitida con la herramienta Bash: ejecútala ahí, sin cambiar las opciones.`;
  return `«${objeto}» necesita el permiso de la persona (regla ${hallada.regla.texto}) y en este modo no se le pregunta. No lo intentes por otra vía. Déjalo sin hacer, anótalo como pendiente con el comando o el cambio exacto y sigue con lo demás. Si la persona está delante y lo acaba de pedir, dile que salga de este modo con Mayús+Tab y lo repita: entonces se le preguntará.`;
}

async function principal() {
  let texto = '';
  for await (const trozo of process.stdin) texto += trozo;
  const motivo = decidir(JSON.parse(texto));
  if (!motivo) return;
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: motivo } }));
}

if (process.argv[1] && real(process.argv[1]) === real(fileURLToPath(import.meta.url))) await principal();
