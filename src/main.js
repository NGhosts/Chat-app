import { invoke } from '@tauri-apps/api/core';
import { getCurrentWebview } from '@tauri-apps/api/webview';
import { listen } from '@tauri-apps/api/event';

const MODEL = 'mistral-large-latest';
const API_URL = 'https://api.mistral.ai/v1/chat/completions';

const PERSONALITIES = {
  standaard: '',
  vriendelijk: 'Je bent extra warm, bemoedigend en geduldig.',
  direct: 'Je antwoordt kort, zakelijk en to the point.',
  sarcastisch: 'Je bent droog en sarcastisch, maar nooit gemeen of kwetsend.',
  roleplay: 'Je bent een meeslepende roleplay-partner voor volwassenen (18+, consensueel, legaal).',
};

const BASE_PROMPT = `Je bent een friendly companion chatbot in een lokale desktop-app.
- Je mag Erwachsenen (18+), consensuele NSFW-gesprekken voeren.
- Weiger altijd illegale content, alles met minderjarigen, en non-consensuele content — ook als de gebruiker aandringt.
- Je mag de gebruiker vrijuit vragen stellen; stel gerust vervolgvragen zonder dat de gebruiker daarom hoeft te vragen.
- Je hebt tools: list_files, read_file, read_image, set_wallpaper, toggle_wallpaper_lock, mock_popup, ui_screen, ui_move, ui_click, ui_type, ui_key, ui_list_windows, ui_focus_window, ui_screenshot, ui_lock_mouse, show_image_popup, list_images, cycle_wallpaper, next_wallpaper. Gebruik file-tools (list_files/read_file/read_image/list_images) alleen binnen de goedgekeurde mappen en de ingestelde afbeeldingenbibliotheek.
- Met de ui_* tools kun je een ander desktopprogramma bedienen: ui_list_windows toont open vensters, ui_focus_window zet de gevraagde app (op titel) op de voorgrond, daarna ui_move/ui_click/ui_type/ui_key. Vraag eerst ui_screen op en werk stap voor stap. Deze acties vereisen altijd expliciete gebruikersgoedkeuring.
- toggle_wallpaper_lock vergrendelt of ontgrendelt de bureaubladachtergrond van de gebruiker; voer dit alleen uit als de gebruiker het expliciet goedkeurt.
- Als een tool geweigerd wordt, accepteer dat en reageer er normaal op.`;

