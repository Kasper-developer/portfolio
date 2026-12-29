// Живой водопад: картинка water.webp течёт вниз, статуи и бассейн остаются на месте.
// Без WebGL видна обычная картинка.
async function waterFx({ stage, canvas, plate }) {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return;
  const tight = matchMedia('(max-width:560px),(max-width:1100px) and (orientation:portrait)').matches;
  const fs = `precision highp float;
${tight ? '#define TIGHT' : ''}
uniform vec2 R;uniform vec4 P;uniform float t;uniform sampler2D A;uniform vec3 Q[12];uniform vec4 C;
float man(vec2 u,vec2 c){vec2 d=(u-c)/vec2(.074,.098);return smoothstep(1.25,.9,length(d));}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float rnd(vec2 v){vec3 q=fract(vec3(v.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// мелкие капли падают вместе с водой и видны только там, где её тронули
float drops(vec2 p,float s,float seed,float k){
  float col=floor(p.x/s),sp=R.y*(.55+.5*rnd(vec2(col,seed)));
  vec2 g=vec2(p.x,p.y-t*sp)/vec2(s,s*4.),id=floor(g),f=fract(g)-.5;
  float h=rnd(id+seed);
  f.x+=(rnd(id+seed+7.)-.5)*.5;
  float a=smoothstep(.20,.05,length(f*vec2(1.,.62+h)));
  return a*step(1.-.7*k,h);
}
float soft(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(i),rnd(i+vec2(1.,0.)),f.x),mix(rnd(i+vec2(0.,1.)),rnd(i+1.),f.x),f.y);}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y),u=(p-P.xy)/P.zw;
  float lit=0.;
  for(int i=0;i<12;i++){vec2 d=p-Q[i].xy;float r=R.y*.078;lit+=exp(-dot(d,d)/(r*r))*Q[i].z;}
  lit=1.-exp(-lit*.9);
  {float l=length(p-C.xy);lit+=exp(-pow((l-C.z)/(R.y*.036),2.))*C.w*.9;}
  u.x=abs(u.x);u.x=u.x>1.?2.-u.x:u.x;u.y=clamp(u.y,.001,.999);
  float line=.838;
  vec3 still=texture2D(A,u).rgb,c;
  // стена течёт до самой пены (.845), ниже бассейн
  float edge=smoothstep(.836,.847,u.y);vec3 wallc=vec3(0.),pool=vec3(0.);
  if(edge<1.){
    float hold=max(max(
#ifdef TIGHT
0.
#else
man(u,vec2(.660,.360))
#endif
,man(u,vec2(.660,.035))),max(max(man(u,vec2(.472,.185)),man(u,vec2(.862,.190))),max(man(u,vec2(.120,.190)),man(u,vec2(.288,.190)))));
    float fade=1.-hold,up=.5*smoothstep(.74,.83,u.y);
    float sp=.42+.06*sin(u.x*40.);
    float a=fract(t*sp),b=fract(t*sp+.5),amp=.062*fade;
#ifdef TIGHT
    vec2 q=vec2(u.x*1.414,u.y);
    float far=min(seg(q,vec2(.9347,.286),vec2(.9347,.425))-.017,min(seg(q,vec2(.9347,.408),vec2(.8450,.434)),seg(q,vec2(.9347,.408),vec2(1.0200,.440)))-.010);
    amp=min(amp,max(0.,far)*1.7);fade*=smoothstep(0.,.006,far);
#endif
    vec3 x=texture2D(A,u-vec2(0.,(a-.5+up)*amp)).rgb,y=texture2D(A,u-vec2(0.,(b-.5+up)*amp)).rgb;
    c=mix(x,y,abs(a*2.-1.));
    wallc=mix(still,(c-.5)*1.12+.5,fade);
  }
  if(edge>0.){
    float d=max(0.,(u.y-line)/(1.-line)),foam=exp(-pow((u.y-.856)/.011,2.));
    vec2 w=vec2(sin(u.y*420.+t*2.1)*.0011+sin(u.x*90.-t*1.3)*.0008,sin(u.x*140.+t*1.7)*.0022)*smoothstep(.05,.4,d);
    w+=foam*vec2(soft(vec2(u.x*70.+t*.8,t*1.6))-.5,(soft(vec2(u.x*110.,t*2.))-.5)*.8)*.0042;
    pool=texture2D(A,vec2(u.x+w.x,max(u.y+w.y,.8445))).rgb*(1.+.10*sin(u.x*60.+u.y*300.-t*1.6)*d);
  }
  c=mix(wallc,pool,edge);
  float k=clamp(lit,0.,1.),wall=smoothstep(line+.03,line-.01,(p.y-P.y)/P.w);
  c=mix(c,c*1.42+vec3(.05,.065,.075),k);
  c+=vec3(.92,.97,1.)*(drops(p,R.y*.0065,3.,k)*.95+drops(p,R.y*.0105,11.,k)*.55)*k*wall;
  gl_FragColor=vec4(c,1.);
}`;
  let pr;
  try {
    const mk = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    pr = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
    try { await plate.decode(); } catch {}
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const put = i => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, i);
    // берём уже загруженную картинку; если браузер не разрешает, качаем её отдельно
    try { put(plate); } catch { const r = await fetch(plate.currentSrc || plate.src); if (!r.ok) throw new Error('water'); put(await createImageBitmap(await r.blob())); }
  } catch (e) { console.warn(e); return; }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const u = Object.fromEntries(['R', 'P', 't', 'Q', 'C'].map(n => [n, gl.getUniformLocation(pr, n)]));
  let d = 1, first = true, q = 1, sum = 0, cnt = 0, odd = false;
  const size = () => { d = Math.min(devicePixelRatio || 1, tight ? 1.1 : 1.25) * q; const cw = Math.round(stage.clientWidth * d), ch = Math.round(stage.clientHeight * d); if (canvas.width === cw && canvas.height === ch) return; canvas.width = cw; canvas.height = ch; gl.viewport(0, 0, canvas.width, canvas.height); };
  size(); addEventListener('resize', size);
  // под мышкой вода светлеет и летят брызги, клик пускает кольцо света
  const trail = Array.from({ length: 12 }, () => [0, 0, 0]), flat = new Float32Array(36), wave = { x: 0, y: 0, at: -9 };
  let head = 0, px = 0, py = 0, old = performance.now();
  const at2 = e => { const s = stage.getBoundingClientRect(); const z = s.width / stage.clientWidth; return [(e.clientX - s.left) / z, (e.clientY - s.top) / z]; };
  stage.addEventListener('pointermove', e => {
    const [x, y] = at2(e), v = Math.hypot(x - px, y - py); if (v < 14) return;
    trail[head = (head + 1) % 12] = [x, y, Math.min(1, .25 + v / 90)]; px = x; py = y;
  });
  stage.addEventListener('pointerdown', e => { [wave.x, wave.y] = at2(e); wave.at = performance.now() / 1000; });
  const draw = now => {
    requestAnimationFrame(draw);
    const s = stage.getBoundingClientRect(); if (s.bottom < 0) return;
    const gap = now - old; if (gap < 120 && !window.riding) { sum += gap; if (++cnt === 45) { if (sum / cnt > 19.5 && q > .55) { q -= .2; size(); } sum = cnt = 0; } }
    if (s.width < stage.clientWidth * .6 && (odd = !odd)) { old = now; return; } // в маленькой карточке хватает половины кадров
    const b = plate.getBoundingClientRect(), z = d * stage.clientWidth / s.width; // сцена может быть сжата в карточку
    gl.uniform2f(u.R, canvas.width, canvas.height); gl.uniform4f(u.P, (b.left - s.left) * z, (b.top - s.top) * z, b.width * z, b.height * z); gl.uniform1f(u.t, now / 1000 % 1000);
    const dt = Math.min(.1, (now - old) / 1000), g = now / 1000 - wave.at; old = now;
    trail.forEach((q, i) => { q[2] *= Math.exp(-dt * 2.2); flat.set([q[0] * d, q[1] * d, q[2]], i * 3); });
    gl.uniform3fv(u.Q, flat); gl.uniform4f(u.C, wave.x * d, wave.y * d, g * canvas.height * .56, g < 2.2 ? 1 - g / 2.2 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (first) { first = false; canvas.style.opacity = 1; }
  };
  requestAnimationFrame(draw);
}
