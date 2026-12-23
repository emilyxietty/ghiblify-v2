import { HEIGHT, WIDTH } from "./scenes";

export const MAX_EYES = 36;
/** Resolution of the air simulation, and of the water height field. */
export const FIELD: [number, number] = [256, 138];
export const WAVE: [number, number] = [1024, 384];

export const VERT = `#version 300 es
in vec2 a; out vec2 uv; uniform vec4 fit; uniform float flip;
void main(){ vec2 s = a*.5+.5; if(flip>.5) s.y = 1.-s.y; uv = fit.xy + s*fit.zw; gl_Position = vec4(a,0,1); }`;

const SEG = `float seg(vec2 p, vec2 a, vec2 b){ vec2 d=b-a; float t=clamp(dot(p-a,d)/max(dot(d,d),1e-9),0.,1.); return length(p-a-d*t); }`;

// The cursor stirs the air; the air carries itself onward and dies down.
export const WIND = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D s; uniform vec2 px, from, to, push; uniform float burst;
${SEG}
void main(){
  vec2 asp = vec2(${(WIDTH / HEIGHT).toFixed(4)},1), back = uv-texture(s,uv).xy*.0085/asp;
  vec2 w = texture(s,back).xy*.6;
  w += .1*(texture(s,back+vec2(px.x,0)).xy+texture(s,back-vec2(px.x,0)).xy+texture(s,back+vec2(0,px.y)).xy+texture(s,back-vec2(0,px.y)).xy);
  w *= .972;
  float r = seg(uv*asp,from*asp,to*asp);
  w += push*exp(-r*r/.0075);
  vec2 away = (uv-to)*asp; float l = length(away);
  w += burst*away/max(l,.001)*exp(-l*l/.03);
  o = vec4(w/max(1.,length(w)/1.3),0,1);
}`;

// What the air pushes on: damped springs (xy lean, zw velocity).
export const SPRING = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D s, wind;
void main(){
  vec4 c = texture(s,uv);
  vec2 v = (c.zw - c.xy*.013 + texture(wind,uv).xy*.017)*.95;
  o = vec4(clamp(c.xy+v,-1.4,1.4), v);
}`;

// The water is simulated flat, as seen from above, and laid into the picture in
// perspective: rings are true circles that flatten towards the horizon.
// plane = horizon, near, depth scale, far distance
const PLANE = `uniform vec4 plane;
float dist(float y){ return (1.+plane.y)/(clamp((y-plane.x)/(1.-plane.x),0.,1.)+plane.y); }
vec2 toWater(vec2 u){ float d=dist(u.y); return vec2((u.x-.5)*d/plane.w+.5,(plane.w-d)/(plane.w-1.)); }
vec2 toPicture(vec2 w){ float d=plane.w-w.y*(plane.w-1.); return vec2((w.x-.5)*plane.w/d+.5, plane.x+((1.+plane.y)/d-plane.y)*(1.-plane.x)); }`;

export const RIPPLE = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D s, mask; uniform vec2 px, from, to, k; uniform float amp, drop, swell;
${SEG}
${PLANE}
void main(){
  vec2 c = texture(s,uv).xy;
  float lx = texture(s,uv+vec2(px.x,0)).x+texture(s,uv-vec2(px.x,0)).x-2.*c.x;
  float ly = texture(s,uv+vec2(0,px.y)).x+texture(s,uv-vec2(0,px.y)).x-2.*c.x;
  float h = c.x+(c.x-c.y)*.99+k.x*lx+k.y*ly;
  vec2 q = vec2(plane.w,(plane.w-1.)*plane.z), here = uv*q;
  float r = seg(here,toWater(from)*q,toWater(to)*q), l = length(here-toWater(to)*q);
  float size = swell*swell;
  h += amp*exp(-r*r/(.00006*size))+drop*exp(-l*l/(.00016*size));
  h *= mix(.994,.998,clamp(swell-1.,0.,1.))*smoothstep(.02,.5,texture(mask,toPicture(uv)).r);
  o = vec4(h,c.x,0,1);
}`;

// mask: r = water, g = the floating shape
export const FRAG = `#version 300 es
precision highp float; in vec2 uv; out vec4 o;
uniform sampler2D img, pupils, mask, spring, ripple;
uniform float t, floatMove, steam, swell; uniform vec2 look, rides;
uniform vec4 pupil[${MAX_EYES}]; uniform vec3 size[${MAX_EYES}]; uniform int eyes;
uniform vec3 crestInk, troughInk, lineInk, tint; uniform float line, idle, soft, rim;
const vec2 S = vec2(${WIDTH}.,${HEIGHT}.);
${PLANE}
float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<5;i++){ s+=a*noise(p); p=p*2.03+17.; a*=.5; } return s; }

