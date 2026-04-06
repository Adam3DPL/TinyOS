/*
  OSTiny - minimal portable tiny OS
  - index.html must be present
  - This file creates wallpaper, icons, windows, start menu, terminal and notes apps.
*/

const desktop = document.getElementById('desktop');
const wallpaper = document.getElementById('wallpaper');
const icons = document.getElementById('icons');
const windows = document.getElementById('windows');
const startBtn = document.getElementById('start-btn');
const startMenu = document.getElementById('start-menu');
const taskbarCenter = document.getElementById('taskbar-center');
const clockEl = document.getElementById('clock');

let DPR = Math.max(1, window.devicePixelRatio || 1);
wallpaper.width = innerWidth * DPR;
wallpaper.height = innerHeight * DPR;
wallpaper.style.width = innerWidth + 'px';
wallpaper.style.height = innerHeight + 'px';
const ctx = wallpaper.getContext('2d');
// ensure a clean transform before scaling (prevents repeated scale accumulation)
ctx.setTransform(1, 0, 0, 1, 0, 0);
ctx.scale(DPR, DPR);

// draw subtle geometry wallpaper
function drawWallpaper(){
  ctx.clearRect(0,0,innerWidth,innerHeight);
  const gradient = ctx.createLinearGradient(0,0,innerWidth,innerHeight);
  gradient.addColorStop(0, '#071014');
  gradient.addColorStop(1, '#08151a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0,0,innerWidth,innerHeight);

  // soft radial highlights
  for(let i=0;i<6;i++){
    const r = Math.max(innerWidth, innerHeight) * (0.12 + Math.random()*0.12);
    const x = Math.random()*innerWidth;
    const y = Math.random()*innerHeight;
    const g = ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0, `rgba(0,194,168,${0.03 + Math.random()*0.03})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,innerWidth,innerHeight);
  }

  // light grid lines
  ctx.strokeStyle = 'rgba(255,255,255,0.02)';
  ctx.lineWidth = 1;
  const step = 120;
  ctx.beginPath();
  for(let x=0;x<innerWidth;x+=step){
    ctx.moveTo(x,0); ctx.lineTo(x,innerHeight);
  }
  for(let y=0;y<innerHeight;y+=step){
    ctx.moveTo(0,y); ctx.lineTo(innerWidth,y);
  }
  ctx.stroke();
}
drawWallpaper();
window.addEventListener('resize', () => {
  // recalc DPR (handles zoom / display changes)
  DPR = Math.max(1, window.devicePixelRatio || 1);
  wallpaper.width = innerWidth * DPR;
  wallpaper.height = innerHeight * DPR;
  wallpaper.style.width = innerWidth + 'px';
  wallpaper.style.height = innerHeight + 'px';
  // reset transform then apply correct scale to avoid cumulative scaling
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(DPR, DPR);
  drawWallpaper();
});

/* Clock */
function updateClock(){
  const now = new Date();
  const hh = String(now.getHours()).padStart(2,'0');
  const mm = String(now.getMinutes()).padStart(2,'0');
  clockEl.textContent = `${hh}:${mm}`;
}
updateClock();
setInterval(updateClock, 1000);

/* Desktop Icons */
const ICONS = [
  {id:'terminal', label:'Terminal'},
  {id:'notes', label:'Notes'},
  {id:'about', label:'About OSTiny'},
  {id:'games', label:'TinyOS'},
  {id:'browser', label:'Browser'},
  // add more app shortcuts here if you'd like, e.g.:
  {id:'music', label:'Music'},
  {id:'photos', label:'Photos'},
  {id:'webcam', label:'WebCam'}
];

for(const ic of ICONS){
  const el = document.createElement('div');
  el.className = 'icon';
  el.dataset.id = ic.id;
  el.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:6px">
    <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 7h18M3 12h18M3 17h18"/></svg>
    <div style="font-size:12px;color:var(--muted)">${ic.label}</div>
  </div>`;

  // On touch devices, open on single tap (more natural than dblclick)
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    el.addEventListener('click', () => {
      flashIcon(el);
      // small delay so tap feedback shows before opening
      setTimeout(()=> openApp(ic.id), 150);
    });
  } else {
    el.addEventListener('dblclick', () => openApp(ic.id));
    el.addEventListener('click', () => flashIcon(el));
  }

  icons.appendChild(el);
}

function flashIcon(el){
  el.animate([{transform:'scale(1)'},{transform:'scale(0.96)'},{transform:'scale(1)'}],{duration:200});
}

/* Start menu toggle */
startBtn.addEventListener('click', (e) => {
  startMenu.classList.toggle('hidden');
});
document.addEventListener('click', (e) => {
  if (!startMenu.contains(e.target) && e.target !== startBtn) startMenu.classList.add('hidden');
});

/* App launcher from start menu */
document.querySelectorAll('.app-btn').forEach(btn=>{
  btn.addEventListener('click', ()=> openApp(btn.dataset.app));
});

/* Window manager */
let zIndex = 10;
function createWindow({title='Window', width=360, height=240, x=80, y=60, content=null, appId=null}){
  const win = document.createElement('div');
  win.className = 'window';
  win.style.width = width + 'px';
  win.style.height = height + 'px';
  win.style.left = x + 'px';
  win.style.top = y + 'px';
  win.style.zIndex = ++zIndex;

  win.innerHTML = `
    <div class="win-header" data-drag>
      <div class="win-title">${title}</div>
      <div class="win-controls" role="toolbar" aria-label="${title} window controls">
        <button class="ctrl btn-min" title="Minimize" aria-label="Minimize">—</button>
        <button class="ctrl btn-max" title="Maximize" aria-label="Maximize">▢</button>
        <button class="ctrl btn-close" title="Close" aria-label="Close">×</button>
      </div>
    </div>
    <div class="win-body"></div>
  `;

  windows.appendChild(win);
  const body = win.querySelector('.win-body');
  if (typeof content === 'string') body.innerHTML = content;
  else if (content instanceof Node) body.appendChild(content);

  // make draggable
  makeDraggable(win);

  // controls
  win.querySelector('.btn-close').addEventListener('click', (e)=> {
    // prevent header click/drags from interfering and ensure taskbar updates
    try{ e.stopPropagation(); }catch(err){}
    win.remove();
    // schedule taskbar sync to avoid any race with removal
    setTimeout(updateTaskButtons, 0);
  });
  win.querySelector('.btn-min').addEventListener('click', ()=> {
    win.style.display = 'none';
    updateTaskButtons();
  });
  win.querySelector('.btn-max').addEventListener('click', ()=> {
    if (win.dataset.max === '1'){
      // restore
      win.style.width = win.dataset.w;
      win.style.height = win.dataset.h;
      win.style.left = win.dataset.x;
      win.style.top = win.dataset.y;
      delete win.dataset.max;
    } else {
      // save
      win.dataset.w = win.style.width;
      win.dataset.h = win.style.height;
      win.dataset.x = win.style.left;
      win.dataset.y = win.style.top;
      win.style.left = '8px';
      win.style.top = '8px';
      win.style.width = (innerWidth - 16) + 'px';
      win.style.height = (innerHeight - 96) + 'px';
      win.dataset.max = '1';
    }
  });

  // focus on click
  win.addEventListener('mousedown', ()=> {
    win.style.zIndex = ++zIndex;
  });

  // add to taskbar
  const tbtn = document.createElement('button');
  tbtn.className = 'task-btn';
  tbtn.textContent = title.split(' ')[0];
  tbtn.title = title;
  tbtn.addEventListener('click', ()=> {
    if (win.style.display === 'none') win.style.display = '';
    win.style.zIndex = ++zIndex;
  });
  taskbarCenter.appendChild(tbtn);
  updateTaskButtons();

  return win;
}

function updateTaskButtons(){
  // Rebuild taskbar buttons to accurately reflect open windows (keeps order simple)
  taskbarCenter.innerHTML = '';
  const existingWins = [...windows.querySelectorAll('.window')];
  for(const win of existingWins){
    const title = (win.querySelector('.win-title')?.textContent || 'App').split(' ')[0];
    const tbtn = document.createElement('button');
    tbtn.className = 'task-btn';
    tbtn.textContent = title;
    tbtn.title = win.querySelector('.win-title')?.textContent || title;
    tbtn.addEventListener('click', ()=> {
      // toggle minimize / restore
      if (win.style.display === 'none'){
        win.style.display = '';
        win.style.zIndex = ++zIndex;
      } else {
        // if active, minimize; otherwise bring to front
        const topZ = Array.from(windows.querySelectorAll('.window')).reduce((m,n)=> Math.max(m, Number(getComputedStyle(n).zIndex||0)), 0);
        if (Number(getComputedStyle(win).zIndex || 0) === topZ){
          win.style.display = 'none';
        } else {
          win.style.zIndex = ++zIndex;
        }
      }
    });
    taskbarCenter.appendChild(tbtn);
  }
}

/* Simple draggable implementation with bounds and clamp */
function makeDraggable(win){
  const header = win.querySelector('[data-drag]');
  let dragging = false;
  let startX = 0, startY = 0, origX = 0, origY = 0;
  let activePointerId = null;

  function onPointerDown(e){
    // don't start a drag if clicking on the header controls (min/max/close)
    if (e.target && e.target.closest && e.target.closest('.win-controls')) {
      // allow the control button to handle the event normally
      return;
    }
    // only respond to primary button / touch
    if (e.button && e.button !== 0) return;
    e.preventDefault();
    // focus/window to front
    win.style.zIndex = ++zIndex;
    dragging = true;
    activePointerId = e.pointerId;
    startX = e.clientX;
    startY = e.clientY;
    origX = parseInt(win.style.left || 0);
    origY = parseInt(win.style.top || 0);
    try{ win.setPointerCapture(e.pointerId); }catch(err){}
    win.style.transition = 'none';
  }

  function onPointerMove(e){
    if (!dragging || e.pointerId !== activePointerId) return;
    let nx = origX + (e.clientX - startX);
    let ny = origY + (e.clientY - startY);
    // clamp to viewport
    nx = Math.max(8, Math.min(nx, innerWidth - win.offsetWidth - 8));
    ny = Math.max(8, Math.min(ny, innerHeight - win.offsetHeight - 80)); // leave room for taskbar
    win.style.left = nx + 'px';
    win.style.top = ny + 'px';
  }

  function endDrag(e){
    if (!dragging) return;
    dragging = false;
    try{ if (activePointerId != null) win.releasePointerCapture(activePointerId); }catch(err){}
    activePointerId = null;
    win.style.transition = '';
  }

  header.addEventListener('pointerdown', onPointerDown);
  header.addEventListener('pointermove', onPointerMove);
  // listen globally to catch pointerup / cancel even if outside header/window
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('lostpointercapture', endDrag);
}

/* Apps */



/* Notes app: simple editable notes persisted to localStorage */
function createSettings(){
  const div = document.createElement('div');
  div.style.display = 'flex';
  div.style.flexDirection = 'column';
  div.style.gap = '12px';
  div.style.height = '100%';

  // Status / header
  const status = document.createElement('div');
  status.style.color = 'var(--muted)';
  status.textContent = 'Change settings below. Reinstall will reset settings and offer installation.';

  // Volume control
  const volLabel = document.createElement('div');
  volLabel.textContent = 'Volume';
  volLabel.style.color = 'var(--muted)';
  const vol = document.createElement('input');
  vol.type = 'range'; vol.min = 0; vol.max = 100;
  vol.value = localStorage.getItem('ostiny-volume') || 70;
  vol.addEventListener('input', ()=> localStorage.setItem('ostiny-volume', vol.value));
  const volRow = document.createElement('div');
  volRow.style.display = 'flex';
  volRow.style.alignItems = 'center';
  volRow.style.gap = '8px';
  volRow.appendChild(volLabel);
  volRow.appendChild(vol);

  // Wi‑Fi list: selectable SSIDs (simulated)
  const wifiBox = document.createElement('div');
  wifiBox.style.display = 'flex';
  wifiBox.style.flexDirection = 'column';
  wifiBox.style.gap = '8px';
  const wifiLabel = document.createElement('div');
  wifiLabel.textContent = 'Wi‑Fi networks';
  wifiLabel.style.color = 'var(--muted)';
  wifiBox.appendChild(wifiLabel);

  // sample networks
  const SSIDS = ['HomeNetwork','CoffeeShop','OfficeWiFi','OSTiny-Guest'];
  const saved = localStorage.getItem('ostiny-wifi-ssid') || '';
  const list = document.createElement('div');
  list.style.display = 'flex';
  list.style.flexDirection = 'column';
  list.style.gap = '6px';

  let selectedSSID = saved;

  function renderWifiList(){
    list.innerHTML = '';
    for(const s of SSIDS){
      const row = document.createElement('div');
      row.style.display='flex';
      row.style.alignItems='center';
      row.style.justifyContent='space-between';
      row.style.padding='6px';
      row.style.borderRadius='8px';
      row.style.border = selectedSSID === s ? '1px solid var(--accent)' : '1px solid rgba(255,255,255,0.03)';
      row.style.background = selectedSSID === s ? 'rgba(0,194,168,0.06)' : 'transparent';
      const l = document.createElement('div'); l.textContent = s; l.style.color = 'var(--text)';
      const btn = document.createElement('button');
      btn.textContent = selectedSSID === s ? 'Connected' : 'Connect';
      btn.style.padding = '6px 8px';
      btn.style.borderRadius = '6px';
      btn.style.border = 'none';
      btn.style.background = selectedSSID === s ? 'rgba(255,255,255,0.04)' : 'var(--accent)';
      btn.style.color = selectedSSID === s ? 'var(--muted)' : '#022';
      btn.addEventListener('click', ()=> {
        selectedSSID = s;
        localStorage.setItem('ostiny-wifi-ssid', s);
        localStorage.setItem('ostiny-wifi', '1');
        renderWifiList();
      });
      row.appendChild(l);
      row.appendChild(btn);
      list.appendChild(row);
    }
  }
  renderWifiList();
  wifiBox.appendChild(list);

  // Reinstall flow with confirmation that routes to VM installer
  const reinstall = document.createElement('button');
  reinstall.textContent = 'Reinstall TinyOS';
  reinstall.style.padding = '10px';
  reinstall.style.borderRadius = '8px';
  reinstall.style.border = 'none';
  reinstall.style.background = 'var(--accent)';
  reinstall.style.color = '#022';

  // small inline confirmation area
  const confirmRow = document.createElement('div');
  confirmRow.style.display = 'none';
  confirmRow.style.gap = '8px';
  confirmRow.style.marginTop = '6px';
  const confirmText = document.createElement('div');
  confirmText.style.color = 'var(--muted)';
  confirmText.textContent = 'Are you sure you want to reinstall TinyOS? This will reset settings and installed shortcuts.';
  const yes = document.createElement('button');
  yes.textContent = 'Yes, reinstall';
  yes.style.background = '#ff6b6b';
  yes.style.border = 'none';
  yes.style.padding = '8px';
  yes.style.borderRadius = '8px';
  yes.style.color = '#022';
  const no = document.createElement('button');
  no.textContent = 'Cancel';
  no.style.padding = '8px';
  no.style.borderRadius = '8px';
  no.style.border = '1px solid rgba(255,255,255,0.04)';
  no.style.background = 'transparent';
  confirmRow.appendChild(yes);
  confirmRow.appendChild(no);

  reinstall.addEventListener('click', ()=> {
    // show confirmation inline
    confirmRow.style.display = '';
  });

  no.addEventListener('click', ()=> {
    confirmRow.style.display = 'none';
  });

  yes.addEventListener('click', ()=> {
    // perform "reinstall" by clearing storage, restoring icons
    yes.disabled = true;
    yes.textContent = 'Reinstalling...';
    setTimeout(()=> {
      localStorage.clear();
      ensureIcon('games','TinyOS');
      ensureIcon('browser','Browser');
      ensureIcon('webcam','WebCam');
      // feedback
      const w = div.closest('.window');
      if (w) {
        status.textContent = 'Reinstall complete. Shortcuts were restored.';
        yes.textContent = 'Done';
        setTimeout(()=> { if (w) w.querySelector('.btn-close').click(); }, 800);
      }
      // open Browser window so user can continue
      createWindow({title:'Browser', width:760, height:520, x:140, y:100, content: createBrowser()});
      updateTaskButtons();
    }, 1200);
  });

  // assemble
  div.appendChild(status);
  div.appendChild(volRow);
  div.appendChild(wifiBox);
  div.appendChild(reinstall);
  div.appendChild(confirmText);
  div.appendChild(confirmRow);

  // Mode control (PC / Phone)
  const modeLabel = document.createElement('div');
  modeLabel.textContent = 'Interface Mode';
  modeLabel.style.color = 'var(--muted)';
  const modeRow = document.createElement('div');
  modeRow.style.display = 'flex';
  modeRow.style.gap = '8px';
  const pcBtn = document.createElement('button');
  pcBtn.textContent = 'PC Mode';
  pcBtn.style.padding='8px';
  pcBtn.style.borderRadius='8px';
  pcBtn.style.border='none';
  const phoneBtn = document.createElement('button');
  phoneBtn.textContent = 'Phone Mode';
  phoneBtn.style.padding='8px';
  phoneBtn.style.borderRadius='8px';
  phoneBtn.style.border='none';
  function applyMode(){
    const m = localStorage.getItem('ostiny-mode') || 'pc';
    if (m === 'pc'){
      pcBtn.style.background = 'var(--accent)';
      pcBtn.style.color = '#022';
      phoneBtn.style.background = 'transparent';
      phoneBtn.style.color = 'var(--muted)';
    } else {
      phoneBtn.style.background = 'var(--accent)';
      phoneBtn.style.color = '#022';
      pcBtn.style.background = 'transparent';
      pcBtn.style.color = 'var(--muted)';
    }
  }
  pcBtn.addEventListener('click', ()=> { localStorage.setItem('ostiny-mode','pc'); applyMode(); });
  phoneBtn.addEventListener('click', ()=> { localStorage.setItem('ostiny-mode','phone'); applyMode(); });
  modeRow.appendChild(pcBtn);
  modeRow.appendChild(phoneBtn);
  applyMode();

  div.appendChild(modeLabel);
  div.appendChild(modeRow);

  return div;
}

function createNotes(){
  const ta = document.createElement('textarea');
  ta.style.width = '100%';
  ta.style.height = '100%';
  ta.style.resize = 'none';
  ta.style.background = 'transparent';
  ta.style.color = 'var(--text)';
  ta.style.border = 'none';
  ta.style.fontSize = '14px';
  ta.style.padding = '8px';
  ta.style.fontFamily = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto';
  ta.spellcheck = false;
  const key = 'ostiny-notes';
  ta.value = localStorage.getItem(key) || 'Your notes...';
  ta.addEventListener('input', () => localStorage.setItem(key, ta.value));
  return ta;
}

/* About content */
function createAbout(){
  const div = document.createElement('div');
  div.innerHTML = `
    <div style="font-weight:700;font-size:16px;margin-bottom:8px">OSTiny</div>
    <div style="color:var(--muted);font-size:13px">A tiny, focused OS-like demo. Built to be small and responsive. Double-click icons, open start menu, try the terminal.</div>
  `;
  return div;
}

/* Open app by id */
function openApp(id){
  startMenu.classList.add('hidden');
  if (id === 'terminal'){
    createWindow({title:'Terminal', width:520, height:340, x:60, y:80, content:createTerminal()});
  } else if (id === 'notes'){
    createWindow({title:'Notes', width:420, height:320, x:120, y:110, content:createNotes()});
  } else if (id === 'about'){
    createWindow({title:'About OSTiny', width:360, height:220, x:160, y:130, content:createAbout()});
  } else if (id === 'games'){
    createWindow({title:'TinyOS', width:480, height:360, x:100, y:100, content: createGames()});
  } else if (id === 'browser'){
    createWindow({title:'Browser', width:760, height:520, x:140, y:100, content: createBrowser()});
  } else if (id === 'webcam'){
    createWindow({title:'WebCam', width:520, height:420, x:160, y:120, content: createWebcam()});
  } else if (id === 'vm'){
    createWindow({title:'VM Installer', width:520, height:300, x:120, y:120, content: createVMInstaller()});
  } else if (id === 'music'){
    createWindow({title:'Music', width:480, height:300, x:140, y:120, content: createMusic()});
  } else if (id === 'photos'){
    createWindow({title:'Photos', width:480, height:300, x:140, y:120, content: createPhotos()});
  } else if (id === 'settings'){
    createWindow({title:'Settings', width:420, height:320, x:140, y:120, content:createSettings()});
  }
  // after opening ensure task buttons sync
  updateTaskButtons();
}

/* Games: multiple small, self-contained mini-games */
function createGames(){
  const box = document.createElement('div');
  box.style.display = 'flex';
  box.style.flexDirection = 'column';
  box.style.height = '100%';

  // header with game selector
  const header = document.createElement('div');
  header.style.display = 'flex';
  header.style.gap = '8px';
  header.style.marginBottom = '8px';

  const games = [
    { id: 'rps', name: 'Rock-Paper-Scissors' },
    { id: 'ttt', name: 'Tic-Tac-Toe' },
    { id: 'click', name: 'Click Challenge' },
    { id: 'browser', name: 'Browser' } // new: embed browser as a playable mode
  ];

  const content = document.createElement('div');
  content.style.flex = '1';
  content.style.overflow = 'auto';
  content.style.padding = '8px';
  content.style.border = '1px solid rgba(255,255,255,0.03)';
  content.style.borderRadius = '8px';
  content.style.background = 'transparent';

  function clearContent(){ content.innerHTML = ''; }

  // RPS
  function mountRPS(){
    clearContent();
    const info = document.createElement('div');
    info.style.color = 'var(--muted)';
    info.textContent = 'Choose rock, paper or scissors and play against the computer.';
    const row = document.createElement('div');
    row.style.display = 'flex';
    row.style.gap = '8px';
    row.style.marginTop = '8px';
    const result = document.createElement('div');
    result.style.marginTop = '12px';
    result.style.color = 'var(--text)';
    ['Rock','Paper','Scissors'].forEach(choice=>{
      const b = document.createElement('button');
      b.textContent = choice;
      b.style.padding = '8px';
      b.style.borderRadius = '8px';
      b.style.border = 'none';
      b.style.background = 'var(--accent)';
      b.style.color = '#022';
      b.addEventListener('click', ()=>{
        const comp = ['Rock','Paper','Scissors'][Math.floor(Math.random()*3)];
        let out = '';
        if (comp === choice) out = "It's a tie!";
        else if ((choice==='Rock' && comp==='Scissors') || (choice==='Paper' && comp==='Rock') || (choice==='Scissors' && comp==='Paper')) out = 'You win!';
        else out = 'You lose!';
        result.textContent = `You: ${choice} — Computer: ${comp} → ${out}`;
      });
      row.appendChild(b);
    });
    content.appendChild(info);
    content.appendChild(row);
    content.appendChild(result);
  }

  // Tic-Tac-Toe
  function mountTTT(){
    clearContent();
    const info = document.createElement('div');
    info.style.color = 'var(--muted)';
    info.textContent = 'Play Tic-Tac-Toe against a simple CPU (random moves).';
    const grid = document.createElement('div');
    grid.style.display='grid';
    grid.style.gridTemplateColumns='repeat(3,1fr)';
    grid.style.gap='6px';
    grid.style.marginTop='8px';
    const cells = Array.from({length:9},()=>null);
    let player = 'X';
    let finished = false;

    function checkWin(arr, mark){
      const wins = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
      return wins.some(ws=> ws.every(i=> arr[i]===mark));
    }

    function render(){
      grid.innerHTML='';
      cells.forEach((v,i)=>{
        const c = document.createElement('button');
        c.textContent = v || '';
        c.style.height = '64px';
        c.style.fontSize = '20px';
        c.style.borderRadius='8px';
        c.style.border='1px solid rgba(255,255,255,0.03)';
        c.style.background = 'transparent';
        c.addEventListener('click', ()=>{
          if (finished || cells[i]) return;
          cells[i]=player;
          if (checkWin(cells, player)){ finished=true; status.textContent = player+' wins!'; }
          else if (cells.every(Boolean)){ finished=true; status.textContent = 'Tie!'; }
          else {
            // CPU random move
            const empties = cells.map((v,idx)=> v? null: idx).filter(n=> n!==null);
            if (empties.length){
              const mv = empties[Math.floor(Math.random()*empties.length)];
              cells[mv] = player === 'X' ? 'O' : 'X';
              if (checkWin(cells, cells[mv])){ finished=true; status.textContent = cells[mv]+' (CPU) wins!'; }
              else if (cells.every(Boolean)){ finished=true; status.textContent = 'Tie!'; }
            }
          }
          render();
        });
        grid.appendChild(c);
      });
    }

    const status = document.createElement('div');
    status.style.marginTop='8px';
    status.style.color='var(--muted)';
    const reset = document.createElement('button');
    reset.textContent = 'Reset';
    reset.style.marginTop='8px';
    reset.style.padding='8px';
    reset.style.borderRadius='8px';
    reset.style.border='none';
    reset.style.background='var(--accent)';
    reset.style.color='#022';
    reset.addEventListener('click', ()=> {
      for(let i=0;i<9;i++) cells[i]=null;
      finished=false; status.textContent=''; render();
    });

    content.appendChild(info);
    content.appendChild(grid);
    content.appendChild(status);
    content.appendChild(reset);
    render();
  }

  // Click Challenge: click as many times as possible in 5 seconds
  function mountClick(){
    clearContent();
    const info = document.createElement('div');
    info.style.color='var(--muted)';
    info.textContent = 'Click the button as many times as you can in 5 seconds.';
    const ctr = document.createElement('div');
    ctr.style.fontSize='24px';
    ctr.style.marginTop='8px';
    ctr.textContent = '0';
    const btn = document.createElement('button');
    btn.textContent = 'Click me';
    btn.style.padding='12px';
    btn.style.borderRadius='8px';
    btn.style.border='none';
    btn.style.background='var(--accent)';
    btn.style.color='#022';
    let count = 0;
    let running = false;
    let timer = null;
    const startBtn = document.createElement('button');
    startBtn.textContent = 'Start 5s';
    startBtn.style.marginLeft='8px';
    startBtn.style.padding='8px';
    startBtn.style.borderRadius='8px';
    startBtn.style.border='none';
    startBtn.style.background='transparent';
    startBtn.style.color='var(--muted)';

    btn.addEventListener('click', ()=>{
      if (!running) return;
      count++; ctr.textContent = String(count);
    });
    startBtn.addEventListener('click', ()=>{
      if (running) return;
      running=true; count=0; ctr.textContent='0';
      startBtn.textContent = 'Running...';
      btn.style.opacity = '1';
      timer = setTimeout(()=> {
        running=false;
        startBtn.textContent = 'Start 5s';
        alert('Time! Your score: ' + count);
      }, 5000);
    });

    content.appendChild(info);
    const row = document.createElement('div');
    row.style.display='flex';
    row.style.alignItems='center';
    row.style.gap='12px';
    row.style.marginTop='12px';
    row.appendChild(btn);
    row.appendChild(ctr);
    row.appendChild(startBtn);
    content.appendChild(row);
  }

  // Browser mode: mount the in-app browser UI inside the games content
  function mountBrowserMode(){
    clearContent();
    // reuse existing createBrowser() UI but sandbox it inside the games content
    const browserUI = createBrowser();
    // make sure links open in a new tab rather than replacing game
    // createBrowser() already uses iframe and window.open; embedding it is fine
    content.appendChild(browserUI);
  }

  // build selector buttons
  games.forEach(g=>{
    const b = document.createElement('button');
    b.textContent = g.name;
    b.style.padding='8px';
    b.style.borderRadius='8px';
    b.style.border='none';
    b.style.background='rgba(255,255,255,0.03)';
    b.style.color='var(--text)';
    b.addEventListener('click', ()=>{
      // visual active
      header.querySelectorAll('button').forEach(bb=> bb.style.outline = 'none');
      b.style.outline = '2px solid rgba(0,194,168,0.14)';
      if (g.id === 'rps') mountRPS();
      else if (g.id === 'ttt') mountTTT();
      else if (g.id === 'click') mountClick();
      else if (g.id === 'browser') mountBrowserMode();
    });
    header.appendChild(b);
  });

  box.appendChild(header);
  box.appendChild(content);

  // auto-open first game
  header.querySelector('button').click();

  return box;
}

/* simple browser mock (uses an iframe-safe landing and open-in-new-tab links) */
function createBrowser(){
  const div = document.createElement('div');
  div.style.height = '100%';
  div.style.display = 'flex';
  div.style.flexDirection = 'column';

  const bar = document.createElement('div');
  bar.style.display='flex';
  bar.style.gap='8px';
  bar.style.paddingBottom='8px';

  const addr = document.createElement('input');
  addr.value = 'https://www.google.com';
  addr.style.flex='1';
  addr.style.padding='8px';
  addr.style.borderRadius='8px';
  addr.style.border='1px solid rgba(255,255,255,0.03)';

  const go = document.createElement('button');
  go.textContent='Open'; go.style.padding='8px'; go.style.borderRadius='8px'; go.style.border='none'; go.style.background='var(--accent)'; go.style.color='#022';

  // content area: use srcdoc to avoid X-Frame-Options issues and provide a friendly search link
  const frame = document.createElement('iframe');
  frame.style.width='100%'; frame.style.height='calc(100% - 48px)'; frame.style.border='1px solid rgba(255,255,255,0.03)'; frame.style.borderRadius='8px';
  frame.srcdoc = `
    <style>body{font-family:system-ui,Segoe UI,Arial;background:#08151a;color:#e6eef3;padding:16px}</style>
    <h3>OSTiny Browser</h3>
    <p style="color:#9fb3bd">Use the address bar and click "Open" to open the link in a new tab.</p>
    <p><a id="g" href="https://www.google.com" target="_blank" rel="noopener noreferrer">Open Google in new tab</a></p>
  `;

  go.addEventListener('click', ()=> {
    let url = addr.value.trim();
    if (!url) return;
    if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(url)) {
      url = 'https://' + url;
    }
    // Respect mode: if user mode is 'pc' allow opening in new tab, otherwise show inside iframe preview
    const mode = localStorage.getItem('ostiny-mode') || 'pc';
    if (mode === 'pc') {
      try { window.open(url, '_blank', 'noopener'); }
      catch (err) {
        frame.srcdoc = `<div style="font-family:system-ui;padding:16px;color:#e6eef3">Opened: <a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a></div>`;
      }
    } else {
      // Phone mode / in-game: show a safe preview inside the iframe (avoid opening real tabs)
      frame.srcdoc = `<div style="font-family:system-ui;padding:16px;color:#e6eef3">
        <h3>Preview</h3>
        <p style="color:#9fb3bd">Previewing: ${url}</p>
        <p><a href="${url}" target="_blank" rel="noopener noreferrer">Open in new tab</a></p>
      </div>`;
    }
  });

  bar.appendChild(addr); bar.appendChild(go);
  div.appendChild(bar); div.appendChild(frame);
  return div;
}

