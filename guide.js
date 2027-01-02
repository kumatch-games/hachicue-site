// Each scenario is precomputed by the same Routine.recast used in HachiCue.
// The page never opens a visitor's file or sends a choice to a server.
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('example-data').content.textContent);
  const t = JSON.parse($('words').content.textContent);
  const cues = [...document.querySelectorAll('button[data-cue]')];
  const links = [...document.querySelectorAll('nav a')];
  const palette = ['#c9fa66','#9fe4ff','#ff9bba','#b79bff','#ffbc78','#5be7d6','#ffec7d','#f29eff'];
  const pad = n => String(n).padStart(2, '0');
  const people = n => t.counter.replace('{n}', n);
  const options = $('cast');
  const missing = $('absent');
  const slider = $('scrub');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const end = 32;
  const beatsPerMs = 108 / 60000;
  const scene = () => Math.min(3, Math.floor(beat / 8));
  const legend = i => cues[i].querySelector('span').textContent;
  let count, out, after, beat, running = false, frame = 0, start, stamp, selected = -1;
  let roster = [], marks = [], timeout;
  const variant = () => data[count][after ? out : 0];
  const absentText = () => t.absent.replace('{id}', pad(out));
  const fragment = () => '#' + [count, out, scene() + 1, after ? 'after' : 'before'].join('-');
  function updateLink() {
    const hash = fragment();
    links.forEach(a => { a.hash = hash; });
    // A fragment survives sharing and does not appear in the HTTP request.
    if (location.hash !== hash) {
      try { history.replaceState(null, '', hash); } catch { /* sharing is still available */ }
    }
    $('copy-text').hidden = true;
    $('copy-link').querySelector('span').textContent = t.copy;
  }
  function svgElement(tag, fields, parent) {
    const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(fields)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }
  function drawScene(i) {
    selected = i;
    const poses = variant();
    const current = poses[i];
    const next = poses[Math.min(i + 1, 3)];
    const changed = [];
    const paths = $('paths');
    const display = $('markers');
    paths.replaceChildren();
    display.replaceChildren();
    cues.forEach((el, j) => el.setAttribute('aria-pressed', String(j === i)));
    // Fit each label to the closest pair along this straight transition, not just its endpoints.
    let radius = 44;
    current.forEach(([x,y],a) => {
      for (let b=0; b<a; b++) {
        const dx=x-current[b][0], dy=y-current[b][1];
        const vx=next[a][0]-next[b][0]-dx, vy=next[a][1]-next[b][1]-dy;
        const q = Math.max(0, Math.min(1, -(dx*vx+dy*vy) / (vx*vx+vy*vy || 1)));
        radius = Math.min(radius, .046 * Math.hypot(dx+vx*q,dy+vy*q));
      }
    });
    marks = current.map(([x,y], k) => {
      const id = roster[k];
      const prev = data[count][0][i][id - 1];
      const moved = after && (prev[0] !== x || prev[1] !== y);
      if (moved) changed.push(pad(id));
      const color = palette[(id - 1) % 8];
      const [u,v] = next[k];
      if (x !== u || y !== v) {
        svgElement('path', { d: 'M' + x/10 + ' ' + y/10 + 'L' + u/10 + ' ' + v/10,
          stroke: color, 'stroke-opacity': .64, 'stroke-width': 4, 'stroke-dasharray': '10 12', 'stroke-linecap': 'round'}, paths);
        svgElement('circle', { cx:u/10, cy:v/10, r:9, fill:color, opacity:.82 }, paths);
      }
      const g = svgElement('g', {'data-member': id}, display);
      svgElement('circle', {r: radius, fill:color, stroke:'#14121f','stroke-width':4}, g);
      const label = svgElement('text', {x:0, y:1, 'text-anchor':'middle','dominant-baseline':'central',
        'font-size': radius * .93, fill:'#151121', 'font-weight':800}, g);
      label.textContent = pad(id);
      return {g, x, y, dx:u-x, dy:v-y};
    });
    $('cue-title').textContent = pad(i + 1) + ' / ' + legend(i);
    const info = after ? absentText() + ' · ' + (changed.length ? t.changed + '  ' + changed.join(', ') : t.same) : t.all + ' · ' + people(count);
    $('updates').textContent = info;
    document.querySelector('.stage').setAttribute('aria-label', [t.stage,legend(i),info].join(' · '));
    updateLink();
  }
  function render() {
    const i = scene();
    if (selected !== i) drawScene(i);
    // Each provided cue uses a 2-count hold and 6 straight travel counts.
    // In reduced motion mode each cue is shown as a still with its path.
    const progress = reduced.matches && running ? 0 : Math.max(0, (beat - 8*i - 2) / 6);
    for (const m of marks) {
      const x = (m.x + m.dx * progress) / 10;
      const y = (m.y + m.dy * progress) / 10;
      m.g.setAttribute('transform','translate(' + x + ' ' + y + ')');
    }
    const step = pad(Math.min(end, Math.floor(beat) + 1)) + ' / ' + end;
    if ($('bar-count').textContent !== step || !slider.hasAttribute('aria-valuetext')) {
      $('bar-count').textContent = step;
      slider.setAttribute('aria-valuetext', t.beat + ' ' + step);
    }
    slider.value = beat;
  }
  function rebuild() {
    roster = Array.from({length:count}, (_,i)=>i+1).filter(id => !after || id !== out);
    options.value = count;
    missing.replaceChildren();
    for (let i=1; i<=count; i++) missing.add(new Option(pad(i), String(i), false, i === out));
    for (const [node, active, n] of [[$('before'), !after, count], [$('after'), after, count-1]]) {
      node.setAttribute('aria-pressed', String(active));
      node.querySelector('b').textContent = n;
    }
    cues.forEach((button,i) => {
      const mini = button.querySelector('svg');
      mini.replaceChildren();
      variant()[i].forEach(([x,y],k) => {
        svgElement('circle',{cx:x/10,cy:y/10,r:roster.length>9?34:45,fill:palette[(roster[k]-1)%8]},mini);
      });
    });
    const file = $('download');
    const name = 'HachiCue-' + pad(count) + '.hachicue';
    file.href = file.dataset.files + name;
    file.download = name;
    if ($('sheet')) $('sheet').hash = 'page=' + (count - 2);
    file.querySelector('span').textContent = t.load.replace('{n}',count);
    selected = -1;
    render();
  }
  function playState() {
    $('play').setAttribute('aria-label', running ? t.pause : beat >= end ? t.restart : t.play);
    $('play-shape').setAttribute('d', running ? 'M5 3H10V21H5Z M14 3H19V21H14Z' : 'M6 3L21 12L6 21Z');
  }
  function pause() {
    running = false;
    cancelAnimationFrame(frame);
    playState();
  }
  function animate(now) {
    if (!running) return;
    beat = Math.min(end, start + Math.max(0,now-stamp)*beatsPerMs);
    render();
    if (beat >= end) pause();
    else frame = requestAnimationFrame(animate);
  }
  function readLink() {
    const match = /^#(\d{1,2})-(\d{1,2})-([1-4])-(before|after)$/.exec(location.hash);
    const valid = match && +match[1]>=3 && +match[1]<=12 && +match[2]>=1 && +match[2]<=+match[1];
    count = valid ? +match[1] : 8;
    out = valid ? +match[2] : 4;
    after = valid ? match[4]==='after' : true;
    beat = valid ? 8*(+match[3]-1) : 0;
    pause();
    rebuild();
  }
  $('play').onclick = () => {
    if (running) { pause(); return; }
    if (beat >= end) beat = 0;
    running = true;
    start = beat;
    stamp = performance.now();
    playState();
    frame = requestAnimationFrame(animate);
  };
  slider.oninput = () => { beat = Number(slider.value); pause(); render(); };
  options.onchange = () => { count = Number(options.value); out = Math.min(count, out); pause(); rebuild(); };
  missing.onchange = () => { out = Number(missing.value); after = true; pause(); rebuild(); };
  $('before').onclick = () => { after = false; pause(); rebuild(); };
  $('after').onclick = () => { after = true; pause(); rebuild(); };
  cues.forEach((button,i) => button.onclick = () => { beat = i*8; pause(); render(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  window.addEventListener('hashchange',readLink);
  $('copy-link').onclick = async () => {
    pause();
    const link = new URL(location.href);
    link.hash = fragment();
    link.search = '';
    const label = $('copy-link').querySelector('span');
    clearTimeout(timeout);
    try {
      await navigator.clipboard.writeText(link.href);
      label.textContent = t.copied;
      timeout = setTimeout(()=> { label.textContent = t.copy; },2600);
    } catch {
      const field = $('copy-text');
      field.value = link.href;
      field.hidden = false;
      field.focus();
      field.select();
    }
  };
  readLink();
  $('demo').hidden = false;
  $('take').hidden = false;
  $('fallback').hidden = true;
})();
