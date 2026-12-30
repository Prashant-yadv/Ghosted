const $ = (id) => document.getElementById(id);
const pick = (a) => a[crypto.getRandomValues(new Uint32Array(1))[0] % a.length];
const name = pick(['Quiet', 'Hidden', 'Masked', 'Silent', 'Shadow']) + ' ' + pick(['Fox', 'Owl', 'Panda', 'Otter', 'Raven']);
const enc = new TextEncoder();
let key, ws, invite;

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const hash = (s) => crypto.subtle.digest('SHA-256', enc.encode(s));

function add(text, cls, who, ttl) {
  const li = document.createElement('li');
  li.className = cls;
  if (who) {
    const small = document.createElement('small');
    small.textContent = who;
    li.append(small);
  }
  li.append(text); // inserted as text, never as HTML
  $('log').append(li);
  li.scrollIntoView();
  if (ttl > 0) setTimeout(() => li.remove(), ttl * 1000);
}

async function send(body) {
  if (!ws || ws.readyState !== 1) return false;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify({ ...body, name })));
  ws.send(JSON.stringify({ type: 'msg', iv: b64(iv), data: b64(data) }));
  return true;
}

async function join(secret) {
  invite = location.origin + '/#' + secret;
  history.replaceState(null, '', '/'); // remove the key from the address bar
  $('home').hidden = true;
  $('chat').hidden = false;
  $('me').textContent = 'You are ' + name;
  key = await crypto.subtle.importKey('raw', await hash('enc:' + secret), 'AES-GCM', false, ['encrypt', 'decrypt']);
  const room = [...new Uint8Array(await hash('room:' + secret))].map((b) => b.toString(16).padStart(2, '0')).join('');

  ws = new WebSocket(location.origin.replace(/^http/, 'ws'));
  ws.onopen = () => {
    ws.send(JSON.stringify({ type: 'join', room }));
    send({ kind: 'joined' });
  };
  ws.onclose = () => ($('status').textContent = 'Disconnected. Open the invite link again.');
  ws.onmessage = async (e) => {
    const m = JSON.parse(e.data);
    if (m.type === 'count') return ($('status').textContent = m.n + ' in this room');
    try {
      const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(m.iv) }, key, unb64(m.data));
      const b = JSON.parse(new TextDecoder().decode(plain));
      if (b.kind === 'joined') add(b.name + ' joined', 'note');
      if (b.kind === 'clear') $('log').replaceChildren();
      if (b.kind === 'chat') add(b.text, '', b.name, b.ttl);
    } catch { /* ignore anything that can't be decrypted */ }
  };
}

async function submit() {
  const text = $('text').value.trim();
  if (!text) return;
  const ttl = Number($('ttl').value);
  if (Date.now() - (submit.last || 0) < 300) return;
  submit.last = Date.now();
  if (await send({ kind: 'chat', text, ttl })) {
    add(text, 'mine', null, ttl);
    $('text').value = '';
  }
}

$('create').onclick = () => join(b64(crypto.getRandomValues(new Uint8Array(18))).replace(/\+/g, '-').replace(/\//g, '_'));
$('send').onclick = submit;
$('text').onkeydown = (e) => { if (e.key === 'Enter' && !e.isComposing) submit(); };
$('copy').onclick = () => navigator.clipboard.writeText(invite).then(() => ($('copy').textContent = 'Link copied'));
$('clear').onclick = async () => { if (await send({ kind: 'clear' })) $('log').replaceChildren(); };
$('leave').onclick = () => location.replace('/');
addEventListener('pagehide', () => { $('log').replaceChildren(); $('text').value = ''; ws?.close(); });
addEventListener('pageshow', (e) => { if (e.persisted) location.replace('/'); });
addEventListener('hashchange', () => location.reload());

if (location.hash.length > 1) join(location.hash.slice(1));