/* small Music and Photos placeholder apps for completeness */
function createMusic(){
  const div = document.createElement('div');
  div.style.display='flex'; div.style.flexDirection='column'; div.style.height='100%'; div.style.gap='8px';
  const info = document.createElement('div');
  info.style.color='var(--muted)';
  info.textContent = 'Music is a simple placeholder. Use the terminal install command to add features.';
  const play = document.createElement('button');
  play.textContent = 'Play sample'; play.style.padding='8px'; play.style.borderRadius='8px'; play.style.border='none'; play.style.background='var(--accent)';
  play.addEventListener('click', ()=> alert('Playing sample (placeholder)'));
  div.appendChild(info); div.appendChild(play);
  return div;
}

function createPhotos(){
  const div = document.createElement('div');
  div.style.display='flex'; div.style.flexDirection='column'; div.style.height='100%'; div.style.gap='8px';
  const info = document.createElement('div');
  info.style.color='var(--muted)';
  info.textContent = 'Photos saved from the Webcam appear below.';
  const gallery = document.createElement('div');
  gallery.style.display='grid';
  gallery.style.gridTemplateColumns = 'repeat(2,1fr)';
  gallery.style.gap = '8px';
  gallery.style.marginTop = '8px';
  gallery.style.overflow = 'auto';

  function render(){
    gallery.innerHTML = '';
    const last = localStorage.getItem('ostiny-last-photo');
    if (last){
      const img = document.createElement('img');
      img.src = last;
      img.style.width = '100%';
      img.style.borderRadius = '8px';
      gallery.appendChild(img);
    } else {
      const empty = document.createElement('div');
      empty.textContent = 'No photos yet. Use the WebCam app to capture.';
      empty.style.color = 'var(--muted)';
      gallery.appendChild(empty);
    }
  }
  render();

  const refresh = document.createElement('button');
  refresh.textContent = 'Refresh';
  refresh.style.padding='8px';
  refresh.style.borderRadius='8px';
  refresh.style.border='none';
  refresh.style.background='var(--accent)';
  refresh.style.color='#022';
  refresh.addEventListener('click', ()=> render());

  div.appendChild(info);
  div.appendChild(refresh);
  div.appendChild(gallery);
  return div;
}

