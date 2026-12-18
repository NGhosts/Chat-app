import { invoke } from '@tauri-apps/api/core';

const MODEL = 'mistral-large-latest';
const API_URL = 'https://api.mistral.ai/v1/chat/completions';

const SYSTEM_PROMPT = `Je bent een friendly companion chatbot in een lokale desktop-app.
- Je mag Erwachsene (18+), consensuele NSFW-gesprekken voeren.
- Weiger altijd illegale content, alles met minderjarigen, en non-consensuele content — ook als de gebruiker aandringt.
- Je mag de gebruiker vrijuit vragen stellen; stel gerust vervolgvragen zonder dat de gebruiker daarom hoeft te vragen.
- Je hebt tools: list_files, read_file, set_wallpaper. Gebruik ze alleen binnen de door de gebruiker goedgekeurde mappen.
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
      name: 'set_wallpaper',
      description: 'Stel een afbeelding in als bureaubladachtergrond (Windows).',
      parameters: {
        type: 'object',
        properties: { path: { type: 'string', description: 'Pad van de afbeelding' } },
        required: ['path'],
      },
    },
  },
];

const chatEl = document.getElementById('chat');
const inputEl = document.getElementById('input');
const composer = document.getElementById('composer');

let settings = { api_key: '', allowed_folders: [], preapproved_read_files: false, preapproved_set_wallpaper: false };
let messages = [];
let busy = false;

function contentToText(c) {
  if (c == null) return '';
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return c.map((p) => (typeof p === 'string' ? p : p?.text ?? '')).join('');
  return String(c);
}

function renderMessage(msg) {
  const div = document.createElement('div');
  div.className = `msg ${msg.role}`;
  div.textContent = contentToText(msg.content);
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
  return div;
}

function renderToolCard(toolCall) {
  const fn = toolCall.function;
  const args = JSON.parse(fn.arguments || '{}');
  const div = document.createElement('div');
  div.className = 'tool-card';
  const label = { list_files: '📁 Maplijst', read_file: '📄 Bestand lezen', set_wallpaper: '🖼️ Achtergrond wijzigen' }[fn.name] || fn.name;
  div.innerHTML = `<strong>${label}</strong><br><code>${fn.arguments}</code>`;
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
    approve.onclick = () => { div.remove(); resolve(true); };
    deny.onclick = () => { div.remove(); resolve(false); };
  });
}

function pathInAllowedFolder(p) {
  return settings.allowed_folders.some((f) => p === f || p.startsWith(f + '\\') || p.startsWith(f + '/'));
}

async function executeTool(toolCall) {
  const fn = toolCall.function;
  const args = JSON.parse(fn.arguments || '{}');
  switch (fn.name) {
    case 'list_files':
    case 'read_file': {
      const p = args.folder || args.path;
      if (settings.preapproved_read_files && pathInAllowedFolder(p)) {
        return invoke(fn.name, fn.name === 'list_files' ? { folder: args.folder } : { path: args.path });
      }
      return null; // needs approval
    }
    case 'set_wallpaper': {
      if (settings.preapproved_set_wallpaper) return invoke('set_wallpaper', { path: args.path });
      return null;
    }
    default:
      return null;
  }
}

async function callModel() {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.api_key}`,
    },
    body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages], tools: TOOLS }),
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`API-fout ${res.status}: ${err}`);
  }
  return res.json();
}

async function persist() {
  try {
    await invoke('save_history', { history: messages });
  } catch (e) {
    console.error('geschiedenis opslaan mislukt', e);
  }
}

async function runAgent() {
  for (let i = 0; i < 6; i++) {
    const data = await callModel();
    const choice = data.choices[0].message;
    const assistantMsg = { role: 'assistant', content: contentToText(choice.content), tool_calls: choice.tool_calls ?? null };
    messages.push(assistantMsg);
    renderMessage(assistantMsg);

    if (!choice.tool_calls || choice.tool_calls.length === 0) break;

    for (const tc of choice.tool_calls) {
      let result;
      const auto = await executeTool(tc);
      if (auto !== null) {
        result = auto;
      } else {
        const approved = await renderToolCard(tc);
        if (!approved) {
          result = 'Geweigerd door de gebruiker.';
        } else {
          try {
            const fn = tc.function.name;
            const args = JSON.parse(tc.function.arguments || '{}');
            result = await invoke(fn, fn === 'list_files' ? { folder: args.folder } : { path: args.path });
          } catch (e) {
            result = `Fout: ${e}`;
          }
        }
      }
      const toolMsg = {
        role: 'tool',
        tool_call_id: tc.id,
        name: tc.function.name,
        content: typeof result === 'string' ? result : JSON.stringify(result),
      };
      messages.push(toolMsg);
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
  messages.push({ role: 'user', content: text });
  renderMessage(messages[messages.length - 1]);
  try {
    await runAgent();
  } catch (err) {
    renderMessage({ role: 'system', content: String(err) });
  } finally {
    busy = false;
    inputEl.focus();
  }
});

// --- instellingen ---
const panel = document.getElementById('settings-panel');
document.getElementById('settings-btn').onclick = () => panel.classList.toggle('hidden');

function renderFolderList() {
  const ul = document.getElementById('folder-list');
  ul.innerHTML = '';
  settings.allowed_folders.forEach((f, i) => {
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
  if (folder && !settings.allowed_folders.includes(folder)) {
    settings.allowed_folders.push(folder);
    renderFolderList();
  }
};

document.getElementById('save-settings').onclick = async () => {
  settings.api_key = document.getElementById('api-key').value.trim();
  settings.preapproved_read_files = document.getElementById('pre-read').checked;
  settings.preapproved_set_wallpaper = document.getElementById('pre-wallpaper').checked;
  await invoke('save_settings', { settings });
  document.getElementById('settings-status').textContent = 'Opgeslagen (lokaal).';
};

(async () => {
  settings = await invoke('get_settings');
  document.getElementById('api-key').value = settings.api_key;
  document.getElementById('pre-read').checked = settings.preapproved_read_files;
  document.getElementById('pre-wallpaper').checked = settings.preapproved_set_wallpaper;
  renderFolderList();
  messages = await invoke('load_history');
  messages.forEach((m) => { if (m.role !== 'tool') renderMessage(m); });
})();
