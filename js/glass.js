// Жидкое стекло: за карточками плавают матовые шары, толстое стекло заворачивает их по краям.
window.glassFx = ({ box, canvas, cards, tall }) => {
  const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
  if (!gl) return null;
  const N = cards.length, state = { show: 0 };
  const FS = `precision highp float;
uniform vec2 R,S,M;uniform float t,show,night,d;uniform vec3 paper;uniform mat3 H[4];uniform float on[4];
// книзу серый фон мягко растворяется в цвете страницы, линии между блоками нет
vec3 back(float y){return mix(paper,mix(vec3(.957,.957,.962),vec3(.068,.071,.084),night),show*(1.-smoothstep(.55,.97,y/R.y)));}
// матовые шары; b размывает край и свет сразу формулой, поэтому стекло мягкое и быстрое
vec3 scene(vec2 p,float b){
  vec3 c=back(p.y);vec2 m=(M-R*.5)/R.x;
  for(int i=0;i<7;i++){
    float n=float(i);
    vec3 s=i==0?vec3(.012,.33,.078):i==1?vec3(.375,.165,.062):i==2?vec3(.165,.865,.060):i==3?vec3(.425,.845,.086):i==4?vec3(.742,.185,.080):i==5?vec3(.640,.875,.050):vec3(.915,.835,.092);
    ${tall ? 's=i==0?vec3(.90,.135,.095):i==1?vec3(.06,.30,.105):i==2?vec3(.80,.40,.060):i==3?vec3(.23,.880,.125):i==4?vec3(.20,.62,.055):i==5?vec3(.95,.60,.075):vec3(.74,.725,.065);' : ''}
    float g=clamp(show*1.9-n*.13,0.,1.);g=1.-pow(1.-g,3.);
    float r=s.z*R.x*g;if(r<1.)continue;
    vec2 o=s.xy*R+vec2(sin(t*(.34+n*.05)+n*2.),cos(t*(.29+n*.04)+n*1.3))*R.x*.011-m*R.x*(.012+s.z*.32);
    vec2 v=o-M;float l=length(v);o+=v/(l+1.)*r*.38*exp(-l*l/(r*r*2.6));
    o.y=min(o.y,R.y-r*1.1);
    vec2 q=p-o;
    // тень шара на стене
    float sd=length(q-r*vec2(.16,.24));
    c*=1.-mix(.20,.55,night)*(1.-smoothstep(r*.45-b,r*1.42+b,sd))*g*(1.-smoothstep(.84,.995,p.y/R.y));
    float e=length(q),a=1.-smoothstep(r-.8*d-b,r+.8*d+b,e);
    vec2 u=q/(r+b*.6);float z=sqrt(max(0.,1.-dot(u,u)));
    float li=dot(vec3(u,z),normalize(vec3(-.42,-.62,.66)))*.5+.5;li=mix(li,.72,clamp(b/r,0.,1.)*.45);
    vec3 day=mix(vec3(.50,.515,.54),vec3(1.),smoothstep(.10,.90,li)),dark=mix(vec3(.028,.030,.038),vec3(.30,.315,.345),smoothstep(.25,1.,li));
    day=mix(day,vec3(.93),pow(1.-z,4.)*.45);
    c=mix(c,mix(day,dark,night),a);
  }
  return c;
}
float box(vec2 p,vec2 h,float r){vec2 q=abs(p)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
void main(){
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y);
  float r=28.*d;vec2 h=S*.5;float hit=1e5;vec2 L=vec2(0.);float shade=0.;
  for(int i=0;i<4;i++){
    if(on[i]<.5)continue;
    vec3 q=H[i]*vec3(p,1.);vec2 l=(q.xy/q.z-.5)*S;
    float s=box(l,h,r);shade=max(shade,exp(-max(box(l-vec2(0.,16.*d),h,r),0.)/(26.*d)));
    if(s<hit){hit=s;L=l;}
  }
  vec3 c;
  if(hit<1.){
    vec2 e=vec2(1.,0.);
    vec2 n=normalize(vec2(box(L+e.xy,h,r)-box(L-e.xy,h,r),box(L+e.yx,h,r)-box(L-e.yx,h,r))+1e-5);
    // жидкий край: изгиб нарастает плавно, без видимой границы, рамки нет
    float k=1.-clamp(-hit/(58.*d),0.,1.),lens=k*k*k*(.55+.45*k);
    vec2 o=-n*lens*105.*d;float b=mix(mix(17.,26.,night),1.5,k*k)*d;
    vec3 g=scene(p+o,b);float cr=k*k*k;
    if(cr>.015){g.r=mix(g.r,scene(p+o*1.12,b).r,cr);g.b=mix(g.b,scene(p+o*.90,b).b,cr);}
    g=mix(g,mix(vec3(1.),vec3(.115,.12,.14),night),mix(.05,.24,night)*(1.-k*k));
    vec2 ld=normalize((M-p)/R.y*.7+vec2(-.45,-.8));
    float face=dot(n,ld),line=smoothstep(1.15*d,.15*d,abs(hit+.7*d));
    // блик толщиной в волос: ярче там, куда смотрит свет, с другой стороны лёгкая тень
    g+=line*(.04+.9*pow(max(face,0.),1.6))*mix(.55,.62,night);
    // второй блик снизу, напротив света, как у настоящего толстого стекла
    g+=line*(.55*pow(max(-face,0.),1.8))*mix(.55,.8,night);
    g+=k*k*k*k*face*mix(.045,.05,night);
    c=mix(g,scene(p,0.)*(1.-shade*mix(.11,.4,night)),smoothstep(-1.,1.,hit));
  }else c=scene(p,0.)*(1.-shade*mix(.11,.4,night));
  gl_FragColor=vec4(c,1.);
}`;
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  try { gl.attachShader(pr, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); } catch (e) { console.warn(e); return null; }
  gl.useProgram(pr); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(pr, 0, 'a'); gl.linkProgram(pr); gl.useProgram(pr); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const u = {}; for (const n of ['R', 'S', 'M', 't', 'show', 'night', 'd', 'paper', 'H', 'on']) u[n] = gl.getUniformLocation(pr, n);
  // углы карточек на экране: по ним стекло точно повторяет наклон и переворот
  const pins = cards.map(c => [0, 1, 2, 3].map(k => { const i = document.createElement('i'); i.style.cssText = `position:absolute;width:0;height:0;${k % 3 ? 'right' : 'left'}:0;${k > 1 ? 'bottom' : 'top'}:0`; c.append(i); return i; }));
  const inv = (P) => {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = P, a1 = x1 - x2, a2 = x3 - x2, b1 = y1 - y2, b2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, q = a1 * b2 - a2 * b1;
    const g = (sx * b2 - a2 * sy) / q, h = (a1 * sy - sx * b1) / q, a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0, d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
    // обратная матрица с точностью до множителя, по столбцам
    return [e - f * h, f * g - d, d * h - e * g, c * h - b, a - c * g, b * g - a * h, b * f - c * e, c * d - a * f, a * e - b * d];
  };
  const mouse = { x: innerWidth * .3, y: 0 }; let last = 0, sm = { ...mouse }, seen = false, held = false, busy = false, q = 1, sum = 0, cnt = 0, was = 0, night = document.documentElement.dataset.theme === 'night' ? 1 : 0;
  addEventListener('pointermove', e => { mouse.x = e.clientX; mouse.y = e.clientY; }, { passive: true });
  const H = new Float32Array(9 * 4), on = new Float32Array(4);
  // рисуем в одном такте с карточками и после них, иначе стекло отстаёт на кадр и дрожит
  const frame = time => {
    const now = time * 1000, gap = now - was; was = now;
    // не успевает видеокарта: тихо снижаем чёткость фона, текст это не трогает
    if (gap < 120 && !window.riding) { sum += gap; if (++cnt === 45) { if (sum / cnt > 19.5 && q > .5) q = Math.max(.5, q - .2); sum = cnt = 0; } }
    if (window.riding) { if (held) return; held = true; } else held = false; // во время лифта хватает одного кадра
    const b = box.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, tall ? 1.15 : 1.35) * q, w = Math.round(box.clientWidth * d), h = Math.round(box.clientHeight * d);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
    for (let i = 0; i < N; i++) {
      const P = pins[i].map(p => { const r = p.getBoundingClientRect(); return [(r.left - b.left) * d, (r.top - b.top) * d]; });
      const area = (P[1][0] - P[0][0]) * (P[3][1] - P[0][1]) - (P[3][0] - P[0][0]) * (P[1][1] - P[0][1]);
      on[i] = area > 400 * d ? 1 : 0; if (on[i]) { const m = inv(P), k = 1 / (Math.abs(m[8]) + 1e-6); for (let j = 0; j < 9; j++) H[i * 9 + j] = m[j] * k * Math.sign(m[8] || 1); }
    }
    const dark = document.documentElement.dataset.theme === 'night'; night += ((dark ? 1 : 0) - night) * (1 - Math.exp(-(now - last) / 160)); last = now;
    sm.x += (mouse.x - sm.x) * .06; sm.y += (mouse.y - sm.y) * .06;
    const pc = getComputedStyle(box).backgroundColor.match(/[\d.]+/g).map(v => v / 255);
    gl.uniform2f(u.R, w, h); gl.uniform2f(u.S, cards[0].offsetWidth * d, cards[0].offsetHeight * d); gl.uniform2f(u.M, (sm.x - b.left) * d, (sm.y - b.top) * d);
    gl.uniform1f(u.t, now / 1000 % 1000); gl.uniform1f(u.show, state.show); gl.uniform1f(u.night, night); gl.uniform1f(u.d, d); gl.uniform3f(u.paper, pc[0], pc[1], pc[2]);
    gl.uniformMatrix3fv(u.H, false, H); gl.uniform1fv(u.on, on); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !busy) { busy = true; was = 0; gsap.ticker.add(frame); } else if (!seen && busy) { busy = false; gsap.ticker.remove(frame); } }).observe(box);
  return state;
};