/* VM installer simulation */
function createWebcam(){
  const div = document.createElement('div');
  div.style.display='flex';
  div.style.flexDirection='column';
  div.style.height='100%';
  div.style.gap='8px';

  const info = document.createElement('div');
  info.style.color='var(--muted)';
  info.textContent = 'Use your webcam to take photos. Grant camera permission when prompted.';

  const video = document.createElement('video');
  video.autoplay = true;
  video.playsInline = true;
  video.style.width = '100%';
  video.style.borderRadius = '8px';
  video.style.background = 'rgba(0,0,0,0.2)';

  const btnRow = document.createElement('div');
  btnRow.style.display = 'flex';
  btnRow.style.gap = '8px';

  const startBtn = document.createElement('button');
  startBtn.textContent = 'Start Camera';
  startBtn.style.padding='8px'; startBtn.style.borderRadius='8px'; startBtn.style.border='none'; startBtn.style.background='var(--accent)'; startBtn.style.color='#022';

  const snapBtn = document.createElement('button');
  snapBtn.textContent = 'Capture';
  snapBtn.style.padding='8px'; snapBtn.style.borderRadius='8px'; snapBtn.style.border='none'; snapBtn.style.background='rgba(255,255,255,0.03)';

  const photo = document.createElement('canvas');
  photo.style.display = 'none';
  photo.style.width = '100%';
  photo.style.borderRadius = '8px';

  let stream = null;

  startBtn.addEventListener('click', async ()=> {
    try{
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      video.srcObject = stream;
      startBtn.disabled = true;
      startBtn.textContent = 'Camera Running';
      snapBtn.disabled = false;
    }catch(err){
      alert('Unable to access camera: ' + (err.message || err));
    }
  });

  snapBtn.addEventListener('click', ()=> {
    if (!stream) return alert('Camera not started');
    const w = video.videoWidth;
    const h = video.videoHeight;
    photo.width = w;
    photo.height = h;
    const pctx = photo.getContext('2d');
    pctx.drawImage(video, 0, 0, w, h);
    photo.style.display = '';
    // also save to localStorage (small thumbnail dataURL) for Photos app to pick up
    try {
      const data = photo.toDataURL('image/png');
      localStorage.setItem('ostiny-last-photo', data);
      alert('Photo captured and saved.');
    } catch(e){
      console.warn('Could not save photo to storage', e);
    }
  });

  btnRow.appendChild(startBtn);
  btnRow.appendChild(snapBtn);

  div.appendChild(info);
  div.appendChild(video);
  div.appendChild(btnRow);
  div.appendChild(photo);

  return div;
}