// img has empty eyeballs, with the shape of each eye in its alpha. The pupils
// are cut-outs, laid down only inside that shape.
vec3 gaze(vec2 p, vec3 c, vec4 P, vec2 r){
  vec2 a = p-P.xy-P.zw; if(any(greaterThan(abs(a),r+4.))) return c;
  vec4 d = texture(pupils,(p-P.zw)/S);
  return mix(c, d.rgb, d.a*texture(img,p/S).a);
}
void main(){
  vec2 p = uv*S, m = texture(mask,uv).rg, off = vec2(0);
  vec2 air = texture(spring,uv).xy;
  float start = smoothstep(0.,2.5,t); // opens as the plain still, then stirs

  if(m.g>.01){ // the bubble: bobs, leans, and rides the water under it
    off += m.g*(vec2(sin(t*.7)*.35,sin(t*1.1))*floatMove*.6 + look*floatMove*1.5 + air*7.);
    vec2 at = toWater(rides/S), e = vec2(.02,0);
    float lift = texture(ripple,at).x, tip = texture(ripple,at+e).x-texture(ripple,at-e).x;
    lift /= 1.+abs(lift)*2.; tip /= 1.+abs(tip)*2.;
    off += m.g*vec2(-tip*22.,-lift*34.+tip*(p.x-rides.x)*.07);
  }

  // water, drawn rather than lit: held frames, wobbling outlines, flat fills
  float d = dist(uv.y), crest = 0., trough = 0., ink = 0.;
  if(m.r>.01){
    float frame = floor(t*8.);
    vec2 w = toWater(uv), dims = vec2(plane.w,(plane.w-1.)*plane.z), world = w*dims;
    vec2 wobble = (vec2(noise(world*22.+frame*3.7),noise(world*22.-frame*5.3+40.))-.5)*(1.-.5*soft);
    float h = texture(ripple,w+wobble*.012/dims).x/swell;
    float hand = noise(world*vec2(11.,14.)+frame*1.9), edge = (.1+.16*hand)*pow(min(swell/2.4,1.),1.6);
    h += soft*(noise(world*vec2(38.,70.))-.5)*.05; // dry brush
    float up = h-edge, down = -h-edge*1.25, au = max(fwidth(up),1e-5), ad = max(fwidth(down),1e-5);
    crest = smoothstep(-au,au,up); trough = smoothstep(-ad,ad,down);
    // washes: a feathered edge, fullest near the rim and thinner in the middle
    if(soft>0.){ crest = smoothstep(-.04,.13,up)*(1.-.6*rim*smoothstep(.13,.4,up)); trough = smoothstep(-.03,.12,down); }
    ink = step(.01,line)*(1.-smoothstep(0.,1.,abs(up)/au-line*(.25+1.1*hand)));
    // idle water: a few long brush marks that slide and come and go
    float mark = noise(vec2(world.x*2.6+frame*.012,world.y*24.-frame*.03))*.6+.4*noise(vec2(world.x*7.-frame*.02,world.y*31.+9.));
    crest = max(crest,start*idle*smoothstep(.775-.03*soft,.79+.05*soft,mark)*(1.-trough));
    // the picture under a wave is pushed over in one piece, not refracted
    vec2 e = 5./vec2(${WAVE[0]}.,${WAVE[1]}.);
    vec2 push = vec2(texture(ripple,w+vec2(e.x,0)).x-texture(ripple,w-vec2(e.x,0)).x, texture(ripple,w+vec2(0,e.y)).x-texture(ripple,w-vec2(0,e.y)).x)/swell;
    off += m.r*(vec2(sin(world.y*34.+frame*.9)*2.2*start/d,0.) + push/(.35+length(push))*vec2(15.,7.)*(1.-.7*soft)/d);
  }

  vec3 c = texture(img,uv-off/S).rgb;
  for(int i=0;i<eyes;i++) if(length(p-pupil[i].xy)<size[i].z) c = gaze(p,c,pupil[i],size[i].xy);

  if(soft>0.){ // pastels glazed over the colour already there
    vec3 pastel = mix(crestInk,tint,smoothstep(.3,.7,noise(p*vec2(.009,.03)+3.)));
    c = mix(c,mix(c,troughInk,.55),trough*.6*m.r);
    c = mix(c,mix(1.-(1.-c)*(1.-pastel*.4),pastel,.6),crest*.85*m.r);
  } else {
    float flat_ = smoothstep(.45,.55,m.r);
    c = mix(c,troughInk,trough*.6*flat_);
    c = mix(c,crestInk,crest*.82*flat_);
    c = mix(c,lineInk,ink*flat_);
  }

  if(steam>0.){
    vec2 sp = p*.0026-air*.55;
    float s = fbm(sp+vec2(sin(t*.1)*.4,t*.16)+fbm(sp*1.7-vec2(0,t*.07)));
    s = smoothstep(.42,.95,s)*mix(.95,.45,uv.y)*exp(-3.2*length(air));
    c = mix(c,vec3(1.,.985,.94),s*steam*start);
  }
  o = vec4(c,1);
}`;
