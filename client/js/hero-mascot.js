// ===========================
// hero-mascot.js — the sailor boy in the home hero
// ===========================
// Jumps in from the right edge onto the top edge of the search box, opens
// the spyglass and then keeps looking left and right through it (loop). The jump
// plays once per visit; coming back to the home page he is already standing
// there, looking.
//
// The videos are ordinary H.264 MP4s with "stacked alpha": the colour picture on
// top, its transparency as a grey picture underneath. A small WebGL shader puts
// them back together on a canvas, which works the same in every browser
// (Safari has no transparent WebM). Layering: in front of the background and the
// particles, behind the title and the search box.
(function () {
  'use strict';

  var hero = document.getElementById('hero');
  if (!hero) return;

  var BASE = 'images/mascot/';
  var SEEN_KEY = 'pv-mascot-intro';
  var FLIGHT_MS = 550;   // the jump across the hero; the video lands him at ~0.5 s
  var START_DELAY = 1100; // after the hero title and search box have eased in

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Layer over the whole hero that clips him, so the jump in from past the right
  // edge never widens the page; box: where he stands; stage: horizontal flight;
  // hop: the arc of the jump
  var wrap = document.createElement('div');
  wrap.className = 'hero-mascot';
  wrap.setAttribute('aria-hidden', 'true');
  var box = document.createElement('div');
  box.className = 'hero-mascot-box';
  var stage = document.createElement('div');
  stage.className = 'hero-mascot-stage';
  var hop = document.createElement('div');
  hop.className = 'hero-mascot-hop';
  stage.appendChild(hop);
  box.appendChild(stage);
  wrap.appendChild(box);
  // Behind the hero content (title, search), above the particles
  hero.insertBefore(wrap, hero.querySelector('.container'));

  // --- Where he stands: on the top edge of the search box, near its right end.
  // Measured from the real layout, so it holds at every screen size;
  // offsetTop/Left ignore the entrance transforms that are still running. ---
  var card = hero.querySelector('.search-container');
  var title = hero.querySelector('.hero-title');
  var sub = hero.querySelector('.hero-subtitle');
  var RATIO = 564 / 652;   // width / height of the mascot picture
  var SOLE = 0.975;        // his soles, as a share of the picture's height (all frames)
  var FEET_RIGHT = 0.78;   // right end of his feet, as a share of its width
  // Left edge of his silhouette while he looks around, as a share of the box
  // width, per 5% band of its height (top to bottom): 25-45% is the spyglass
  var EDGE = [0.41, 0.32, 0.28, 0.28, 0.29, 0.04, 0.02, 0.02, 0.09, 0.30,
              0.33, 0.39, 0.43, 0.43, 0.43, 0.41, 0.43, 0.39, 0.36, 0.36];
  var GAP = 12;            // between the title / subtitle text and him
  var boxH = 0;            // his height on screen (CSS px), set by place()

  function pos(el) {
    var x = 0, y = 0;
    for (var e = el; e && e !== hero; e = e.offsetParent) {
      x += e.offsetLeft;
      y += e.offsetTop;
    }
    return { x: x, y: y };
  }

  // Left edge of his silhouette (hero x) across the rows y0..y1, or null when
  // those rows miss him
  function silhouetteLeft(y0, y1, top, left, w, h) {
    var b0 = Math.floor((y0 - top) / h * 20);
    var b1 = Math.floor((y1 - top) / h * 20);
    if (b1 < 0 || b0 > 19) return null;
    var edge = 1;
    for (var b = Math.max(0, b0); b <= Math.min(19, b1); b++) edge = Math.min(edge, EDGE[b]);
    return left + edge * w;
  }

  // Each line of the title: its right end and rows, in hero coordinates
  // (offsets cancel the entrance transform, which only moves it vertically)
  function titleLines() {
    if (!title) return [];
    var hr = hero.getBoundingClientRect();
    var tr = title.getBoundingClientRect();
    var t = pos(title);
    var range = document.createRange();
    range.selectNodeContents(title);
    return Array.prototype.map.call(range.getClientRects(), function (r) {
      return { right: r.right - hr.left, top: t.y + r.top - tr.top, bottom: t.y + r.bottom - tr.top };
    });
  }

  function place() {
    // Measure the layout as it is without any room made for him, so the result
    // never depends on how the texts happened to wrap before
    if (title) title.style.paddingRight = '';
    if (sub) sub.style.paddingRight = '';
    var heroW = hero.clientWidth;
    var small = window.innerWidth < 992;
    var c = pos(card);
    var cardRight = c.x + card.offsetWidth;
    var corner = parseFloat(getComputedStyle(card).borderTopRightRadius) || 0;
    var room = c.y - (small ? 70 : 100);   // space under the header
    var minH = small ? 110 : 200;
    var maxH = small ? Math.min(280, Math.max(120, heroW * 0.36)) : 380;
    var full = Math.round(Math.min(maxH, Math.max(minH, room)));
    var lines = titleLines();
    var h, w, left, top;

    function size(next) {
      h = next;
      w = Math.round(h * RATIO);
      // feet on the straight part of the edge, clear of the rounded corner;
      // never past the hero
      left = Math.round(Math.min(cardRight - corner - 6 - w * FEET_RIGHT, heroW - 6 - w));
      top = Math.round(c.y - h * SOLE);
    }
    function titleClear() {
      for (var i = 0, x; i < lines.length; i++) {
        x = silhouetteLeft(lines[i].top, lines[i].bottom, top, left, w, h);
        if (x !== null && lines[i].right + GAP > x) return false;
      }
      return true;
    }
    // A little smaller when the title's line ends come too close to him
    var floor = Math.max(minH, Math.round(full * 0.8));
    size(full);
    while (!titleClear() && h > floor) size(Math.max(floor, h - 10));
    // A title too long to stand beside him (another language): it wraps sooner
    if (!titleClear()) {
      size(full);
      var t = pos(title);
      var tx = silhouetteLeft(t.y, t.y + title.offsetHeight, top, left, w, h);
      if (tx !== null) title.style.paddingRight = Math.round(t.x + title.offsetWidth - tx + GAP) + 'px';
      top = Math.round(pos(card).y - h * SOLE);
    }

    // The subtitle stops short of him where its lines cross his height. A new
    // wrap moves the search box (and him with it), so measure again until it
    // settles (the room only ever grows)
    if (sub) {
      for (var n = 0, pad = 0, next, s, x; n < 4; n++) {
        s = pos(sub);
        x = silhouetteLeft(s.y, s.y + sub.offsetHeight, top, left, w, h);
        next = x === null ? 0 : Math.max(0, Math.round(s.x + sub.offsetWidth - x + GAP));
        if (next <= pad) break;
        pad = next;
        sub.style.paddingRight = pad + 'px';
        top = Math.round(pos(card).y - h * SOLE);
      }
    }
    box.style.top = top + 'px';
    box.style.left = left + 'px';
    box.style.width = w + 'px';
    box.style.height = h + 'px';
    boxH = h;
  }

  place();
  var queued = false;
  function queuePlace() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; place(); });
  }
  if (window.ResizeObserver) {
    // hero: screen size; card: tab switch; title and subtitle: fonts, language
    var ro = new ResizeObserver(queuePlace);
    [hero, card, title, sub].forEach(function (el) { if (el) ro.observe(el); });
  } else {
    window.addEventListener('resize', queuePlace);
  }

  // Still picture: reduced motion, no WebGL, or until the video has a frame
  var poster = new Image();
  poster.className = 'hero-mascot-poster';
  poster.alt = '';
  poster.decoding = 'async';
  poster.src = BASE + 'sailor-poster.webp';
  hop.appendChild(poster);

  if (reduce) {
    wrap.classList.add('is-in');
    return;
  }

  var canvas = document.createElement('canvas');
  canvas.className = 'hero-mascot-canvas';
  var gl = canvas.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) {
    wrap.classList.add('is-in');
    return;
  }
  hop.appendChild(canvas);

  // --- WebGL: one textured quad; colour from the top half, alpha from the bottom.
  // The canvas is drawn at the size it is shown (device pixels). Where that is
  // smaller than the video, each pixel averages the 4x4 samples it covers, so
  // his edges stay smooth instead of turning jagged as in a plain downscale ---
  var VERT =
    'attribute vec2 p;varying vec2 uv;' +
    'void main(){uv=vec2((p.x+1.)*.5,(1.-p.y)*.5);gl_Position=vec4(p,0.,1.);}';
  var FRAG =
    '#ifdef GL_FRAGMENT_PRECISION_HIGH\nprecision highp float;\n#else\nprecision mediump float;\n#endif\n' +
    'varying vec2 uv;uniform sampler2D t;uniform vec2 s;uniform vec2 m;' +
    'void main(){vec4 o=vec4(0.);' +
    'for(int i=0;i<4;i++)for(int j=0;j<4;j++){' +
    'vec2 q=clamp(uv+(vec2(float(i),float(j))/3.-.5)*s,m,1.-m);' +
    'o+=vec4(texture2D(t,vec2(q.x,q.y*.5)).rgb,texture2D(t,vec2(q.x,.5+q.y*.5)).r);}' +
    'o/=16.;gl_FragColor=vec4(min(o.rgb,vec3(o.a)),o.a);}';

  function shader(type, src) {
    var s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return s;
  }
  var prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VERT));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FRAG));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    // The shader does not run here: the still picture stays
    hop.removeChild(canvas);
    wrap.classList.add('is-in');
    return;
  }
  gl.useProgram(prog);
  var buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(prog, 'p');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var spreadLoc = gl.getUniformLocation(prog, 's');  // how far the 4x4 samples reach
  var marginLoc = gl.getUniformLocation(prog, 'm');  // half a texel: stay inside each half
  var tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.clearColor(0, 0, 0, 0);

  function video(name, loop) {
    var v = document.createElement('video');
    v.className = 'hero-mascot-src';
    v.muted = true;
    v.defaultMuted = true;
    v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.setAttribute('muted', '');
    v.preload = 'auto';
    v.loop = loop;
    v.src = BASE + name;
    wrap.appendChild(v);
    return v;
  }

  var seen = false;
  try { seen = sessionStorage.getItem(SEEN_KEY) === '1'; } catch (e) { /* storage off */ }

  var loopVideo = video('sailor-loop.mp4', true);
  var introVideo = seen ? null : video('sailor-intro.mp4', false);
  var current = introVideo || loopVideo;
  var drawing = false;
  var visible = true;

  function draw() {
    if (current.readyState < 2) return;
    var vw = current.videoWidth, vh = current.videoHeight / 2;
    // As many pixels as he takes on screen, never more than the video has
    var h = Math.max(1, Math.min(vh, Math.round(boxH * (window.devicePixelRatio || 1))));
    var w = Math.max(1, Math.round(h * vw / vh));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
    }
    // One canvas pixel covers vw/w video pixels; bilinear sampling already
    // spans one of them, the 4x4 samples spread over the rest
    gl.uniform2f(spreadLoc, Math.max(0, vw / w - 1) / vw, Math.max(0, vh / h - 1) / vh);
    gl.uniform2f(marginLoc, 0.5 / vw, 0.5 / vh);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, current);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (!wrap.classList.contains('has-video')) wrap.classList.add('has-video');
  }

  // Draw every decoded frame (requestVideoFrameCallback where supported)
  function loopDraw() {
    if (!drawing) return;
    draw();
    if (current.requestVideoFrameCallback) current.requestVideoFrameCallback(loopDraw);
    else requestAnimationFrame(loopDraw);
  }

  function startDrawing() {
    if (drawing) return;
    drawing = true;
    loopDraw();
  }

  function play(v) {
    var p = v.play();
    if (p && p.catch) p.catch(function () { /* autoplay blocked: the poster stays */ });
  }

  function update() {
    var run = visible && !document.hidden;
    if (run) {
      play(current);
      drawing = false;
      startDrawing();
    } else {
      current.pause();
      drawing = false;
    }
  }

  if (introVideo) {
    // The intro stops on the frame right before the loop's first one, while he
    // stands still, so the switch can't be seen (the loop also closes on that
    // pose: its last frames blend into its first)
    introVideo.addEventListener('ended', function () {
      current = loopVideo;
      try { loopVideo.currentTime = 0; } catch (e) { /* not loaded yet */ }
      update();
      introVideo.removeAttribute('src');
      introVideo.load();
    });
  }

  function begin() {
    if (introVideo) {
      try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (e) { /* storage off */ }
      // The jump: from just past the right edge of the hero to the landing spot,
      // with an arc; the video lands him while the flight ends
      var rect = stage.getBoundingClientRect();
      var startX = hero.getBoundingClientRect().right - rect.left + 20;
      stage.animate(
        [{ transform: 'translateX(' + startX + 'px)' }, { transform: 'translateX(0)' }],
        { duration: FLIGHT_MS, easing: 'cubic-bezier(0.25, 0.8, 0.35, 1)', fill: 'both' }
      );
      hop.animate(
        [
          { transform: 'translateY(0)' },
          { transform: 'translateY(-7%)', offset: 0.45 },
          { transform: 'translateY(0)' },
        ],
        { duration: FLIGHT_MS, easing: 'ease-in-out' }
      );
    }
    wrap.classList.add('is-in');
    update();
  }

  // Start once the first video can play and the hero entrance has finished
  var ready = new Promise(function (resolve) {
    if (current.readyState >= 3) return resolve();
    current.addEventListener('canplay', function once() {
      current.removeEventListener('canplay', once);
      resolve();
    });
  });
  var settled = new Promise(function (resolve) {
    setTimeout(resolve, introVideo ? START_DELAY : 0);
  });
  Promise.all([ready, settled]).then(begin);

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      visible = entries[0].isIntersecting;
      if (wrap.classList.contains('is-in')) update();
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () {
    if (wrap.classList.contains('is-in')) update();
  });
})();