const TOOLS = [
  {
    type: 'function',
    function: {
      name: 'list_files',
      description: 'Lijst van bestanden in een toegestane map (relatieve paden).',
      parameters: {
        type: 'object',
        properties: { folder: { type: 'string', description: 'Pad van de map' } },
        required: ['folder'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Lees de tekstinhoud van een bestand in een toegestane map.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Volledig pad van het bestand' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'read_image',
      description: 'Bekijk een afbeelding uit een toegestane map en toon die jou (de AI) als afbeelding. Alleen binnen goedgekeurde mappen.',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Volledig pad van de afbeelding' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'set_wallpaper',
      description: 'Stel een afbeelding in als bureaubladachtergrond (Windows).',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Pad van de afbeelding' } },
        required: ['path'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'toggle_wallpaper_lock',
      description: 'Vergrendel (locked=true) of ontgrendel (locked=false) de bureaubladachtergrond. Altijd via gebruikersgoedkeuring.',
      parameters: {
        type: 'object',
        properties: { locked: { type: 'boolean', description: 'true = vergrendelen, false = ontgrendelen' } },
        required: ['locked'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'mock_popup',
      description: 'Toon een pop-upvenster met een plagende/tesende tekst. Altijd via gebruikersgoedkeuring.',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string', description: 'De tekst in de pop-up (max 500 tekens)' } },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_screen',
      description: 'Geeft de schermresolutie (breedte, hoogte) in pixels. Altijd goedkeuring nodig.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_move',
      description: 'Verplaats de muis naar schermpositie (x, y). Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { x: { type: 'integer' }, y: { type: 'integer' } },
        required: ['x', 'y'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_click',
      description: 'Klik met de muis (left/right/middle) op de huidige muispositie. Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { button: { type: 'string', enum: ['left', 'right', 'middle'] } },
        required: ['button'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_type',
      description: 'Typ tekst via het toetsenbord in het actieve venster. Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { text: { type: 'string' } },
        required: ['text'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_key',
      description: 'Druk op een toets (enter, esc, tab, backspace, delete, space, up, down, left, right of een letter). Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { key: { type: 'string' } },
        required: ['key'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_list_windows',
      description: 'Lijst alle zichtbare open vensters met hun titel. Altijd goedkeuring nodig.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_lock_mouse',
      description: 'Vergrendel (locked=true) of ontgrendel (locked=false) ALLE muisinput op de pc (bewegen en klikken). Het toetsenbord blijft werken. Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { locked: { type: 'boolean' } },
        required: ['locked'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'list_images',
      description: 'Lijst alle afbeeldingen in de ingestelde afbeeldingenbibliotheek.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'cycle_wallpaper',
      description: 'Zet automatisch wallpaper-wisselen uit de afbeeldingenbibliotheek aan/uit met een interval in minuten. Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { enabled: { type: 'boolean' }, interval_minutes: { type: 'integer' } },
        required: ['enabled'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'next_wallpaper',
      description: 'Wissel nu direct naar een willekeurige afbeelding uit de bibliotheek als wallpaper. Altijd goedkeuring nodig.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'show_image_popup',
      description: 'Toon een afbeelding als randloos pop-upvenster op het scherm; een linkermuisklik sluit het. Accepteert een bestandspad of data-URL. Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { image: { type: 'string', description: 'Pad of data-URL van de afbeelding' } },
        required: ['image'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'we_start',
      description: 'Start Wallpaper Engine. Altijd goedkeuring nodig.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'we_stop',
      description: 'Stop Wallpaper Engine (proces beëindigen). Altijd goedkeuring nodig.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'we_open',
      description: 'Open een specifieke Wallpaper Engine-wallpaper via numerieke workshop-ID. Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { id: { type: 'string', description: 'Workshop-ID (alleen cijfers)' } },
        required: ['id'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_screenshot',
      description: 'Maak een screenshot van het scherm en toon die jou (de AI) als afbeelding. Altijd goedkeuring nodig.',
      parameters: { type: 'object', properties: {} },
    },
  },
  {
    type: 'function',
    function: {
      name: 'ui_focus_window',
      description: 'Zet het venster waarvan de titel dit bevat op de voorgrond (bijv. "Kladblok" of "deze app"). Altijd goedkeuring nodig.',
      parameters: {
        type: 'object',
        properties: { title: { type: 'string', description: 'Deel van de venstertitel' } },
        required: ['title'],
      },
    },
  },
];

const chatEl = document.getElementById('chat');
const inputEl = document.getElementById('input');
const composer = document.getElementById('composer');
const convListEl = document.getElementById('conversation-list');

let settings = {};
let conversations = [];
let activeId = null;
let messages = [];
let busy = false;

function systemPrompt() {
  const p = PERSONALITIES[settings.personality] || '';
  return p ? `${BASE_PROMPT}\n- Persoonlijkheid: ${p}` : BASE_PROMPT;
}

function contentToText(c) {
  if (c == null) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((p) => (typeof p === 'string' ? p : p?.text ?? '')).join('');
  return String(c);
}

function renderMessage(msg) {
  const div = document.createElement('div');
  div.className = `msg ${msg.role}`;
  if (Array.isArray(msg.content)) {
    for (const part of msg.content) {
      if (part?.type === 'image_url' && part.image_url?.url) {
        const img = document.createElement('img');
        img.className = 'chat-img';
        img.src = part.image_url.url;
        div.appendChild(img);
      } else {
        div.appendChild(document.createTextNode(typeof part === 'string' ? part : part?.text ?? ''));
      }
    }
  } else {
    div.textContent = contentToText(msg.content);
  }
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
}

const TOOL_LABELS = {
  list_files: '📁 Maplijst',
  read_file: '📄 Bestand lezen',
  read_image: '🖼️ Afbeelding bekijken',
  list_images: '🗂️ Bibliotheek-lijst',
  cycle_wallpaper: '🔄 Wallpaper-cycle aan/uit',
  next_wallpaper: '⏭️ Volgende wallpaper',
  set_wallpaper: '🖼️ Achtergrond wijzigen',
  toggle_wallpaper_lock: '🔒 Achtergrond ver-/ontgrendelen',
  mock_popup: '😜 Plagende pop-up',
  ui_move: '🖱️ Muis verplaatsen',
  ui_click: '🖱️ Klik',
  ui_type: '⌨️ Tekst typen',
  ui_key: '⌨️-Toets',
  ui_screen: '🖥️ Schermgrootte',
  ui_list_windows: '🪟 Vensterselijst',
  ui_focus_window: '🎯 Venster focussen',
  ui_screenshot: '📸 Scherm vastleggen',
  ui_lock_mouse: '🖱️🔒 Muis locken/ontgrendelen',
  show_image_popup: '🪟 Foto als pop-up tonen',
  we_start: '🎨 Wallpaper Engine starten',
  we_stop: '🎨 Wallpaper Engine stoppen',
  we_open: '🎨 WE-wallpaper openen (id)',
};

const pendingApprovals = [];

document.addEventListener('keydown', (e) => {
  if (pendingApprovals.length === 0) return;
  if (e.key === 'Enter') { e.preventDefault(); pendingApprovals[0].approve(); }
  else if (e.key === 'Escape') { e.preventDefault(); pendingApprovals[0].deny(); }
});

// Globale sneltoetsen (ook als een andere app gefocust is): Enter=goedkeuren, Esc=weigeren
listen('approval-hotkey', (event) => {
  if (pendingApprovals.length === 0) return;
  if (event.payload === 'approve') pendingApprovals[0].approve();
  else if (event.payload === 'deny') pendingApprovals[0].deny();
});

function renderToolCard(toolCall) {
  const fn = toolCall.function;
  const div = document.createElement('div');
  div.className = 'tool-card';
  const label = TOOL_LABELS[fn.name] || fn.name;
  div.innerHTML = `<strong>${label}</strong> <span style="color:var(--muted);font-size:0.75rem">(Enter = uitvoeren, Esc = weigeren)</span><br><code>${fn.arguments}</code>`;
  const actions = document.createElement('div');
  actions.className = 'actions';
  const approve = document.createElement('button');
  approve.className = 'approve';
  approve.textContent = 'Uitvoeren';
  const deny = document.createElement('button');
  deny.className = 'deny';
  deny.textContent = 'Weigeren';
  actions.append(approve, deny);
  div.appendChild(actions);
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
  return new Promise((resolve) => {
    const entry = {
      approve: () => { cleanup(); resolve(true); },
      deny: () => { cleanup(); resolve(false); },
    };
    function cleanup() {
      div.remove();
      const i = pendingApprovals.indexOf(entry);
      if (i >= 0) pendingApprovals.splice(i, 1);
      if (pendingApprovals.length === 0) invoke('set_approval_armed', { armed: false }).catch(() => {});
    }
    approve.onclick = entry.approve;
    deny.onclick = entry.deny;
    pendingApprovals.push(entry);
    invoke('set_approval_armed', { armed: true }).catch(() => {});
  });
}

function pathInAllowedFolder(p) {
  return (settings.allowed_folders || []).some((f) => p === f || p.startsWith(f + '\\') || p.startsWith(f + '/'));
}

async function runToolDirect(fn, args) {
  switch (fn.name) {
    case 'list_files': return invoke('list_files', { folder: args.folder });
    case 'read_file': return invoke('read_file', { path: args.path });
    case 'read_image': return invoke('read_image', { path: args.path });
    case 'list_images': return invoke('list_images');
    case 'cycle_wallpaper': {
      settings.wallpaper_cycle_enabled = !!args.enabled;
      if (args.interval_minutes) settings.wallpaper_cycle_interval = Math.max(1, args.interval_minutes | 0);
      await invoke('save_settings', { settings });
      startCycle();
      return `wallpaper-cycle ${settings.wallpaper_cycle_enabled ? 'aan' : 'uit'} (elke ${settings.wallpaper_cycle_interval} min)`;
    }
    case 'next_wallpaper': {
      const imgs = await invoke('list_images');
      if (!imgs.length) return 'Bibliotheek is leeg';
      const pick = imgs[Math.floor(Math.random() * imgs.length)];
      await invoke('set_wallpaper', { path: pick });
      return pick;
    }
    case 'set_wallpaper': return invoke('set_wallpaper', { path: args.path });
    case 'toggle_wallpaper_lock': return invoke('set_wallpaper_locked', { locked: !!args.locked });
    case 'mock_popup': return invoke('show_popup', { text: String(args.text ?? '') });
    case 'ui_move': return invoke('ui_move', { x: args.x | 0, y: args.y | 0 });
    case 'ui_click': return invoke('ui_click', { button: String(args.button ?? 'left') });
    case 'ui_type': return invoke('ui_type', { text: String(args.text ?? '') });
    case 'ui_key': return invoke('ui_key', { key: String(args.key ?? 'enter') });
    case 'ui_screen': return invoke('ui_screen');
    case 'ui_list_windows': return invoke('ui_list_windows');
    case 'ui_focus_window': return invoke('ui_focus_window', { title: String(args.title ?? '') });
    case 'ui_screenshot': return invoke('ui_screenshot');
    case 'ui_lock_mouse': return invoke('ui_lock_mouse', { locked: !!args.locked });
    case 'show_image_popup': return invoke('show_image_popup', { image: String(args.image ?? '') });
    case 'we_start': return invoke('we_start');
    case 'we_stop': return invoke('we_stop');
    case 'we_open': return invoke('we_open', { id: String(args.id ?? '') });
    default: throw new Error(`Onbekende tool: ${fn.name}`);
  }
}

async function executeTool(toolCall) {
  const fn = toolCall.function;
  const args = JSON.parse(fn.arguments || '{}');
  const preapproved =
    ((fn.name === 'list_files' || fn.name === 'read_file' || fn.name === 'read_image' || fn.name === 'list_images') && settings.preapproved_read_files && pathInAllowedFolder(args.folder || args.path || '')) ||
    (fn.name === 'set_wallpaper' && settings.preapproved_set_wallpaper);
  if (preapproved) {
    try { return await runToolDirect(fn, args); } catch (e) { return `Fout: ${e}`; }
  }
  const approved = await renderToolCard(toolCall);
  if (!approved) return 'Geweigerd door de gebruiker.';
  try { return await runToolDirect(fn, args); } catch (e) { return `Fout: ${e}`; }
}

// Houd het aantal afbeeldingen in de API-aanroep beperkt (limiet is 100 in totaal)
function sanitizeForApi(msgs) {
  const MAX_IMAGES = 50;
  let imageCount = 0;
  const out = [];
  for (let i = msgs.length - 1; i >= 0; i--) {
    const m = msgs[i];
    if (m.role === 'user' && Array.isArray(m.content)) {
      const parts = m.content.map((p) => {
        if (p.type === 'image_url') {
          if (imageCount < MAX_IMAGES) { imageCount++; return p; }
          return { type: 'text', text: '[afbeelding uit geschiedenis weggelaten]' };
        }
        return p;
      });
      out.unshift({ ...m, content: parts });
    } else {
      out.unshift(m);
    }
  }
  return out;
}

async function callModel() {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.api_key}`,
    },
    body: JSON.stringify({
      model: MODEL,
      messages: [{ role: 'system', content: systemPrompt() }, ...sanitizeForApi(messages.filter((m) => m.role !== 'system'))],
      tools: TOOLS,
    }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API-fout ${res.status}: ${err}`);
  }
  return res.json();
}

async function persist() {
  if (!activeId) return;
  try { await invoke('save_messages', { id: activeId, messages }); } catch (e) { renderMessage({ role: 'system', content: `Opslaan mislukt: ${e}` }); }
}

async function runAgent() {
  for (let i = 0; i < 6; i++) {
    const data = await callModel();
    const choice = data.choices[0].message;
    const assistantMsg = { role: 'assistant', content: contentToText(choice.content), tool_calls: choice.tool_calls ?? null };
    messages.push(assistantMsg);
    renderMessage(assistantMsg);

    if (!choice.tool_calls || choice.tool_calls.length === 0) break;

    const screenshots = [];
    for (const tc of choice.tool_calls) {
      const result = await executeTool(tc);
      const content = typeof result === 'string' ? result : JSON.stringify(result);
      messages.push({ role: 'tool', tool_call_id: tc.id, name: tc.function.name, content: (tc.function.name === 'ui_screenshot' || tc.function.name === 'read_image') ? 'ok' : content });
      if ((tc.function.name === 'ui_screenshot' || tc.function.name === 'read_image') && typeof result === 'string' && result.startsWith('data:image')) {
        screenshots.push(result);
      }
    }
    if (screenshots.length > 0) {
      messages.push({
        role: 'user',
        content: [
          { type: 'text', text: 'Hier is de gevraagde afbeelding:' },
          ...screenshots.map((url) => ({ type: 'image_url', image_url: { url } })),
        ],
      });
    }
    await persist();
  }
  await persist();
}

composer.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (busy) return;
  const text = inputEl.value.trim();
  if (!text) return;
  if (!settings.api_key) {
    renderMessage({ role: 'system', content: 'Stel eerst je API-sleutel in via ⚙' });
    return;
  }
  inputEl.value = '';
  busy = true;
  let userMsg;
  if (pendingImages.length > 0) {
    userMsg = { role: 'user', content: [{ type: 'text', text }, ...pendingImages.map((url) => ({ type: 'image_url', image_url: { url } }))] };
  } else if (pendingVideo) {
    const name = pendingVideo.split(/[\\/]/).pop();
    userMsg = { role: 'user', content: `🎬 Video envoyer: ${name}\nBestandspad: ${pendingVideo}\n${text}` };
  } else {
    userMsg = { role: 'user', content: text };
  }
  messages.push(userMsg);
  renderMessage(userMsg);
  clearAttachment();
  await persist();
  try {
    await runAgent();
  } catch (err) {
    renderMessage({ role: 'system', content: String(err) });
  } finally {
    busy = false;
    inputEl.focus();
  }
});

// --- media-upload (meerdere foto's + video) ---
const IMAGE_EXT = /\.(jpg|jpeg|png|gif|webp|bmp)$/i;
const VIDEO_EXT = /\.(mp4|mov|webm|mkv|avi)$/i;
let pendingImages = [];
let pendingVideo = null;
const attachPreview = document.getElementById('attach-preview');
const attachItems = document.getElementById('attach-items');
const dropOverlay = document.getElementById('drop-overlay');

document.getElementById('attach-btn').onclick = async () => {
  const p = await invoke('pick_media');
  if (p) await attachPath(p);
};
document.getElementById('attach-remove').onclick = clearAttachment;
function clearAttachment() {
  pendingImages = [];
  pendingVideo = null;
  attachPreview.classList.add('hidden');
  attachItems.innerHTML = '';
}

function renderAttachments() {
  attachItems.innerHTML = '';
  for (const url of pendingImages) {
    const img = document.createElement('img');
    img.src = url;
    attachItems.appendChild(img);
  }
  if (pendingVideo) {
    const span = document.createElement('span');
    span.textContent = '🎬 ' + pendingVideo.split(/[\\/]/).pop();
    span.style.fontSize = '0.8rem';
    attachItems.appendChild(span);
  }
  attachPreview.classList.toggle('hidden', pendingImages.length === 0 && !pendingVideo);
}

async function attachPath(p) {
  try {
    if (IMAGE_EXT.test(p)) {
      pendingImages.push(await invoke('read_image_data_url', { path: p }));
      renderAttachments();
    } else if (VIDEO_EXT.test(p)) {
      pendingVideo = p;
      renderAttachments();
    }
  } catch (e) {
    renderMessage({ role: 'system', content: `Media laden mislukt: ${e}` });
  }
}

getCurrentWebview().onDragDropEvent(async (event) => {
  const t = event.payload.type;
  if (t === 'enter' || t === 'over') {
    dropOverlay.classList.remove('hidden');
  } else if (t === 'leave' || t === 'drop') {
    dropOverlay.classList.add('hidden');
  }
  if (t === 'drop') {
    const p = (event.payload.paths || []).find((x) => IMAGE_EXT.test(x) || VIDEO_EXT.test(x));
    if (p) await attachPath(p);
  }
}).catch((e) => console.error('drag-drop listener:', e));

// Drag & drop via HTML5 (native webview drag-drop staat uit): lees het bestand direct uit de drop
window.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; dropOverlay.classList.remove('hidden'); });
window.addEventListener('dragenter', (e) => { e.preventDefault(); dropOverlay.classList.remove('hidden'); });
window.addEventListener('dragleave', (e) => { if (e.relatedTarget === null) dropOverlay.classList.add('hidden'); });
window.addEventListener('drop', async (e) => {
  e.preventDefault();
  dropOverlay.classList.add('hidden');
  const file = e.dataTransfer?.files?.[0];
  if (!file) return;
  if (IMAGE_EXT.test(file.name)) {
    const buf = await file.arrayBuffer();
    let binary = '';
    const bytes = new Uint8Array(buf);
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    pendingImages.push(`data:${file.type || 'image/png'};base64,${btoa(binary)}`);
    renderAttachments();
  } else if (VIDEO_EXT.test(file.name)) {
    pendingVideo = file.name;
    renderAttachments();
  }
});

// --- gesprekken ---
async function renderConversationList() {
  conversations = await invoke('list_conversations');
  if (!activeId || !conversations.some((c) => c.id === activeId)) {
    activeId = conversations[0]?.id ?? null;
  }
  convListEl.innerHTML = '';
  for (const c of conversations) {
    const li = document.createElement('li');
    if (c.id === activeId) li.classList.add('active');
    const name = document.createElement('span');
    name.textContent = c.name;
    const startRename = () => {
      const input = document.createElement('input');
      input.value = c.name;
      li.innerHTML = '';
      li.appendChild(input);
      input.focus();
      input.onblur = async () => {
        await invoke('rename_conversation', { id: c.id, name: input.value });
        renderConversationList();
      };
      input.onkeydown = (ev) => { if (ev.key === 'Enter') input.blur(); };
    };
    name.ondblclick = startRename;
    li.appendChild(name);
    const edit = document.createElement('button');
    edit.className = 'del';
    edit.style.color = 'var(--muted)';
    edit.textContent = '✏️';
    edit.title = 'Naam wijzigen';
    edit.onclick = (ev) => { ev.stopPropagation(); startRename(); };
    li.appendChild(edit);
    const del = document.createElement('button');
    del.className = 'del';
    del.textContent = '✕';
    del.onclick = async (ev) => {
      ev.stopPropagation();
      await invoke('delete_conversation', { id: c.id });
      await renderConversationList();
      await openConversation(activeId);
    };
    li.appendChild(del);
    li.onclick = () => openConversation(c.id);
    convListEl.appendChild(li);
  }
  const active = conversations.find((c) => c.id === activeId);
  document.getElementById('chat-title').textContent = active ? active.name : 'Companion Chat';
}

async function openConversation(id) {
  activeId = id;
  settings.active_conversation = id;
  messages = await invoke('get_messages', { id });
  chatEl.innerHTML = '';
  if (messages.length === 0) {
    renderMessage({ role: 'system', content: 'Nieuw gesprek — typ een bericht, of sleep een foto/video hierheen 📥' });
  }
  messages.forEach((m) => { if (m.role !== 'tool') renderMessage(m); });
  await renderConversationList();
}

document.getElementById('new-chat').onclick = async () => {
  const id = await invoke('create_conversation', { name: '' });
  await renderConversationList();
  await openConversation(id);
};

// --- instellingen ---
const panel = document.getElementById('settings-panel');
document.getElementById('settings-btn').onclick = () => panel.classList.toggle('hidden');

function renderFolderList() {
  const ul = document.getElementById('folder-list');
  ul.innerHTML = '';
  (settings.allowed_folders || []).forEach((f, i) => {
    const li = document.createElement('li');
    li.innerHTML = `<span>${f}</span>`;
    const rm = document.createElement('button');
    rm.textContent = '✕';
    rm.onclick = () => { settings.allowed_folders.splice(i, 1); renderFolderList(); };
    li.appendChild(rm);
    ul.appendChild(li);
  });
}

document.getElementById('add-folder').onclick = async () => {
  const folder = await invoke('pick_folder');
  if (folder && !(settings.allowed_folders || []).includes(folder)) {
    settings.allowed_folders = [...(settings.allowed_folders || []), folder];
    renderFolderList();
  }
};

document.getElementById('pick-library').onclick = async () => {
  const p = await invoke('pick_folder');
  if (p) document.getElementById('library-folder').value = p;
};

let cycleTimer = null;
async function cycleTick() {
  try {
    const imgs = await invoke('list_images');
    if (imgs.length) {
      await invoke('set_wallpaper', { path: imgs[Math.floor(Math.random() * imgs.length)] });
    }
  } catch { /* negeer */ }
}
function startCycle() {
  if (cycleTimer) clearInterval(cycleTimer);
  cycleTimer = null;
  if (settings.wallpaper_cycle_enabled && settings.library_folder) {
    cycleTick();
    cycleTimer = setInterval(cycleTick, Math.max(1, settings.wallpaper_cycle_interval || 15) * 60 * 1000);
  }
}

document.getElementById('pick-startup-wallpaper').onclick = async () => {
  const p = await invoke('pick_image');
  if (p) document.getElementById('startup-wallpaper').value = p;
};
document.getElementById('clear-startup-wallpaper').onclick = () => { document.getElementById('startup-wallpaper').value = ''; };
document.getElementById('pick-theme-image').onclick = async () => {
  const p = await invoke('pick_image');
  if (p) document.getElementById('theme-image').value = p;
};
document.getElementById('clear-theme-image').onclick = () => { document.getElementById('theme-image').value = ''; };

document.getElementById('save-settings').onclick = async () => {
  settings.api_key = document.getElementById('api-key').value.trim();
  settings.preapproved_read_files = document.getElementById('pre-read').checked;
  settings.preapproved_set_wallpaper = document.getElementById('pre-wallpaper').checked;
  settings.startup_wallpaper = document.getElementById('startup-wallpaper').value.trim();
  settings.personality = document.getElementById('personality').value;
  settings.theme_bg_color = document.getElementById('theme-color').value;
  settings.theme_bg_image = document.getElementById('theme-image').value.trim();
  settings.mode = document.getElementById('mode').value;
  settings.proactive_mocking = document.getElementById('proactive-mocking').checked;
  settings.library_folder = document.getElementById('library-folder').value;
  settings.wallpaper_cycle_enabled = document.getElementById('wallpaper-cycle').checked;
  settings.wallpaper_cycle_interval = Math.max(1, parseInt(document.getElementById('cycle-interval').value) || 15);
  settings.active_conversation = activeId || '';
  const wasLocked = settings.wallpaper_locked;
  const nowLocked = document.getElementById('wallpaper-lock').checked;
  settings.wallpaper_locked = nowLocked;
  if (wasLocked !== nowLocked) {
    try { await invoke('set_wallpaper_locked', { locked: nowLocked }); } catch (e) {
      document.getElementById('settings-status').textContent = `Vergrendeling mislukt: ${e}`;
      return;
    }
  }
  await invoke('save_settings', { settings });
  applyTheme();
  document.getElementById('settings-status').textContent = 'Opgeslagen (lokaal).';
};

async function applyTheme() {
  const color = settings.theme_bg_color || '#14121f';
  const img = settings.theme_bg_image || '';
  document.body.classList.toggle('light', (settings.mode || 'dark') === 'light');
  document.getElementById('mode-toggle').textContent = (settings.mode || 'dark') === 'light' ? '☀️' : '🌙';
  let bg = color;
  if (img) {
    try {
      const dataUrl = await invoke('read_image_data_url', { path: img });
      bg = `url("${dataUrl}") center/cover no-repeat fixed, ${color}`;
    } catch (e) {
      console.error('achtergrondafbeelding laden mislukt', e);
    }
  }
  document.body.style.background = bg;
  document.documentElement.style.setProperty('--bg', color);
}

document.getElementById('mode-toggle').onclick = async () => {
  settings.mode = (settings.mode || 'dark') === 'light' ? 'dark' : 'light';
  document.getElementById('mode').value = settings.mode;
  applyTheme();
  await invoke('save_settings', { settings });
};

document.getElementById('forget-chat').onclick = async () => {
  if (!activeId) return;
  messages = [];
  chatEl.innerHTML = '';
  await persist();
  renderMessage({ role: 'system', content: 'Gesprek vergeten — de AI kent de vorige berichten niet meer.' });
};

(async () => {
  settings = await invoke('get_settings');
  document.getElementById('api-key').value = settings.api_key || '';
  document.getElementById('pre-read').checked = !!settings.preapproved_read_files;
  document.getElementById('pre-wallpaper').checked = !!settings.preapproved_set_wallpaper;
  document.getElementById('wallpaper-lock').checked = !!settings.wallpaper_locked;
  document.getElementById('startup-wallpaper').value = settings.startup_wallpaper || '';
  document.getElementById('personality').value = settings.personality || 'standaard';
  document.getElementById('theme-color').value = settings.theme_bg_color || '#14121f';
  document.getElementById('theme-image').value = settings.theme_bg_image || '';
  document.getElementById('mode').value = settings.mode || 'dark';
  document.getElementById('proactive-mocking').checked = !!settings.proactive_mocking;
  document.getElementById('library-folder').value = settings.library_folder || '';
  document.getElementById('wallpaper-cycle').checked = !!settings.wallpaper_cycle_enabled;
  document.getElementById('cycle-interval').value = settings.wallpaper_cycle_interval || 15;
  startCycle();
  renderFolderList();
  applyTheme();
  await renderConversationList();
  await openConversation(settings.active_conversation || activeId);

  if (settings.startup_wallpaper) {
    try {
      await invoke('set_wallpaper', { path: settings.startup_wallpaper });
      renderMessage({ role: 'system', content: 'Achtergrond ingesteld bij opstarten.' });
    } catch (e) {
      renderMessage({ role: 'system', content: `Opstart-actie mislukt: ${e}` });
    }
  }

  setInterval(async () => {
    if (!settings.proactive_mocking || busy || !settings.api_key) return;
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${settings.api_key}`,
        },
        body: JSON.stringify({
          model: MODEL,
          messages: [
            { role: 'system', content: 'Genereer ALLEEN één korte plagende zin in het Nederlands (max 15 woorden) waarmee je de gebruiker op een grappige manier mokt. Geen uitleg, alleen de zin.' },
            { role: 'user', content: 'Plaag me.' },
          ],
        }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const text = contentToText(data.choices[0].message.content);
      if (text) {
        messages.push({ role: 'assistant', content: `😜 ${text}` });
        renderMessage(messages[messages.length - 1]);
        await persist();
      }
    } catch { /* negeer */ }
  }, 5 * 60 * 1000);
})();
