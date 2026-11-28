import type { Metadata } from "next";

export const metadata: Metadata = {
  alternates: { canonical: "/owner" },
  title: "Owner Studio — Witchcraft",
};

type IdentityView = {
  authenticated?: boolean;
  principal?: { email?: string; subject?: string };
  loginUrl?: string;
  logoutUrl?: string;
};

export default function OwnerPage() {
  return (
    <!DOCTYPE html>
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Owner Studio — Witchcraft</title>
        <style>
          * { box-sizing: border-box; margin: 0; padding: 0; }
          html, body { background: #0a0a0b; color: #e8e8ea; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; height: 100%; }
          body { display: flex; flex-direction: column; min-height: 100vh; }
          header { padding: 1.25rem 1.5rem; border-bottom: 1px solid #222; background: #0a0a0b; }
          header h1 { font-size: 1rem; letter-spacing: 0.05em; text-transform: uppercase; color: #a1a1aa; }
          header .owner-tag { display: inline-block; margin-left: 0.75rem; font-size: 0.75rem; padding: 0.15rem 0.5rem; border: 1px solid #4ade80; color: #4ade80; border-radius: 999px; }
          main { flex: 1; padding: 1.5rem; max-width: 900px; margin: 0 auto; width: 100%; }
          .card { background: #141416; border: 1px solid #2a2a2e; border-radius: 12px; padding: 1.25rem; margin-bottom: 1rem; }
          .card h2 { font-size: 0.875rem; text-transform: uppercase; letter-spacing: 0.05em; color: #a1a1aa; margin-bottom: 0.75rem; }
          label { display: block; font-size: 0.8rem; color: #a1a1aa; margin-bottom: 0.35rem; font-weight: 600; }
          input[type=text], input[type=number], select, textarea { width: 100%; background: #0a0a0b; border: 1px solid #3a3a3e; color: #e8e8ea; padding: 0.5rem 0.75rem; border-radius: 8px; font-size: 0.9rem; margin-bottom: 0.75rem; }
          input[type=file] { width: 100%; padding: 0.5rem; border: 1px dashed #3a3a3e; border-radius: 8px; background: #0a0a0b; color: #e8e8ea; margin-bottom: 0.75rem; }
          button { background: #16161a; border: 1px solid #3a3a3e; color: #e8e8ea; padding: 0.55rem 1.1rem; border-radius: 8px; font-size: 0.9rem; cursor: pointer; margin-right: 0.5rem; margin-bottom: 0.5rem; }
          button:hover { border-color: #52525b; }
          button.primary { background: #4ade80; color: #0a0a0b; border-color: #4ade80; font-weight: 600; }
          button.primary:hover { background: #86efac; }
          button.danger { background: #7f1d1d; border-color: #7f1d1d; color: #fecaca; }
          button.danger:hover { background: #991b1b; }
          button:disabled { opacity: 0.5; cursor: not-allowed; }
          .row { display: flex; gap: 1rem; flex-wrap: wrap; }
          .col { flex: 1; min-width: 240px; }
          .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 1rem; margin-top: 1rem; }
          .thumb { position: relative; aspect-ratio: 9/16; background: #0a0a0b; border: 1px solid #2a2a2e; border-radius: 8px; overflow: hidden; }
          .thumb img { width: 100%; height: 100%; object-fit: cover; display: block; }
          .thumb-label { position: absolute; bottom: 0; left: 0; right: 0; background: rgba(0,0,0,0.6); padding: 0.4rem; font-size: 0.75rem; color: #e8e8ea; border-bottom: none; }
          .thumb-badge { position: absolute; top: 0.25rem; left: 0.25rem; font-size: 0.65rem; padding: 0.15rem 0.4rem; border-radius: 4px; background: rgba(0,0,0,0.7); color: #4ade80; border: 1px solid #4ade80; }
          .status { font-size: 0.8rem; color: #a1a1aa; margin: 0.5rem 0; }
          .status.ok { color: #4ade80; }
          .status.err { color: #f87171; }
          .notice { background: #1a1a1e; border: 1px solid #3a3a3e; border-radius: 8px; padding: 1rem; margin-bottom: 1rem; font-size: 0.85rem; color: #a1a1aa; }
          .notice.owner { border-color: #4ade80; color: #4ade80; }
          .hidden { display: none; }
          .spinner { display: inline-block; width: 1rem; height: 1rem; border: 2px solid #333; border-top-color: #4ade80; border-radius: 50%; animation: spin 0.8s linear infinite; vertical-align: middle; margin-right: 0.5rem; }
          @keyframes spin { to { transform: rotate(360deg); } }
          .before-after { display: flex; gap: 1rem; margin-top: 1rem; }
          .before-after .panel { flex: 1; border: 1px solid #2a2a2e; border-radius: 8px; overflow: hidden; background: #0a0a0b; }
          .before-after .panel-header { padding: 0.5rem; background: #141416; border-bottom: 1px solid #2a2a2e; font-size: 0.75rem; text-transform: uppercase; color: #a1a1aa; }
          .login-msg { text-align: center; padding: 3rem; }
          .login-msg a { color: #4ade80; text-decoration: none; }
          .login-msg a:hover { text-decoration: underline; }
        </style>
      </head>
      <body>
        <header>
          <h1>Owner Studio<span className="owner-tag">OWNER ONLY</span></h1>
        </header>
        <main>
          <div id="identity" className="login-msg hidden">
            <p>Not signed in. <a id="loginLink" href="#">Sign in with Google</a> to access the owner studio.</p>
          </div>
          <div id="not-owner" className="login-msg hidden">
            <p>Signed in, but this surface is restricted to the studio owner.</p>
            <button onclick="location.href='/api/auth/logout'">Sign out</button>
          </div>
          <div id="studio" className="hidden">
            <div className="notice owner">
              <strong>Owner studio.</strong> Sogni Dark Beast Krea 2 v3 generation, image retouch, split diptych, and before/after tools. Results are stored in your private R2 library and never appear in public galleries.
            </div>

            <div className="card">
              <h2>Sogni Image Generation</h2>
              <label>Prompt</label>
              <textarea id="sogniPrompt" rows="3" placeholder="Editorial portrait, Japanese woman, floral lingerie, chrisascuro lighting, 9:16..."></textarea>
              <div className="row">
                <div className="col">
                  <label>Width</label>
                  <input type="number" id="sogniWidth" value="1024" min="256" max="2048" step="64" />
                </div>
                <div className="col">
                  <label>Height</label>
                  <input type="number" id="sogniHeight" value="1024" min="256" max="2048" step="64" />
                </div>
                <div className="col">
                  <label>Steps</label>
                  <input type="number" id="sogniSteps" value="12" min="1" max="50" />
                </div>
              </div>
              <button className="primary" id="sogniGenerate">Generate</button>
              <div id="sogniStatus" className="status"></div>
              <div id="sogniTask" className="hidden"></div>
            </div>

            <div className="card">
              <h2>Image Retouch</h2>
              <label>Image file</label>
              <input type="file" id="retouchFile" accept="image/*" />
              <div className="row">
                <div className="col">
                  <label>Brightness</label>
                  <input type="range" id="retouchBrightness" min="0.5" max="1.5" step="0.1" value="1.1" />
                </div>
                <div className="col">
                  <label>Contrast</label>
                  <input type="range" id="retouchContrast" min="0.5" max="1.5" step="0.1" value="1.15" />
                </div>
                <div className="col">
                  <label>Saturation</label>
                  <input type="range" id="retouchSaturation" min="0" max="2" step="0.1" value="1.05" />
                </div>
              </div>
              <button className="primary" id="retouchRun">Retouch</button>
              <div id="retouchStatus" className="status"></div>
              <div id="retouchResult" className="hidden"></div>
            </div>

            <div className="card">
              <h2>Split Diptych (Before / After)</h2>
              <label>Diptych image file</label>
              <input type="file" id="splitFile" accept="image/*" />
              <div className="row">
                <div className="col">
                  <label>Left panel label</label>
                  <input type="text" id="splitLeftLabel" value="Before" />
                </div>
                <div className="col">
                  <label>Right panel label</label>
                  <input type="text" id="splitRightLabel" value="After" />
                </div>
              </div>
              <button className="primary" id="splitRun">Split</button>
              <div id="splitStatus" className="status"></div>
              <div id="splitResult" className="before-after hidden"></div>
            </div>

            <div className="card">
              <h2>Before / After Gallery</h2>
              <div id="gallery" className="grid"></div>
              <button id="refreshGallery">Refresh</button>
            </div>
          </div>
        </main>
        <script>
          const identityEl = document.getElementById('identity');
          const notOwnerEl = document.getElementById('not-owner');
          const studioEl = document.getElementById('studio');
          const loginLink = document.getElementById('loginLink');

          async function loadIdentity() {
            const res = await fetch('/api/identity', { credentials: 'include' });
            const view = await res.json();
            loginLink.href = view.loginUrl || '/auth/login';
            if (!view.authenticated) {
              identityEl.className = 'login-msg';
              studioEl.className = 'hidden';
              notOwnerEl.className = 'hidden';
            } else {
              identityEl.className = 'hidden';
              notOwnerEl.className = 'hidden';
              studioEl.className = '';
              loadGallery();
            }
          }
          loadIdentity();

          /* ---------- Sogni ---------- */
          document.getElementById('sogniGenerate').onclick = async () => {
            const status = document.getElementById('sogniStatus');
            const taskBox = document.getElementById('sogniTask');
            status.textContent = 'Submitting...';
            status.className = 'status';
            taskBox.className = 'hidden';
            const body = {
              prompt: document.getElementById('sogniPrompt').value,
              width: parseInt(document.getElementById('sogniWidth').value) || 1024,
              height: parseInt(document.getElementById('sogniHeight').value) || 1024,
              steps: parseInt(document.getElementById('sogniSteps').value) || 12,
            };
            const res = await fetch('/api/sogni/generate', { method: 'POST', credentials: 'include', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
            const data = await res.json();
            if (!res.ok || data.error) { status.textContent = 'Error: ' + (data.error || res.status); status.className = 'status err'; return; }
            status.textContent = 'Submitted. Polling...';
            taskBox.className = '';
            taskBox.innerHTML = '<div>Task: <code>' + data.taskId + '</code></div>';
            pollSogni(data.taskId);
          };

          async function pollSogni(taskId) {
            const status = document.getElementById('sogniStatus');
            const taskBox = document.getElementById('sogniTask');
            for (let i = 0; i < 60; i++) {
              await new Promise(r => setTimeout(r, 3000));
              const res = await fetch('/api/sogni/status?taskId=' + encodeURIComponent(taskId), { credentials: 'include' });
              const data = await res.json();
              if (data.status === 'completed') {
                status.textContent = 'Done.';
                status.className = 'status ok';
                const imgs = data.images || [];
                taskBox.innerHTML += '<div style="margin-top:0.75rem">' + imgs.map(u => '<a href="' + u + '" target="_blank" style="color:#4ade80">Open result</a> | <a href="' + u + '" download style="color:#a1a1aa;margin-left:0.5rem">Download</a>').join('<br>') + '</div>';
                loadGallery();
                return;
              }
              if (data.status === 'failed') {
                status.textContent = 'Failed: ' + (data.error || 'unknown');
                status.className = 'status err';
                return;
              }
            }
            status.textContent = 'Still running — poll again later.';
            status.className = 'status';
          }

          /* ---------- Retouch (client-side Canvas) ---------- */
          document.getElementById('retouchRun').onclick = () => {
            const file = document.getElementById('retouchFile').files[0];
            if (!file) return alert('Select an image.');
            const img = new Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              canvas.width = img.width; canvas.height = img.height;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(img, 0, 0);
              const brightness = parseFloat(document.getElementById('retouchBrightness').value);
              const contrast = parseFloat(document.getElementById('retouchContrast').value);
              const saturation = parseFloat(document.getElementById('retouchSaturation').value);
              const id = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const d = id.data;
              for (let i = 0; i < d.length; i += 4) {
                let r = d[i], g = d[i+1], b = d[i+2];
                r = Math.min(255, Math.max(0, (r - 128) * contrast + 128) * brightness);
                g = Math.min(255, Math.max(0, (g - 128) * contrast + 128) * brightness);
                b = Math.min(255, Math.max(0, (b - 128) * contrast + 128) * brightness);
                const gray = 0.299*r + 0.587*g + 0.114*b;
                r = gray + (r - gray) * saturation;
                g = gray + (g - gray) * saturation;
                b = gray + (b - gray) * saturation;
                d[i] = Math.min(255, Math.max(0, r));
                d[i+1] = Math.min(255, Math.max(0, g));
                d[i+2] = Math.min(255, Math.max(0, b));
              }
              ctx.putImageData(id, 0, 0);
              const result = document.getElementById('retouchResult');
              const status = document.getElementById('retouchStatus');
              const existing = result.querySelector('img');
              if (existing) result.removeChild(existing);
              const el = document.createElement('img');
              el.src = canvas.toDataURL('image/jpeg', 0.92);
              el.style.maxWidth = '100%'; el.style.border = '1px solid #3a3a3e'; el.style.borderRadius = '8px'; el.style.marginTop = '0.75rem';
              result.appendChild(el);
              result.className = '';
              status.textContent = 'Retouched.';
              status.className = 'status ok';
            };
            img.src = URL.createObjectURL(file);
          };

          /* ---------- Split Diptych (client-side Canvas) ---------- */
          document.getElementById('splitRun').onclick = () => {
            const file = document.getElementById('splitFile').files[0];
            if (!file) return alert('Select an image.');
            const img = new Image();
            img.onload = () => {
              const half = Math.floor(img.width / 2);
              const status = document.getElementById('splitStatus');
              const result = document.getElementById('splitResult');
              result.className = 'before-after';
              result.innerHTML = '';
              const leftLabel = document.getElementById('splitLeftLabel').value || 'Before';
              const rightLabel = document.getElementById('splitRightLabel').value || 'After';
              const makePanel = (x, w, label, badge) => {
                const c = document.createElement('canvas');
                c.width = w; c.height = img.height;
                const cctx = c.getContext('2d');
                cctx.drawImage(img, x, 0, w, img.height, 0, 0, w, img.height);
                const panel = document.createElement('div');
                panel.className = 'panel';
                panel.innerHTML = '<div className="panel-header">' + label + '</div>';
                const imgEl = document.createElement('img');
                imgEl.src = c.toDataURL('image/jpeg', 0.92);
                imgEl.style.width = '100%'; imgEl.style.height = '100%'; imgEl.style.objectFit = 'cover'; imgEl.style.display = 'block';
                const wrap = document.createElement('div');
                wrap.style.position = 'relative'; wrap.style.aspectRatio = (w / img.height).toFixed(3); wrap.style.overflow = 'hidden'; wrap.style.borderRadius = '8px';
                const badgeEl = document.createElement('div');
                badgeEl.className = 'thumb-badge'; badgeEl.textContent = badge;
                wrap.appendChild(badgeEl); wrap.appendChild(imgEl);
                panel.appendChild(wrap);
                const dl = document.createElement('a');
                dl.href = c.toDataURL('image/jpeg', 0.92); dl.download = label.toLowerCase() + '.jpg';
                dl.style.display = 'block'; dl.style.padding = '0.5rem'; dl.style.fontSize = '0.75rem'; dl.style.color = '#4ade80'; dl.style.textDecoration = 'none'; dl.style.borderTop = '1px solid #2a2a2e';
                dl.textContent = 'Download ' + label;
                panel.appendChild(dl);
                result.appendChild(panel);
              };
              makePanel(0, half, leftLabel, 'BEFORE');
              makePanel(half, img.width - half, rightLabel, 'AFTER');
              status.textContent = 'Split into two panels.';
              status.className = 'status ok';
            };
            img.src = URL.createObjectURL(file);
          };

          /* ---------- Gallery ---------- */
          async function loadGallery() {
            const grid = document.getElementById('gallery');
            grid.innerHTML = '<div style="grid-column:1/-1;color:#a1a1aa;font-size:0.8rem">Loading…</div>';
            try {
              const res = await fetch('/api/library', { credentials: 'include' });
              const data = await res.json();
              const items = (data.items || []).filter(x => x.source === 'sogni-result' || x.key.includes('/sogni/'));
              grid.innerHTML = '';
              for (const it of items.slice(0, 24)) {
                const div = document.createElement('div');
                div.className = 'thumb';
                div.innerHTML = '<img src="/media/' + encodeURIComponent(it.key) + '" alt=""><div className="thumb-label">' + (it.model || 'sogni') + '</div><div className="thumb-badge">OWNER</div>';
                grid.appendChild(div);
              }
              if (!items.length) grid.innerHTML = '<div style="grid-column:1/-1;color:#a1a1aa;font-size:0.8rem;padding:1rem">No Sogni results yet.</div>';
            } catch (e) {
              grid.innerHTML = '<div style="grid-column:1/-1;color:#f87171;font-size:0.8rem;padding:1rem">Gallery unavailable.</div>';
            }
          }
          document.getElementById('refreshGallery').onclick = loadGallery;
        </script>
      </body>
    </html>
  );
}