/* helper to ensure desktop icon exists and add start-menu entry */
function ensureIcon(id, label){
  // Desktop icon
  if (![...icons.children].some(c=> c.dataset.id === id)){
    const ic = document.createElement('div');
    ic.className = 'icon';
    ic.dataset.id = id;
    ic.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;gap:6px">
      <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 7h18M3 12h18M3 17h18"/></svg>
      <div style="font-size:12px;color:var(--muted)">${label}</div>
    </div>`;
    // same open behaviour
    if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
      ic.addEventListener('click', () => { flashIcon(ic); setTimeout(()=> openApp(id), 150); });
    } else {
      ic.addEventListener('dblclick', () => openApp(id));
      ic.addEventListener('click', () => flashIcon(ic));
    }
    icons.appendChild(ic);
  }

  // Start menu entry: avoid duplicates
  const menuHas = [...startMenu.querySelectorAll('.app-btn')].some(b=> b.dataset.app === id);
  if (!menuHas){
    const btn = document.createElement('button');
    btn.className = 'app-btn';
    btn.dataset.app = id;
    btn.textContent = label;
    btn.addEventListener('click', ()=> {
      openApp(id);
      startMenu.classList.add('hidden');
    });
    // append to grid
    const grid = startMenu.querySelector('.menu-grid');
    if (grid) grid.appendChild(btn);
  }
}

/* Terminal: simple JS REPL-ish interface */
function createTerminal(){
  const container = document.createElement('div');
  container.style.display = 'flex';
  container.style.flexDirection = 'column';
  container.style.height = '100%';

  const out = document.createElement('div');
  out.style.flex = '1';
  out.style.overflow = 'auto';
  out.style.fontFamily = 'monospace';
  out.style.fontSize = '13px';
  out.style.color = 'var(--muted)';
  out.style.background = 'transparent';
  out.style.padding = '6px';
  out.textContent = 'Welcome to OSTiny terminal. Type commands like "help".\n';

  const inputRow = document.createElement('div');
  inputRow.style.display = 'flex';
  inputRow.style.gap = '8px';
  inputRow.style.marginTop = '8px';

  const prompt = document.createElement('div');
  prompt.textContent = '>';
  prompt.style.alignSelf = 'center';
  prompt.style.color = 'var(--accent)';
  prompt.style.fontWeight = '700';

  const input = document.createElement('input');
  input.type = 'text';
  input.style.flex = '1';
  input.style.background = 'rgba(255,255,255,0.01)';
  input.style.border = '1px solid rgba(255,255,255,0.03)';
  input.style.color = 'var(--text)';
  input.style.padding = '8px';
  input.style.borderRadius = '8px';
  input.style.fontFamily = 'monospace';
  input.autocomplete = 'off';

  inputRow.appendChild(prompt);
  inputRow.appendChild(input);

  container.appendChild(out);
  container.appendChild(inputRow);

  const cmds = {
    help(){ return 'Commands: help, echo <text>, about, clear, install <pkg>'; },
    echo(args){ return args.join(' '); },
    about(){ return 'OSTiny — a tiny OS demo. Minimal, fast, playful.'; },
    clear(){ out.textContent = ''; return ''; },
    install(args){
      const pkg = (args[0] || '').toLowerCase();
      if (!pkg) return 'Usage: install <system|games|browser|vm>';
      out.textContent += `\nInstalling ${pkg}...\n`;
      // simulate install
      setTimeout(()=> {
        if (pkg === 'system'){
          ensureIcon('games','TinyOS');
          ensureIcon('browser','Browser');
          out.textContent += 'System installed. TinyOS and Browser shortcuts added.\n';
        } else if (pkg === 'games'){
          ensureIcon('games','TinyOS');
          out.textContent += 'TinyOS installed.\n';
        } else if (pkg === 'browser' || pkg === 'google'){
          ensureIcon('browser','Browser');
          out.textContent += 'Browser installed. Try opening it from desktop.\n';
        } else {
          out.textContent += `Unknown package: ${pkg}\n`;
        }
        out.scrollTop = out.scrollHeight;
      }, 1000);
      return 'Install started...';
    }
  };

  input.addEventListener('keydown', (e)=>{
    if (e.key === 'Enter'){
      const text = input.value.trim();
      if (!text) return;
      out.textContent += `\n> ${text}\n`;
      const parts = text.split(' ');
      const cmd = parts[0].toLowerCase();
      const args = parts.slice(1);
      if (cmds[cmd]){
        const res = cmds[cmd](args);
        if (res) out.textContent += res + '\n';
      } else {
        out.textContent += `Unknown command: ${cmd}\n`;
      }
      out.scrollTop = out.scrollHeight;
      input.value = '';
    }
  });

  return container;
}

/* keyboard shortcut: Ctrl+Alt+T opens terminal */
window.addEventListener('keydown', (e)=>{
  if (e.ctrlKey && e.altKey && e.key.toLowerCase()==='t') openApp('terminal');
});

/* initial welcome window */
createWindow({title:'Welcome to OSTiny', width:420, height:240, x:80, y:80, content:
  `<div style="color:var(--muted)">
    <p style="margin-bottom:8px">This is OSTiny — a compact interactive environment.</p>
    <p>Open the Start menu (bottom-left) or double-click an icon.</p>
  </div>`
});

 // ensure core icons exist on first run
 ensureIcon('browser','Browser');
 ensureIcon('webcam','WebCam');
// optional: add other default icons (games is added by installer/terminal actions)

/* touch behaviour: long-press to open start menu (mobile friendly) */
let touchTimer = null;
desktop.addEventListener('touchstart', (e)=>{
  if (touchTimer) clearTimeout(touchTimer);
  // Only allow long-press to toggle start menu in phone mode; PC mode preserves desktop taps
  const mode = localStorage.getItem('ostiny-mode') || 'pc';
  if (mode === 'phone') {
    touchTimer = setTimeout(()=> startMenu.classList.toggle('hidden'), 700);
  }
});
desktop.addEventListener('touchend', ()=> { if (touchTimer) clearTimeout(touchTimer); touchTimer = null; });