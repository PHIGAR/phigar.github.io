// เอนจินหมึก: WebGL2 ล้วน เก็บเส้นเป็นเวกเตอร์ แล้วให้ GPU วาดใหม่ทุกครั้งที่ซูม จึงคมทุกระยะ
// ลำดับชั้น: ink (สี + วัสดุ) , live (เส้นที่กำลังเขียน) , hl (ไฮไลต์แบบดูดกลืนแสง) , wet (หมึกเปียก) -> compose (กระดาษ + แสงโคมไฟ)
'use strict';
const PW = 1000, PH = 1414;            // ขนาดหน้ากระดาษในหน่วยของแอพ (สัดส่วน A4)
const B = { FOUNTAIN: 1, BALL: 0, PENCIL: 2, HL: 3, BRUSH: 4, METAL: 5, SMEAR: 6, HOLO: 7 };
// หมึกเปียกที่ตาเห็น: ปกติแค่ปากกาหมึกซึมกับพู่กันที่เข้มกว่าเดิมนิดหนึ่งแล้วแห้งเร็ว ปากกาเจลกับดินสอไม่มี  โหมดหมึกวาว (gloss) ใช้เวลาตาม DRY
const SOAK = { 1: 1.2, 4: 1.6 };
const DRY = { 0: 2.5, 1: 8, 2: 0, 3: 0, 4: 10, 5: 4, 6: 0, 7: 4 };   // วินาทีจนหมึกแห้ง
const PS = 5;                          // จุดหนึ่งจุด = x, y, รัศมี, ความเข้ม, เวลา(ms)
const FL = 11;                         // float ต่อหนึ่งท่อนเส้นบน GPU

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 A; layout(location=1) in vec3 Bp; layout(location=2) in vec2 D;
layout(location=3) in vec4 C; layout(location=4) in vec2 E;
uniform vec3 uView; uniform vec2 uCss; uniform float uDpr;
flat out vec3 a; flat out vec3 b; flat out vec2 d; flat out vec3 c; flat out int ty; flat out vec2 e; out vec2 p;
uniform float uCz[64]; uniform int uCn; flat out float rk; flat out float zz;   // ชั้นของเส้น เทียบกับรูปและโน้ตที่แปะทับ
void main(){
  zz=floor(E.x); rk=0.; for(int i=0;i<uCn;i++) if(uCz[i]<=zz) rk+=1.;
  a=A; b=Bp; d=D; c=C.rgb; ty=int(C.a*255.+.5); e=vec2(fract(E.x),E.y);
  vec2 dir=b.xy-a.xy; float l=length(dir); dir = l>1e-4 ? dir/l : vec2(1,0);
  float pad=max(a.z,b.z)+1.5/(uView.z*uDpr)+.6;
  float t=float(gl_VertexID>>1), s=float(gl_VertexID&1)*2.-1.;
  p=mix(a.xy,b.xy,t)+dir*(t*2.-1.)*pad+vec2(-dir.y,dir.x)*s*pad;
  vec2 q=(p*uView.z+uView.xy)/uCss*2.-1.;
  gl_Position=vec4(q.x,-q.y,0,1);
}`;

const FS_HEAD = `#version 300 es
precision highp float; precision highp int;
flat in vec3 a; flat in vec3 b; flat in vec2 d; flat in vec3 c; flat in int ty; flat in vec2 e; in vec2 p;
uniform vec3 uView; uniform float uDpr; uniform sampler2D uPaper; uniform float uNow;
flat in float rk; flat in float zz; uniform sampler2D uCov,uLft; uniform vec4 uLm,uLb; uniform int uCn; uniform float uLz; uniform float uCt,uOp;
// เส้นที่อยู่ใต้โน้ตหรือรูปจะไม่ถูกวาดตรงนั้น: uCov = ชั้นบนสุดที่ปิดอยู่ , uLft = สิ่งที่กำลังยกลาก
// เมื่อมีรูปในเลเยอร์ที่ทำให้จาง uCov มีสามช่อง: r ชิ้นบนสุด g ความทึบของมัน b ชิ้นทึบบนสุด  uCt = จำนวนชิ้นที่อยู่ไม่เกินเลเยอร์ของเส้น
bool under(){
  if(uCn>0){ vec3 m=texture(uCov,p/vec2(1000.,1414.)).rgb*255.; if((m.r>rk+.5 && m.r<uCt+.5) || (uCt<63.5 && m.b>rk+.5)) return true; }
  if(uLz>=0. && zz<uLz){ vec2 q=(vec2(uLm.x*p.x+uLm.y*p.y,uLm.x*p.y-uLm.y*p.x)+uLm.zw-uLb.xy)/uLb.zw; if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.&&textureLod(uLft,q,0.).a>.5) return true; }
  return false;
}
float H,R,S;
float sdf(){ vec2 ba=b.xy-a.xy, pa=p-a.xy; float q=dot(ba,ba);
  H = q>1e-8 ? clamp(dot(pa,ba)/q,0.,1.) : 0.; R=mix(a.z,b.z,H);
  vec2 v=pa-ba*H; S = q>1e-8 ? (ba.x*pa.y-ba.y*pa.x)/sqrt(q) : 0.; return length(v)-R; }
`;

const FS_INK = FS_HEAD + `
layout(location=0) out vec4 oC; layout(location=1) out vec4 oM;
void main(){
  if(under()) discard;
  float k=uView.z*uDpr, D=sdf(), den=mix(d.x,d.y,H), al, metal=0., holo=0., dm=1.;
  float fa=1.; if(R>0.&&ty!=6&&R*k<.5){ fa=sqrt(R*k*2.); D-=.5/k-R; }   // เส้นบางกว่าหนึ่งจุดจอ ดู thin
  float g=texture(uPaper,p/97.).b, g2=texture(uPaper,p.yx/41.+.3).b, G=g*.55+g2*.45;
  if(ty==1){ D+=(G-.5)*1.1; al=clamp(.5-D*k*.8,0.,1.); dm=den; }
  else if(ty==2){ float g3=texture(uPaper,p/23.+.6).b; al=smoothstep(0.,-max(R*.6,.7/k),D)*smoothstep(1.02-den,1.42-den,G*.55+g3*.45+.16)*.42; dm=.92; }
  else if(ty==4){ D+=(G-.5)*.8; al=clamp(.5-D*k,0.,1.);
    float st=texture(uPaper,vec2(S/max(R,.5)*.21+e.x,(e.x*7.+(p.x+p.y)*.0009))).b;
    al*=mix(1.,smoothstep(.34,.52,st*.7+G*.3),smoothstep(.72,.25,den)); dm=.95; }
  else if(ty==6){ al=smoothstep(0.,-R,D); al*=al*den*.22*(.5+G); dm=.85; }
  else { al=clamp(.5-D*k,0.,1.); if(ty==0) al*=mix(1.,smoothstep(.2,.42,G),.3); else { metal=1.; holo=ty==7?1.:0.; } dm=den; }
  al*=fa; if(al<.003) discard;
  oC=vec4(c*al,al); oM=vec4(metal*al,dm*al,holo*al,al);
}`;

const FS_HL = FS_HEAD + `
out vec4 o;
void main(){ if(under()) discard; float D=sdf(); float al=clamp(.5-D*uView.z*uDpr,0.,1.);
  float g=texture(uPaper,p/97.).b; al*=.9+.2*(g-.5)+.1*smoothstep(-2.2,0.,D);
  if(uCn>0 && uCt<63.5){ vec3 m=texture(uCov,p/vec2(1000.,1414.)).rgb*255.; if(m.r>max(uCt,rk)+.5) al*=1.-m.g/255.; }
  o=vec4((1.-c)*al*.86,al)*uOp; }`;

const FS_WET = FS_HEAD + `
out vec4 o; uniform float uGl;
void main(){ if(under()) discard; float D=sdf(); if(D>0.) discard;
  float dry = uGl>.5?(ty==1?8.:ty==4?10.:ty==0?2.5:(ty==5||ty==7)?4.:.001):(ty==1?1.2:ty==4?1.6:.001);
  float w=clamp(1.-(uNow-e.y)/dry,0.,1.); w*=w; float q=1.+D/max(R,.01);
  o=vec4(sqrt(max(0.,1.-q*q))*w,w,0.,1.); }`;

// วางเลเยอร์ที่จาง หรือที่มีรูปจางทับอยู่ ลงบนเลเยอร์ข้างล่างทีเดียวทั้งแผ่น
const FS_FADE = `#version 300 es
precision highp float; precision highp int;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oM;
uniform sampler2D uA,uB,uCov; uniform vec3 uView; uniform vec2 uRes; uniform float uDpr,uOp,uCt; uniform int uCn;
void main(){ ivec2 q=ivec2(gl_FragCoord.xy); vec4 c=texelFetch(uA,q,0); if(c.a<.002) discard; float f=uOp;
  if(uCn>0 && uCt<63.5){ vec2 p=(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr-uView.xy)/uView.z; vec3 m=texture(uCov,p/vec2(1000.,1414.)).rgb*255.; if(m.r>uCt+.5) f*=1.-m.g/255.; }
  oC=c*f; oM=texelFetch(uB,q,0)*f; }`;

const FS_STAMP = `#version 300 es
precision highp float; out vec4 o; uniform sampler2D uT; uniform vec3 uView; uniform vec2 uRes; uniform float uDpr;
void main(){ vec2 q=(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr-uView.xy)/uView.z/vec2(${PW}.,${PH}.); if(q.x<0.||q.y<0.||q.x>1.||q.y>1.) discard; o=texture(uT,q); }`;

const VS_FULL = `#version 300 es
void main(){ vec2 v=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.; gl_Position=vec4(v,0,1); }`;

const FS_COMP = `#version 300 es
precision highp float; precision highp int;
out vec4 o;
uniform vec3 uView; uniform vec2 uRes; uniform float uDpr;
uniform sampler2D uPaper,uInk,uMat,uLInk,uLMat,uHl,uWet,uBg; uniform sampler2D uLft; uniform vec4 uLm,uLb; uniform float uLz;
uniform vec3 uLamp,uTint,uPaperCol,uRuleCol,uDesk; uniform float uRough,uDark,uBright,uMore,uHasBg,uFlat,uGl; uniform vec3 uOld; uniform int uRule;
const vec2 P=vec2(${PW}.,${PH}.);
float box(vec2 q,vec2 h,float r){ q=abs(q)-h+r; return length(max(q,0.))+min(max(q.x,q.y),0.)-r; }
float hash(vec2 q){ q=fract(q*vec2(123.34,456.21)); q+=dot(q,q+45.32); return fract(q.x*q.y); }
// เส้นที่บางกว่าหนึ่งจุดจอ: กว้างคงที่หนึ่งจุดแล้วลดความเข้มแทน ไม่อย่างนั้นตอนซูมเส้นจะเข้มๆ จางๆ วูบไปมา
float thin(float v,float w,float px){ float h=max(w,px*.5); return clamp((h-v)/px+.5,0.,1.)*sqrt(min(1.,w/h)); }
float ln(float x,float sp,float w,float px){ return thin(abs(fract(x/sp-.5)-.5)*sp,w,px); }
#ifdef LAY
uniform sampler2D uAInk,uAMat,uOver; uniform float uLa;
float inkA(vec2 uv,vec2 iv){ float l=texture(uLInk,uv).a*uLa, u=texture(uAInk,iv).a; l+=texture(uInk,iv).a*(1.-l); return u+l*(1.-u); }
#else
float inkA(vec2 uv,vec2 iv){ float l=texture(uLInk,uv).a; return l+texture(uInk,iv).a*(1.-l); }
#endif
void main(){
  vec2 fc=gl_FragCoord.xy, uv=fc/uRes, sc=vec2(fc.x,uRes.y-fc.y)/uDpr, p=(sc-uView.xy)/uView.z;
  float px=1./(uView.z*uDpr);
  vec2 os=(p*uOld.z+uOld.xy)*uDpr, iv=vec2(os.x,uRes.y-os.y)/uRes; float ok=step(0.,iv.x)*step(0.,iv.y)*step(iv.x,1.)*step(iv.y,1.);
  vec3 L=vec3(uLamp.xy-p,uLamp.z), l=normalize(L);
  float at=uFlat>.5?.74:1./(1.+dot(L.xy,L.xy)/1300000.);
  vec3 tint=uTint*uBright;
  float sd=box(p-P*.5,P*.5,5.);
  float m=clamp(.5-sd/px,0.,1.);
  vec3 col=vec3(0);
  if(m<1.&&uFlat>.5){
    float s1=box(p-P*.5-vec2(0,7),P*.5,8.), s0=box(p-P*.5-vec2(0,1),P*.5,6.);
    col=uDesk*(1.-.13*smoothstep(30.,-12.,s1)-.10*smoothstep(4.,-1.,s0));
    for(int i=2;i>=1;i--){ if(uMore<float(i)) continue; float f=float(i), s2=box(p-P*.5-vec2(f*3.,f*3.),P*.5,6.); col=mix(col,uPaperCol*(.955-.035*f),clamp(.5-s2/px,0.,1.)); }
  } else if(m<1.){
    vec4 k=texture(uPaper,p/520.), k2=texture(uPaper,p.yx/190.);
    vec2 n=(k.xy-.5)*1.3+(k2.xy-.5)*1.1;
    col=uDesk*(.5+.75*at)*(1.+dot(n,l.xy)*1.5)*(.86+.28*k2.b);
    col+=uDesk*.6*pow(max(0.,1.-length(n+l.xy*.55)),6.)*at;
    vec2 off=normalize(P*.5-uLamp.xy+.001)*16.;
    float sh=box(p-P*.5-off,P*.5,8.);
    col*=1.-.62*smoothstep(46.,-14.,sh);
    for(int i=3;i>=1;i--){ if(uMore<float(i)) continue;
      float f=float(i), s2=box(p-P*.5-vec2(f*3.4,f*3.),P*.5,5.);
      col=mix(col,uPaperCol*(.86-.09*f)*(.72+.3*at)*tint,clamp(.5-s2/px,0.,1.)); }
  }
  if(m>0.){
    vec4 t=texture(uPaper,p/311.), t2=texture(uPaper,p.yx/113.+.37);
    vec2 pn=(t.xy-.5)*.8+(t2.xy-.5)*1.2;
    vec3 c=uPaperCol*(1.+((t.b-.5)*.10+(t2.b-.5)*.07)*uRough);
    c=mix(c,c*vec3(.86,.80,.72),smoothstep(.55,1.,t.a)*.30*uRough*(1.-uDark));
    float r=0.;
    if(uRule==1){ r=ln(p.y-120.,34.,.45,px)*step(100.,p.y)*step(p.y,1380.); }
    else if(uRule==2){ r=max(ln(p.x,25.,.35,px),ln(p.y-7.,25.,.35,px))*.75; }
    else if(uRule==3){ vec2 q=(fract(vec2(p.x,p.y-7.)/25.-.5)-.5)*25.; float h=max(1.15,px*.62); r=clamp((h-length(q))/px+.5,0.,1.)*min(1.,1.15/h); }
    else if(uRule==4){ r=ln(p.y-120.,34.,.4,px)*step(100.,p.y)*step(p.y,1160.)*step(280.,p.x);
      r=max(r,thin(abs(p.x-280.),.9,px)*step(p.y,1170.)); r=max(r,thin(abs(p.y-1174.),.9,px)); }
    c=mix(c,uRuleCol,r*.62);
    if(uHasBg>1.5){ vec4 g=texture(uBg,p/P); c=c*(1.-g.a)+g.rgb*(1.+((t.b-.5)*.05+(t2.b-.5)*.035)*uRough); } else if(uHasBg>.5) c*=texture(uBg,p/P).rgb;
    if(uLz>=0.){ vec2 q=(vec2(uLm.x*p.x+uLm.y*p.y,uLm.x*p.y-uLm.y*p.x)+uLm.zw-uLb.xy)/uLb.zw; if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.){ vec4 g=textureLod(uLft,q,0.);
#ifdef LAY
      vec4 o=textureLod(uOver,p/P,0.); g.rgb=g.rgb*(1.-o.a)+o.rgb*g.a;   // รูปในเลเยอร์ที่สูงกว่ายังอยู่บนสิ่งที่กำลังลาก
#endif
      c=c*(1.-g.a)+g.rgb; } }
    vec4 h=texture(uHl,iv)*ok;
    c=mix(c*(1.-h.rgb),c+max(vec3(0),h.a*.86-h.rgb)*.5,uDark*(1.-smoothstep(.3,.6,dot(c,vec3(.3,.59,.11)))));   // บนกระดาษดำไฮไลต์เรืองแสง แต่บนรูปสว่างยังเป็นสีโปร่งตามปกติ
    float shade=(1.+dot(pn,l.xy)*.34*uRough)*(.80+.27*at);
    c*=shade*tint;
    vec4 LC=texture(uLInk,uv), LM=texture(uLMat,uv);
#ifdef LAY
    LC*=uLa; LM*=uLa;
#endif
    vec4 C=LC+texture(uInk,iv)*ok*(1.-LC.a), M=LM+texture(uMat,iv)*ok*(1.-LM.a);
    vec4 W=texture(uWet,uv);
#ifdef LAY
    vec4 AC=texture(uAInk,iv)*ok, AM=texture(uAMat,iv)*ok; C=AC+C*(1.-AC.a); M=AM+M*(1.-AM.a); W*=(1.-AC.a)*uLa;
#endif
    if(C.a>.002){
      vec3 ink=C.rgb/C.a; float ma=max(M.a,.001), den=clamp(M.g/ma,0.,1.), mt=M.r/ma, a=C.a*den;
      vec3 ic=ink*(.86+.2*at)*tint*(1.+(t2.b-.5)*.22);
      if(mt>.5){
        vec2 u=1.6/uRes;
        vec2 g=vec2(inkA(uv+vec2(u.x,0),iv+vec2(u.x,0))-inkA(uv-vec2(u.x,0),iv-vec2(u.x,0)),inkA(uv-vec2(0,u.y),iv-vec2(0,u.y))-inkA(uv+vec2(0,u.y),iv+vec2(0,u.y)));
        vec3 n=normalize(vec3(-g*.9+pn*.75,1.));
        vec3 hv=normalize(l+vec3(0,0,1));
        float sp=pow(max(dot(n,hv),0.),26.);
        float bd=.5+.5*sin(dot(p-uLamp.xy,vec2(.011,.017))+n.x*5.+n.y*4.);
        vec2 ce=floor(p*1.25); float h1=hash(ce), h2=hash(ce+7.7);
        float gl=step(.86,h1)*pow(.5+.5*sin(h2*60.+dot(uLamp.xy,vec2(.043,.061))),10.);
        if(M.b/ma>.5){ float q=dot(p-uLamp.xy,vec2(.006,.009))+n.x*1.5+n.y; ink=.58+.42*cos(6.283*(q+vec3(0,.33,.67))); }
        ic=(ink*(.34+.66*bd*bd)+ink*sp*.9+vec3(1,.97,.88)*(sp*bd*.55+gl*.9))*tint;
        a=C.a;
      }
      c=mix(c,ic,a);
    }
    if(W.g>.004&&uGl<.5) c*=1.-.14*W.g; else if(W.g>.004){
      vec2 u=1.5/uRes;
      vec2 g=vec2(texture(uWet,uv+vec2(u.x,0)).r-texture(uWet,uv-vec2(u.x,0)).r,texture(uWet,uv-vec2(0,u.y)).r-texture(uWet,uv+vec2(0,u.y)).r);
      vec3 n=normalize(vec3(-g*1.7,1.)); vec3 hv=normalize(l*vec3(1,1,.7)+vec3(0,0,1));
      c*=1.-.28*W.g; c+=vec3(1,.98,.94)*pow(max(dot(n,hv),0.),34.)*W.g*.85*step(.02,W.r);
    }
    c*=1.-.10*smoothstep(-26.,0.,sd)*(1.-at*.6)*(1.-uFlat);
    col=mix(col,c,m);
  }
  o=vec4(col,1);
}`;

// การพลิกหน้า: ม้วนกระดาษรอบทรงกระบอก ลากได้จริงจากมุม
const FS_FLIP = `#version 300 es
precision highp float; out vec4 o;
uniform sampler2D uTop,uBot,uPg; uniform float uOff; uniform vec3 uView; uniform vec2 uRes,uF,uC; uniform float uDpr,uR; uniform vec3 uBack;
const vec2 P=vec2(${PW}.,${PH}.);
vec3 S(sampler2D t,vec2 p){ vec2 s=(p*uView.z+uView.xy)*uDpr; return texture(t,vec2(s.x,uRes.y-s.y)/uRes).rgb; }
// ด้านหน้าของแผ่นที่กำลังพลิก: ส่วนที่เลยขอบจอใช้ภาพทั้งหน้า ไม่อย่างนั้นหมึกตรงขอบจอจะถูกยืดเป็นแท่งยาว
vec3 T(vec2 p){ vec2 s=(p*uView.z+uView.xy)*uDpr; if(uOff>.5&&(s.x<.5||s.y<.5||s.x>uRes.x-.5||s.y>uRes.y-.5)) return texture(uPg,vec2(p.x,P.y-p.y)/P).rgb; return S(uTop,p); }
// ส่วนที่อยู่ในกระดาษ ขอบเนียนหนึ่งจุดจอ
float cv(vec2 p,float px){ vec2 a=min(p,P-p); return clamp(min(a.x,a.y)/px+.5,0.,1.); }
float far(vec2 q){ return length(q-clamp(q,vec2(0),P)); }
void main(){
  vec2 sc=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y)/uDpr, p=(sc-uView.xy)/uView.z;
  vec2 n=normalize(uC-uF+vec2(.01,0)); const float PI=3.14159265;
  float px=1./(uView.z*uDpr), ax=(dot(uF,n)+dot(uC,n)-PI*uR)*.5, d=dot(p,n)-ax, sh=smoothstep(0.,40.,uR), ip=cv(p,px); vec3 c;
  // หน้าล่างกับเงาของม้วน / ผิวม้วน / แผ่นที่พลิกมาแล้วทับหน้าเดิม  สีต่อกันทุกรอยต่อ จะได้ไม่เห็นเป็นเส้นตัด
  if(d>-px){
    c=S(uBot,p)*(1.-.5*sh*ip*exp(-max(0.,d-uR)/(uR*.7))); float th=asin(clamp(d/uR,0.,1.)), e=cos(th); vec2 q=p+n*((PI-th)*uR-d), f=p+n*(th*uR-d);
    vec3 r=mix(c,T(f)*(.55+.45*e)*(1.-.36*sh*exp(-far(q)/34.)),cv(f,px)*ip); r=mix(r,mix(uBack,T(q),.16)*(.6+.35*e),cv(q,px)); c=mix(c,r,clamp((uR-d)/px+.5,0.,1.));
  } else {
    vec2 q=p+n*(PI*uR-2.*d); c=S(uTop,p)*(1.-.36*sh*ip*exp(-far(q)/34.));
    c=mix(c,mix(uBack,T(q),.16)*(1.02-.07*exp(d/(uR*1.4))),cv(q,px));
  }
  o=vec4(c,1);
}`;

class InkEngine {
  // fast = ส่งภาพขึ้นจอทันทีไม่รอรอบของเบราว์เซอร์ ปลายเส้นไวขึ้น แต่หมึกกับข้อความอาจขยับไม่พร้อมกันตอนเลื่อนหรือซูม จึงปิดไว้เป็นปกติ
  constructor(cv, fast) {
    this.cv = cv;
    const gl = this.gl = cv.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, desynchronized: !!fast, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no-webgl2');
    this.pInk = this.prog(VS, FS_INK); this.pHl = this.prog(VS, FS_HL); this.pWet = this.prog(VS, FS_WET);
    this.pComp = this.prog(VS_FULL, FS_COMP); this.pFlip = this.prog(VS_FULL, FS_FLIP);
    this.vao = gl.createVertexArray(); this.vaoN = gl.createVertexArray();
    this.ink = this.buf(); this.hl = this.buf(); this.lv = this.buf();
    this.view = { x: 0, y: 0, s: 1 }; this.dpr = 1; this.w = this.h = 1;
    this.lamp = [120, -60, 520]; this.tint = [1, 1, 1]; this.bright = 1; this.desk = [.29, .07, .12];
    this.paper = {}; this.flat = 1; this.gesture = false; this.viewDirty = false; this.drawn = { ...this.view }; this.more = 0; this.live = null; this.limit = null;
    this.makePaper(); this.bg = this.tex1(255, 255, 255); this.hasBg = 0; this.cz = []; this.covT = null; this.lift = null; this.lay = null; this.grp = null; this.la = 1; this.cf = []; this.tex0 = this.tex1(0, 0, 0, 0);
  }
  prog(v, f) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) {
      const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h);
      if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h));
      gl.attachShader(p, h);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  buf() { return { b: this.gl.createBuffer(), cap: 0, n: 0 }; }
  tex1(r, g, b, a = 255) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([r, g, b, a])); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; }

  // พื้นผิวกระดาษแบบต่อขอบได้: ความสูง, ทิศผิว และเส้นใย
  makePaper() {
    const N = 512, h = new Float32Array(N * N), fb = new Float32Array(N * N); let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const [cells, amp] of [[8, .18], [32, .22], [96, .28], [256, .32]]) {
      const g = Float32Array.from({ length: cells * cells }, rnd), f = cells / N;
      for (let y = 0; y < N; y++) {
        const Y = y * f, y0 = Y | 0, ty = Y - y0, sy = ty * ty * (3 - 2 * ty), a = y0 * cells, b = ((y0 + 1) % cells) * cells;
        for (let x = 0; x < N; x++) {
          const X = x * f, x0 = X | 0, tx = X - x0, sx = tx * tx * (3 - 2 * tx), x1 = (x0 + 1) % cells;
          const u = g[a + x0] + (g[a + x1] - g[a + x0]) * sx, v = g[b + x0] + (g[b + x1] - g[b + x0]) * sx;
          h[y * N + x] += (u + (v - u) * sy) * amp;
        }
      }
    }
    for (let i = 0; i < 260; i++) {
      let x = rnd() * N, y = rnd() * N, a = rnd() * 6.28; const s = .35 + rnd() * .65;
      for (let k = 0, L = 14 + rnd() * 46; k < L; k++) {
        a += (rnd() - .5) * .3; x += Math.cos(a); y += Math.sin(a);
        const j = (((y | 0) % N + N) % N) * N + ((x | 0) % N + N) % N; fb[j] = Math.max(fb[j], s); h[j] += .07;
      }
    }
    const d = new Uint8Array(N * N * 4);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, gx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], gy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      d[i * 4] = 128 - gx * 300; d[i * 4 + 1] = 128 - gy * 300;
      d[i * 4 + 2] = Math.max(0, Math.min(255, (h[i] - .5) * 2.1 * 128 + 128)); d[i * 4 + 3] = fb[i] * 255;
    }
    const gl = this.gl, t = this.paperTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, N, N, 0, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  }
  setBg(src, over) {   // over = มีพื้นใส วางทับสีกระดาษแทนการคูณ
    const gl = this.gl; if (this.hasBg) gl.deleteTexture(this.bgT); this.hasBg = 0; this.bgT = null;
    if (!src) return;
    const t = this.bgT = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !!over); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
    this.hasBg = over ? 2 : 1;
  }
  plain(src, fmt, inf, pre) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, pre); gl.texImage2D(gl.TEXTURE_2D, 0, inf, fmt, gl.UNSIGNED_BYTE, src); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
  // แผนที่ว่าตรงไหนของหน้ามีอะไรปิดหมึกอยู่ m = { c: ผืนภาพที่ค่าความสว่างคือลำดับชั้น, z: ชั้นของแต่ละชิ้นเรียงจากล่างขึ้นบน }
  // f = เลเยอร์ที่จางและมีรูปปิดอยู่ , n[r] = จำนวนชิ้นที่อยู่ไม่เกินเลเยอร์ r
  setCovers(m) { const gl = this.gl; if (this.covT) gl.deleteTexture(this.covT); this.covT = null; this.cz = []; this.cf = m && m.f || []; if (m) { const w = this.cf.length; this.covT = this.plain(m.c, w ? gl.RGBA : gl.RED, w ? gl.RGBA8 : gl.R8, false); this.cz = m.z.slice(0, 64); this.cq = m.n; } this.dirty = true; }
  ct(r) { return this.cf.length ? this.cq[r] : 64; }
  faint(r) { return this.cf.some(q => q > r); }
  // สิ่งที่ถูกยกขึ้นมาลาก วาดเป็นชั้นเดียวแล้วเลื่อนตามนิ้วบน GPU  box = [x, y, w, h] ในหน่วยหน้ากระดาษ
  // over = รูปและข้อความของเลเยอร์ที่สูงกว่า (ทั้งหน้า)
  // เปลี่ยนภาพของชิ้นที่ยกอยู่ (ตอนลากยืดของตกแต่ง)
  swapLift(c, box) { const l = this.lift; if (!l) return; this.gl.deleteTexture(l.t); l.t = this.plain(c, this.gl.RGBA, this.gl.RGBA8, true); l.box = box; this.dirty = true; }
  setLift(c, box, z, over) { const gl = this.gl, f = c => this.plain(c, gl.RGBA, gl.RGBA8, true); if (this.lift) { gl.deleteTexture(this.lift.t); if (this.lift.o) gl.deleteTexture(this.lift.o); } this.lift = c ? { t: f(c), o: over ? f(over) : null, box, z, m: [1, 0, 0, 0] } : null; this.dirty = true; }
  liftUni(u) { const gl = this.gl, L = this.lift; gl.uniform1f(u.uLz, L ? L.z : -1); if (L) { gl.uniform4fv(u.uLm, L.m); gl.uniform4fv(u.uLb, L.box); } }
  fbo(w, h, n) {
    const gl = this.gl, f = gl.createFramebuffer(), t = []; gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    for (let i = 0; i < n; i++) {
      const x = gl.createTexture(); t.push(x); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, w, h);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, x, 0);
    }
    gl.drawBuffers(t.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); return { f, t, w, h };
  }
  free(o) { if (o) { o.t.forEach(t => this.gl.deleteTexture(t)); this.gl.deleteFramebuffer(o.f); } }
  alloc(w, h) { for (const k of ['F', 'V', 'Hl', 'W', 'U']) this.free(this[k]); this.U = null; this.F = this.fbo(w, h, 2); this.V = this.fbo(w, h, 2); this.Hl = this.fbo(w, h, 1); this.W = this.fbo(Math.ceil(w / 1.5), Math.ceil(h / 1.5), 1); this.rw = w; this.rh = h; }
  resize(cw, ch, dpr) {
    const w = Math.max(1, Math.round(cw * dpr)), h = Math.max(1, Math.round(ch * dpr));
    this.w = cw; this.h = ch; if (w === this.rw && h === this.rh) return; this.dpr = dpr;
    this.cv.width = w; this.cv.height = h; this.alloc(w, h); this.dirty = true;
  }

  // แปลงเส้นเป็นข้อมูล GPU แล้วจำไว้ ไม่ต้องคำนวณซ้ำ
  static pack(s, from = 0, z = s.z || 0) {
    const p = s.p, n = p.length / PS, m = Math.max(1, n - 1) - from; if (m <= 0) return new Float32Array(0);
    const out = new Float32Array(m * FL), u = new Uint8Array(out.buffer), sd = z > 0 ? Math.min(s.s, .995) + z : s.s;
    for (let i = 0; i < m; i++) {
      const a = (i + from) * PS, b = n > 1 ? a + PS : a, o = i * FL;
      out[o] = p[a]; out[o + 1] = p[a + 1]; out[o + 2] = p[a + 2]; out[o + 3] = p[b]; out[o + 4] = p[b + 1]; out[o + 5] = p[b + 2]; out[o + 6] = p[a + 3]; out[o + 7] = p[b + 3];
      const k = (o + 8) * 4; u[k] = s.c >> 16; u[k + 1] = s.c >> 8 & 255; u[k + 2] = s.c & 255; u[k + 3] = s.b;
      out[o + 9] = sd; out[o + 10] = s.born === undefined ? -1e4 : s.born + (p[a + 4] - p[p.length - 1]) / 1000;
    }
    return out;
  }
  upload(B, data, at = 0) {
    const gl = this.gl, need = at * FL + data.length; gl.bindBuffer(gl.ARRAY_BUFFER, B.b);
    if (need > B.cap) { B.cap = Math.max(need * 2, 44000); gl.bufferData(gl.ARRAY_BUFFER, B.cap * 4, gl.DYNAMIC_DRAW); if (at) return false; }
    gl.bufferSubData(gl.ARRAY_BUFFER, at * FL * 4, data); B.n = need / FL; return true;
  }
  /* เลเยอร์: lay = null เมื่อหน้ามีชั้นเดียว ทุกอย่างวาดแบบเดิม  ไม่อย่างนั้นเรียงบัฟเฟอร์เป็นกลุ่มตามเลเยอร์
     ให้เลเยอร์ที่กำลังเขียนอยู่ท้ายสุด เส้นใหม่จึงต่อท้ายได้เลย  grp = [{r เลเยอร์, a ความทึบ, i n ช่วงของหมึก, h m ช่วงของไฮไลต์}] */
  setStrokes(list) {
    const y = this.lay, G = y && y.L.map(() => []); let ls = null; this.src = list; this.grp = null; this.la = 1;
    if (y) { for (const s of list) { const r = y.rank(s.z); if (!y.L[r].off) G[y.flat ? 0 : r].push(s); } if (y.flat) list = G[0]; else { ls = [...G.keys()].filter(r => r !== y.act); ls.push(y.act); list = ls.flatMap(r => G[r]); this.la = y.L[y.act].a; } }
    this.list = list; let a = 0, b = 0;
    for (const s of list) { const z = y ? y.gz(s.z) : s.z || 0; if (!s._g || s._q !== z) { s._g = InkEngine.pack(s, 0, z); s._q = z; } if (s.b === B.HL) b += s._g.length; else a += s._g.length; }
    const A = new Float32Array(a), H = new Float32Array(b); a = b = 0;
    for (const s of list) if (s.b === B.HL) { H.set(s._g, b); b += s._g.length; } else { A.set(s._g, a); a += s._g.length; }
    this.upload(this.ink, A); this.upload(this.hl, H); this.ink.n = a / FL; this.hl.n = b / FL; this.dirty = true;
    if (ls) { let i = 0, h = 0; this.grp = ls.map(r => { let n = 0, m = 0; for (const s of G[r]) s.b === B.HL ? m += s._g.length / FL : n += s._g.length / FL; const g = { r, a: y.L[r].a, i, n, h, m }; i += n; h += m; return g; }); }
  }
  append(s) {
    const y = this.lay, g = this.grp && this.grp[this.grp.length - 1], hl = s.b === B.HL; if (y && (!g || y.rank(s.z) !== g.r)) return this.setStrokes(this.src);
    s._q = y ? y.gz(s.z) : s.z || 0; s._g = InkEngine.pack(s, 0, s._q); const T = hl ? this.hl : this.ink, at = T.n; if (g) this.list.push(s);
    if (!this.upload(T, s._g, at)) return this.setStrokes(this.src); if (g) g[hl ? 'm' : 'n'] += T.n - at;
    if (this.viewDirty || g && !hl && (g.a < 1 || this.faint(g.r))) this.dirty = true; else if (!this.dirty) this.drawInto(hl ? this.Hl : this.F, hl ? this.pHl : this.pInk, T, at, T.n - at, false, g ? g.a : 1, g ? this.ct(g.r) : 64);
  }
  // op = ความทึบ (ไฮไลต์เท่านั้น หมึกจางทั้งเลเยอร์ใน fade) , ct ดูที่ uCt
  drawInto(F, P, B, first, n, clear, op = 1, ct = 64) {
    const gl = this.gl; gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.viewport(0, 0, F.w, F.h);
    if (clear) { gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); }
    if (n <= 0) return;
    gl.useProgram(P.p); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, B.b); const o = first * FL * 4, st = FL * 4;
    for (let i = 0; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribDivisor(i, 1); }
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, st, o); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, st, o + 12); gl.vertexAttribPointer(2, 2, gl.FLOAT, false, st, o + 24);
    gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, st, o + 32); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, st, o + 36);
    gl.uniform3f(P.u.uView, this.view.x, this.view.y, this.view.s); gl.uniform2f(P.u.uCss, this.w, this.h); gl.uniform1f(P.u.uDpr, this.dpr * F.w / this.rw);
    if (P.u.uNow) gl.uniform1f(P.u.uNow, performance.now() / 1000); if (P.u.uGl) gl.uniform1f(P.u.uGl, this.gloss ? 1 : 0);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, this.paperTex); if (P.u.uPaper) gl.uniform1i(P.u.uPaper, 0);
    const top = B === this.lv, cn = top ? 0 : this.cz.length; this.bindT(P, 'uCov', 1, this.covT || this.bg); this.bindT(P, 'uLft', 2, this.lift ? this.lift.t : this.bg); gl.uniform1i(P.u.uCn, cn); if (cn) gl.uniform1fv(P.u['uCz[0]'], this.cz); if (top) gl.uniform1f(P.u.uLz, -1); else this.liftUni(P.u); gl.uniform1f(P.u.uCt, ct); if (P.u.uOp) gl.uniform1f(P.u.uOp, op);
    gl.enable(gl.BLEND);
    if (P === this.pInk) { gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); } else { gl.blendEquation(gl.MAX); gl.blendFunc(gl.ONE, gl.ONE); }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND);
  }
  fade(S, F, a, ct) {
    const gl = this.gl, P = this.pFade = this.pFade || this.prog(VS_FULL, FS_FADE), u = P.u; gl.bindFramebuffer(gl.FRAMEBUFFER, F.f); gl.viewport(0, 0, F.w, F.h); gl.useProgram(P.p); gl.bindVertexArray(this.vaoN);
    this.bindT(P, 'uA', 0, S.t[0]); this.bindT(P, 'uB', 1, S.t[1]); this.bindT(P, 'uCov', 2, this.covT || this.bg); gl.uniform3f(u.uView, this.view.x, this.view.y, this.view.s); gl.uniform2f(u.uRes, this.rw, this.rh); gl.uniform1f(u.uDpr, this.dpr); gl.uniform1f(u.uOp, a); gl.uniform1f(u.uCt, ct); gl.uniform1i(u.uCn, this.cz.length);
    gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
  }
  // หน้าที่มีหลายเลเยอร์: F = ตั้งแต่ล่างสุดถึงเลเยอร์ที่กำลังเขียน , U = เลเยอร์ที่อยู่เหนือขึ้นไป เส้นที่กำลังลากจึงอยู่ใต้มันจริงๆ
  drawLayers() {
    const act = this.lay.act, G = [...this.grp].sort((a, b) => a.r - b.r); this.drawInto(this.F, this.pInk, this.ink, 0, 0, true); this.drawInto(this.Hl, this.pHl, this.hl, 0, 0, true); this.above = G.some(g => g.r > act && g.n);
    if (this.above) { this.U = this.U || this.fbo(this.rw, this.rh, 2); this.drawInto(this.U, this.pInk, this.ink, 0, 0, true); }
    for (const g of G) {
      const ct = this.ct(g.r), T = g.r > act ? this.U : this.F; this.drawInto(this.Hl, this.pHl, this.hl, g.h, g.m, false, g.a, ct); if (!g.n) continue;
      if (g.a === 1 && !this.faint(g.r)) this.drawInto(T, this.pInk, this.ink, g.i, g.n, false, 1, ct); else { this.drawInto(this.V, this.pInk, this.ink, g.i, g.n, true, 1, ct); this.fade(this.V, T, g.a, ct); this.liveOn = true; }
    }
  }
  // คืนค่า true ถ้ายังมีหมึกเปียกอยู่ (ต้องวาดต่อ)
  frame(target = null) {
    const lim = this.limit;
    // หน้าที่แน่นมาก: ระหว่างเลื่อนหรือซูมใช้ภาพเดิมขยับตามนิ้วก่อน พอหยุดค่อยวาดให้คม
    if (this.viewDirty) { const o = this.drawn, v = this.view, k = v.s / o.s, at = (q, n, P, b) => Math.min(P, Math.max(0, (b - q[n]) / q.s)), bare = (n, P, L) => at(v, n, P, 0) < at(o, n, P, 0) - .5 || at(v, n, P, L) > at(o, n, P, L) + .5;
      // ใช้ภาพเดิมได้เฉพาะเมื่อมันคลุมทุกส่วนของหน้าที่เห็นอยู่ ไม่อย่างนั้นเส้นจะขาดหายที่ขอบแล้วโผล่กลับมา
      if (!this.gesture || this.ink.n + this.hl.n < 80000 || k > 1.6 || k < .75 || bare('x', PW, this.w) || bare('y', PH, this.h)) this.dirty = true; }
    if (this.dirty) { this.viewDirty = false; this.drawn = { ...this.view };
      if (this.grp && !lim) this.drawLayers(); else { const ct = this.cf.length ? -1 : 64; this.above = false;
        this.drawInto(this.F, this.pInk, this.ink, 0, lim ? Math.min(lim[0], this.ink.n) : this.ink.n, true, 1, ct);
        this.drawInto(this.Hl, this.pHl, this.hl, 0, lim ? Math.min(lim[1], this.hl.n) : this.hl.n, true, 1, ct); } this.dirty = false;
    }
    let ln = 0; const L = this.live;
    if (L && L.b !== B.HL) { const g = InkEngine.pack(L); this.upload(this.lv, g); this.lv.n = ln = g.length / FL; }
    if (ln || this.liveOn) { this.drawInto(this.V, this.pInk, this.lv, 0, ln, true); this.liveOn = !!ln; }
    const now = performance.now() / 1000, soak = this.gloss ? DRY : SOAK, most = this.gloss ? 11 : 2; let wet = 0;
    if (!lim && this.list) for (let i = this.list.length - 1, k = 0; i >= 0 && k < 400; i--, k++) { const s = this.list[i]; if (s.born === undefined || now - s.born > most) break; if (s.b !== B.HL) wet += s._g.length / FL; }
    const wetLive = ln && soak[L.b] > 0;
    if (wet || wetLive || this.wetOn) {
      this.drawInto(this.W, this.pWet, this.ink, this.ink.n - wet, wet, true); if (wetLive) this.drawInto(this.W, this.pWet, this.lv, 0, ln, false);
      this.wetOn = !!(wet || wetLive);
    }
    this.compose(target); return this.wetOn;
  }
  bindT(P, name, i, t) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); if (P.u[name]) gl.uniform1i(P.u[name], i); }
  compose(target) {
    const gl = this.gl, over = this.lift && this.lift.o, y = over || this.grp && (this.above || this.la < 1), P = y ? this.pLay = this.pLay || this.prog(VS_FULL, FS_COMP.replace('\n', '\n#define LAY\n')) : this.pComp, u = P.u, q = this.paper;
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? target.f : null); gl.viewport(0, 0, this.rw, this.rh);
    gl.useProgram(P.p); gl.bindVertexArray(this.vaoN);
    [['uPaper', this.paperTex], ['uInk', this.F.t[0]], ['uMat', this.F.t[1]], ['uLInk', this.V.t[0]], ['uLMat', this.V.t[1]], ['uHl', this.Hl.t[0]], ['uWet', this.W.t[0]], ['uBg', this.hasBg ? this.bgT : this.bg], ['uLft', this.lift ? this.lift.t : this.bg]].forEach(([n, t], i) => this.bindT(P, n, i, t));
    if (y) { this.bindT(P, 'uAInk', 9, this.above ? this.U.t[0] : this.tex0); this.bindT(P, 'uAMat', 10, this.above ? this.U.t[1] : this.tex0); this.bindT(P, 'uOver', 11, over || this.tex0); gl.uniform1f(u.uLa, this.la); }
    gl.uniform3f(u.uView, this.view.x, this.view.y, this.view.s); gl.uniform2f(u.uRes, this.rw, this.rh); gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform3fv(u.uLamp, this.lamp); gl.uniform3fv(u.uTint, this.tint); gl.uniform1f(u.uBright, this.bright); gl.uniform3fv(u.uDesk, this.desk);
    gl.uniform3fv(u.uPaperCol, q.col); gl.uniform3fv(u.uRuleCol, q.rule); gl.uniform1f(u.uRough, q.rough); gl.uniform1f(u.uDark, q.dark ? 1 : 0); gl.uniform1i(u.uRule, q.kind);
    gl.uniform1f(u.uFlat, this.flat); gl.uniform1f(u.uGl, this.gloss ? 1 : 0); gl.uniform3f(u.uOld, this.drawn.x, this.drawn.y, this.drawn.s); gl.uniform1f(u.uMore, this.more); gl.uniform1f(u.uHasBg, this.hasBg); this.liftUni(u);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  snap() { this.gesture = false; const f = this.fbo(this.rw, this.rh, 1); this.frame(f); return f; }
  // ภาพนิ่งทั้งหน้า ไม่ขึ้นกับว่าจอเห็นถึงไหน ผืนวาดของจอเก็บไว้แล้วใส่คืน  dress(f) วาดสิ่งที่อยู่คนละชั้นเพิ่ม
  whole(w, dress) {
    const K = ['F', 'V', 'Hl', 'W', 'U', 'rw', 'rh', 'w', 'h', 'dpr', 'view', 'live', 'more', 'liveOn'], keep = K.map(k => this[k]), h = Math.round(w * PH / PW); for (const k of K.slice(0, 5)) this[k] = null;
    this.live = null; this.more = 0; this.view = { x: 0, y: 0, s: 1 }; this.w = PW; this.h = PH; this.dpr = w / PW; this.alloc(w, h); this.dirty = true; this.liveOn = true;
    const f = this.snap(); if (dress) dress(f); for (const k of K.slice(0, 5)) this.free(this[k]); K.forEach((k, i) => this[k] = keep[i]); this.dirty = this.wetOn = true; return f;
  }
  // วางผืนภาพขนาดหนึ่งหน้า (ข้อความและเทป) ทับภาพที่ถ่ายไว้ ใช้ตอนพลิกหน้า ให้ข้อความม้วนไปกับกระดาษ
  stamp(f, c) {
    const gl = this.gl, P = this.pStamp = this.pStamp || this.prog(VS_FULL, FS_STAMP), u = P.u, t = this.plain(c, gl.RGBA, gl.RGBA8, true); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.viewport(0, 0, this.rw, this.rh); gl.useProgram(P.p); gl.bindVertexArray(this.vaoN);
    this.bindT(P, 'uT', 0, t); gl.uniform3f(u.uView, this.view.x, this.view.y, this.view.s); gl.uniform2f(u.uRes, this.rw, this.rh); gl.uniform1f(u.uDpr, this.dpr); gl.enable(gl.BLEND); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND); gl.deleteTexture(t);
  }
  drawFlip(top, bot, F, C, R, back, pg) {
    const gl = this.gl, P = this.pFlip, u = P.u; gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.rw, this.rh); gl.useProgram(P.p); gl.bindVertexArray(this.vaoN);
    this.bindT(P, 'uTop', 0, top.t[0]); this.bindT(P, 'uBot', 1, bot.t[0]); this.bindT(P, 'uPg', 2, pg ? pg.t[0] : this.bg); gl.uniform1f(u.uOff, pg ? 1 : 0);
    gl.uniform3f(u.uView, this.view.x, this.view.y, this.view.s); gl.uniform2f(u.uRes, this.rw, this.rh); gl.uniform1f(u.uDpr, this.dpr);
    gl.uniform2f(u.uF, F[0], F[1]); gl.uniform2f(u.uC, C[0], C[1]); gl.uniform1f(u.uR, R); gl.uniform3fv(u.uBack, back); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // วาดทั้งหน้าลงผืนผ้าใบใหม่ สำหรับส่งออก
  exportPage(width) {
    const gl = this.gl, keep = { v: this.view, d: this.dpr, w: this.w, h: this.h, rw: this.rw, rh: this.rh, l: this.live, m: this.more };
    const w = Math.min(width, gl.getParameter(gl.MAX_TEXTURE_SIZE)), h = Math.round(w * PH / PW);
    this.live = null; this.more = 0; this.view = { x: 0, y: 0, s: 1 }; this.w = PW; this.h = PH; this.dpr = w / PW; this.alloc(w, h); this.dirty = true;
    const f = this.snap(), px = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, f.f); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); this.free(f);
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'), im = x.createImageData(w, h);
    for (let y = 0; y < h; y++) im.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
    x.putImageData(im, 0, 0);
    this.view = keep.v; this.dpr = keep.d; this.w = keep.w; this.h = keep.h; this.live = keep.l; this.more = keep.m; this.alloc(keep.rw, keep.rh); this.dirty = true; return c;
  }
}

/* ปากกาที่ผู้ใช้ออกแบบเอง
   รูปร่างเส้นคำนวณเสร็จตั้งแต่ตอนเขียน แล้วเก็บเป็นเส้นธรรมดา (ตำแหน่ง รัศมี ความเข้ม) เครื่องที่ไม่มีปากกานี้หรือแอพรุ่นก่อนจึงเปิดดูได้เหมือนกัน
   b เนื้อหมึก  w ขนาด  c สี  p กดหนักเส้นหนา  v เร็วเส้นบาง  q หัวตัด  a องศาหัวตัด  t ปลายเรียว  j ขอบไม่เรียบ  d ความเข้ม  s มือนิ่ง
   g ลายเส้น (0 เรียบ 1 ประ 2 จุด 3 ลูกปัด 4 คลื่น 5 ซิกแซก 6 เส้นคู่ 7 ตราประทับ)  sp ระยะห่าง  st ชื่อตรา  sh ตราที่วาดเอง  r หมุนตามเส้น */
const PenKit = (() => {
  const HID = -9, num = (v, a, b, d) => { v = +v; return isFinite(v) ? Math.round(Math.max(a, Math.min(b, v)) * 100) / 100 : d; }, MATS = [B.FOUNTAIN, B.BALL, B.PENCIL, B.BRUSH, B.HL, B.METAL], TAU = Math.PI * 2;
  const loop = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n * TAU)), ring = (x, y, r, q = r, n = 12) => loop(n, a => [x + Math.cos(a) * r, y + Math.sin(a) * q]), spike = (n, a, b) => loop(n * 2, t => { const r = Math.round(t / TAU * n * 2) % 2 ? b : a; return [Math.sin(t) * r, -Math.cos(t) * r]; });
  const STAMPS = {
    heart: [loop(22, t => [16 * Math.sin(t) ** 3 / 34, -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 34])], star: [spike(5, .5, .21)], spark: [spike(4, .5, .13)],
    flower: [loop(40, t => { const r = .34 + .14 * Math.cos(5 * t); return [Math.sin(t) * r, -Math.cos(t) * r]; }), ring(0, 0, .1)],
    leaf: [[[-.46, .4], [-.42, .02], [-.16, -.3], [.44, -.44], [.34, .12], [.02, .36], [-.36, .32]], [[-.48, .46], [-.1, .06], [.24, -.26]]],
    smile: [ring(0, 0, .47, .47, 22), ring(-.16, -.12, .035, .06, 6), ring(.16, -.12, .035, .06, 6), [[-.23, .12], [-.12, .23], [0, .27], [.12, .23], [.23, .12]]],
    paw: [ring(0, .18, .23, .19, 14), ring(-.34, -.06, .09, .12, 9), ring(-.13, -.28, .09, .13, 9), ring(.13, -.28, .09, .13, 9), ring(.34, -.06, .09, .12, 9)],
    cloud: [[[-.3, .26], [-.44, .2], [-.48, .06], [-.4, -.07], [-.27, -.1], [-.22, -.25], [-.06, -.33], [.1, -.29], [.19, -.16], [.33, -.15], [.45, -.03], [.46, .12], [.36, .25], [.2, .27], [-.3, .26]]],
    arrow: [[[-.48, 0], [.46, 0]], [[.2, -.26], [.46, 0], [.2, .26]]], check: [[[-.42, .02], [-.14, .32], [.44, -.34]]]
  };
  const shape = P => P.st === 'me' && P.sh ? P.sh.map(l => { const o = []; for (let i = 0; i + 1 < l.length; i += 2) o.push([l[i] / 100, l[i + 1] / 100]); return o; }) : STAMPS[P.st] || STAMPS.heart;
  // ข้อมูลปากกาอาจมาจากเครื่องอื่นหรือไฟล์สำรอง รับเฉพาะช่วงที่รู้จัก
  function clean(o) {
    if (!o || typeof o !== 'object') return null; const g = num(o.g, 0, 7, 0) | 0, sh = Array.isArray(o.sh) ? o.sh.slice(0, 8).filter(Array.isArray).map(l => l.slice(0, 160).map(v => Math.round(num(v, -50, 50, 0)))).filter(l => l.length > 1).map(l => l.length & 1 ? l.slice(0, -1) : l) : [];
    const P = { n: String(o.n || '').slice(0, 30), b: MATS.includes(o.b) ? o.b : B.BALL, c: num(o.c, 0, 0xffffff, 0x25304d) | 0, w: num(o.w, g ? 4 : .8, g === 7 ? 100 : 60, 5), p: num(o.p, 0, 1, .3), v: num(o.v, 0, 1, 0), q: num(o.q, 0, 1, 0), a: num(o.a, 0, 180, 45), t: num(o.t, 0, 1, 0), j: num(o.j, 0, 1, 0), d: num(o.d, 0, 1, .7), s: num(o.s, 0, 1, 0), g, sp: num(o.sp, 0, 1, .3), st: STAMPS[o.st] ? o.st : 'heart', r: o.r ? 1 : 0 };
    if (o.st === 'me' && sh.length) { P.st = 'me'; P.sh = sh; } return P;
  }
  function dims(P, w, q, v, dx, dy, tilt) {
    let r = w / 2 * (1 + P.p * (q - .5) * 1.75) * (1 - P.v * Math.min(.78, v * .32)); if (P.q) { const k = dx || dy ? Math.abs(Math.sin(Math.atan2(dy, dx) + P.a * Math.PI / 180)) : .6; r *= 1 - P.q * .9 * (1 - k); } if (P.b === B.PENCIL) r *= 1 + tilt * 4;
    const d = P.b === B.FOUNTAIN ? .42 + .58 * P.d : P.b === B.PENCIL ? Math.max(.2, Math.min(.98, .3 + .62 * P.d + (q - .5) * .4 - tilt * .2)) : P.b === B.BRUSH ? Math.max(.12, .2 + .85 * P.d - v * .1) : 1; return [Math.max(.2, r), Math.min(1, d)];
  }
  const bump = (s, x) => { const i = Math.floor(x), f = x - i, h = k => { const v = Math.sin((k + s * 917) * 127.1) * 43758.5453; return v - Math.floor(v); }; return h(i) + (h(i + 1) - h(i)) * f * f * (3 - 2 * f); };
  const wide = (P, w) => P.g === 7 ? Math.max(.9, w * .1) : P.g === 6 ? w * .28 : P.g === 4 || P.g === 5 ? Math.max(1, w * .3) : w;
  // แต่งเส้นที่เขียน (ทุก 5 ค่า: x y รัศมี ความเข้ม เวลา) ให้เป็นลายของปากกา  done = ยกปากกาแล้ว จึงเรียวปลายได้
  function dress(o, P, w, seed, done) {
    const n = o.length / PS; if (!n || !(P.g || P.t || P.j)) return o; const L = new Float64Array(n), h = w / 2, out = []; for (let i = 1; i < n; i++) L[i] = L[i - 1] + Math.hypot(o[i * PS] - o[i * PS - PS], o[i * PS + 1] - o[i * PS - PS + 1]);
    const T = L[n - 1], tl = P.t && T > w * .6 ? Math.min(T * .48, w * (1 + 9 * P.t)) : 0, thin = Math.min(1, P.t * 2), put = (x, y, r, a, t) => out.push(x, y, r, a, t);
    const tap = s => { if (!tl) return 1; const k = Math.max(0, Math.min(1, s / tl, done ? (T - s) / tl : 1)); return 1 - thin + thin * (.08 + .92 * Math.sin(k * Math.PI / 2)); };
    let i = 0; const at = s => {   // จุดบนเส้นที่ระยะ s พร้อมทิศ และขนาดเทียบกับขนาดปกติ
      if (s < L[i]) i = 0; while (i < n - 2 && L[i + 1] < s) i++; const a = i * PS, b = Math.min(n - 1, i + 1) * PS, u = L[i + 1] > L[i] ? Math.max(0, Math.min(1, (s - L[i]) / (L[i + 1] - L[i]))) : 0, m = k => o[a + k] + (o[b + k] - o[a + k]) * u; const e = Math.max(0, i - 2) * PS, f = Math.min(n - 1, i + 3) * PS; let dx = o[f] - o[e], dy = o[f + 1] - o[e + 1]; const l = Math.hypot(dx, dy); if (l) { dx /= l; dy /= l; } else dx = 1;
      const j = P.j ? 1 + P.j * 1.1 * (bump(seed, s / (w * .45 + 1)) - .5) : 1; return { x: m(0), y: m(1), k: m(2) / h * tap(s) * j, a: m(3), t: m(4), dx, dy }; };
    const hide = q => put(q.x, q.y, HID, q.a, q.t), side = (q, d) => ({ ...q, x: q.x - q.dy * d, y: q.y + q.dx * d }), LIM = 60000;
    if (!P.g) { for (let k = 0; k < n; k++) { const q = side(at(L[k]), P.j ? P.j * h * .55 * (bump(seed + 3, L[k] / (w * .8 + 1)) - .5) : 0); put(q.x, q.y, Math.max(.15, q.k * h), q.a, q.t); } return out; }
    if (P.g === 1) { const on = w * 2.4, off = w * (1.5 + 3.5 * P.sp), st = Math.max(1, w * .35); for (let s = 0; s <= T && out.length < LIM; s += on + off) { const e = Math.min(T, s + on); hide(at(s)); for (let z = s; ; z = Math.min(e, z + st)) { const q = at(z); put(q.x, q.y, Math.max(.15, q.k * h), q.a, q.t); if (z >= e) break; } hide(at(e)); } }
    else if (P.g === 2) for (let s = 0; s <= T && out.length < LIM; s += w * (1.2 + 2.8 * P.sp)) { const q = at(s); hide(q); put(q.x, q.y, Math.max(.15, q.k * h), q.a, q.t); hide(q); }
    else if (P.g === 3) { const per = w * (1.4 + 2.2 * P.sp), st = Math.max(.8, per / 12); for (let s = 0; ; s = Math.min(T, s + st)) { const q = at(s); put(q.x, q.y, Math.max(.15, q.k * h * (.2 + .8 * Math.abs(Math.sin(Math.PI * (s / per + .5))))), q.a, q.t); if (s >= T || out.length > LIM) break; } }
    else if (P.g < 6) { const per = w * (1.2 + 2.6 * P.sp), st = Math.max(.8, per / 12), wv = u => P.g === 4 ? Math.sin(u * TAU) : 1 - 4 * Math.abs(((u + .25) % 1 + 1) % 1 - .5); for (let s = 0; ; s = Math.min(T, s + st)) { const q = side(at(s), wv(s / per) * h * .7 * at(s).k); put(q.x, q.y, Math.max(.3, h * .3 * q.k), q.a, q.t); if (s >= T || out.length > LIM) break; } }
    else if (P.g === 6) for (const d of [-1, 1]) { const g = q => side(q, d * h * (.34 + .55 * P.sp) * (.5 + .5 * q.k)); hide(g(at(0))); for (let k = 0; k < n; k++) { const q = g(at(L[k])); put(q.x, q.y, Math.max(.2, h * .26 * q.k), q.a, q.t); } hide(g(at(T))); }
    else { const S = shape(P), th = Math.max(.45, w * .05); let k = 0; for (let s = 0; s <= T && out.length < LIM; s += w * (1.1 + 2.2 * P.sp), k++) { const q = at(s), z = w * (.35 + .65 * q.k), a = (P.r ? Math.atan2(q.dy, q.dx) : 0) + P.j * 1.6 * (bump(seed + 7, k * 3.7) - .5), c = Math.cos(a) * z, e = Math.sin(a) * z, xy = v => [q.x + v[0] * c - v[1] * e, q.y + v[0] * e + v[1] * c]; for (const l of S) { put(...xy(l[0]), HID, q.a, q.t); for (const v of l) put(...xy(v), th * (.6 + .4 * q.k), q.a, q.t); put(...xy(l[l.length - 1]), HID, q.a, q.t); } } }
    return out;
  }
  return { clean, dims, dress, wide, shape, STAMPS, MATS };
})();

// ปลายปากกา: แปลงจุดดิบเป็นเส้นโค้งเรียบ พร้อมน้ำหนักมือ ความเร็ว และความเอียง
class StrokeBuilder {
  constructor(b, c, w, opt = {}) { this.b = b; this.c = c; this.w = w; this.k = 1 - (opt.steady || 0) * .85; this.sim = !!opt.sim; this.pen = opt.pen || null; this.out = []; this.raw = []; this.v = 0; this.seed = Math.random(); this.pr = .3; }
  dims(p, v, dx, dy, tilt) {
    const h = this.w / 2, q = Math.min(1, Math.max(0, p)); if (this.pen) return PenKit.dims(this.pen, this.w, q, v, dx, dy, tilt);
    switch (this.b) {
      case B.FOUNTAIN: { const a = Math.atan2(dy, dx), nib = .68 + .55 * Math.abs(Math.sin(a + .75)); return [h * (.35 + 1.05 * q) * nib, Math.min(1, .74 + .34 * q / (1 + v * .5))]; }
      case B.PENCIL: return [h * (.75 + .5 * q) * (1 + tilt * 6), Math.max(.24, Math.min(.98, .44 + .54 * q - tilt * .24))];
      case B.HL: return [h, 1];
      case B.BRUSH: return [h * (.10 + 1.7 * Math.pow(q, 1.4)), Math.max(.2, 1 - v * .28)];
      case B.SMEAR: return [h, q];
      default: return [h * (.86 + .26 * q), 1];
    }
  }
  add(x, y, p, t, tilt = 0) {
    const L = this.last;
    if (!L) { this.t0 = t; this.last = { x, y, t }; this.pr = this.sim ? .35 : p; this.push(x, y, 0, 0, 0, tilt); return; }
    x = L.x + (x - L.x) * this.k; y = L.y + (y - L.y) * this.k;
    const dx = x - L.x, dy = y - L.y, d = Math.hypot(dx, dy), dt = Math.max(1, t - L.t); if (d < .25) return;
    this.v += (d / dt - this.v) * .35;
    const tp = this.sim ? Math.max(.2, .92 - this.v * .26) : p; this.pr += (tp - this.pr) * (this.sim ? .16 : .45);
    this.last = { x, y, t }; this.push(x, y, t - this.t0, dx, dy, tilt);
  }
  push(x, y, t, dx, dy, tilt) {
    const [r, a] = this.dims(this.pr, this.v, dx, dy, tilt), R = this.raw; let rr = r;
    if (R.length > 1) rr = R[R.length - 1][2] * .6 + r * .4;
    // ขนพู่กันแตะกระดาษด้วยปลายก่อน แล้วค่อยบานออก
    if (this.b === B.BRUSH && !this.pen) { this.run = (this.run || 0) + Math.hypot(dx, dy); rr = Math.min(rr, r * (.45 + .55 * Math.min(1, this.run / (this.w * 1.6 + 2)))); }
    R.push([x, y, rr, a, t]); const n = R.length;
    if (n === 1) { this.out.push(x, y, rr, a, t); return; }
    const c = R[n - 2], e = R[n - 1], s = n > 2 ? R[n - 3] : c;
    const p0 = n > 2 ? [0, 1, 2, 3, 4].map(i => (s[i] + c[i]) / 2) : c, p1 = [0, 1, 2, 3, 4].map(i => (c[i] + e[i]) / 2);
    const len = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), m = Math.max(1, Math.min(40, Math.ceil(len / Math.max(1.3, rr * .55))));
    for (let i = 1; i <= m; i++) { const u = i / m, a0 = (1 - u) * (1 - u), a1 = 2 * u * (1 - u), a2 = u * u; for (let j = 0; j < 5; j++) this.out.push(p0[j] * a0 + c[j] * a1 + p1[j] * a2); }
  }
  // เส้นชั่วคราวสำหรับแสดงผล: ต่อถึงปลายปากกาจริง + จุดที่คาดล่วงหน้า
  preview(pred) {
    const R = this.raw, e = R[R.length - 1]; let o = this.out.slice(); if (R.length > 1) o.push(...e);
    if (pred && this.b !== B.HL && this.b !== B.SMEAR) for (const q of pred) o.push(q[0], q[1], e[2] * .96, e[3], e[4]);
    if (this.pen) o = PenKit.dress(o, this.pen, this.w, this.seed, false);
    return { b: this.b, c: this.c, w: this.w, s: this.seed, p: o, born: performance.now() / 1000 };
  }
  finish() {
    const R = this.raw, e = R[R.length - 1], o = this.out; if (R.length > 1) o.push(...e);
    if (this.pen) return mkStroke(this.b, this.c, PenKit.wide(this.pen, this.w), Float32Array.from(PenKit.dress(o, this.pen, this.w, this.seed, true)), this.seed, performance.now() / 1000);
    const n = o.length / PS;
    if ((this.b === B.BRUSH || (this.b === B.FOUNTAIN && this.sim)) && n > 8) { const k = Math.min(n >> 2, this.b === B.BRUSH ? 12 : 5); for (let i = 0; i < k; i++) o[(n - 1 - i) * PS + 2] *= .15 + .85 * (i / k); }
    return mkStroke(this.b, this.c, this.w, Float32Array.from(o), this.seed, performance.now() / 1000);
  }
}
function mkStroke(b, c, w, p, s = Math.random(), born) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < p.length; i += PS) { const r = p[i + 2]; x0 = Math.min(x0, p[i] - r); y0 = Math.min(y0, p[i + 1] - r); x1 = Math.max(x1, p[i] + r); y1 = Math.max(y1, p[i + 1] + r); }
  return { b, c, w, s, p, bb: [x0, y0, x1, y1], born };
}
function mapStroke(s, f, k = 1) { const p = s.p.slice(); for (let i = 0; i < p.length; i += PS) { const q = f(p[i], p[i + 1]); p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] *= k; } const n = mkStroke(s.b, s.c, s.w * k, p, s.s); if (s.z) n.z = s.z; return n; }

// พิมพ์เป็นลายมือ: เรนเดอร์ฟอนต์ ย่อให้เหลือแกนเส้น แล้วเดินตามแกนเป็นเส้นปากกาจริง
function textToStrokes(text, o) {
  const F = 88, c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }), font = `${o.weight || 400} ${F}px ${o.font || 'Mali'}, Itim, sans-serif`, k = o.size / F, res = [];
  x.font = font; const maxW = (o.maxW || 820) / k, lines = []; const seg = window.Intl && Intl.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(text)].map(s => s.segment) : text.split(/(\s)/);
  let cur = ''; for (const w of seg) { if (w.includes('\n')) { lines.push(cur); cur = ''; } else if (cur && x.measureText(cur + w).width > maxW) { lines.push(cur); cur = w.trimStart(); } else cur += w; } lines.push(cur);
  lines.forEach((line, li) => {
    if (!line.trim()) return;
    const W = Math.ceil(x.measureText(line).width) + 24, H = F * 2; c.width = W; c.height = H; x.font = font; x.fillText(line, 12, F * 1.35);
    const d = x.getImageData(0, 0, W, H).data, g = new Uint8Array(W * H); for (let i = 0; i < g.length; i++) g[i] = d[i * 4 + 3] > 110 ? 1 : 0;
    for (let i = 0; i < W; i++) g[i] = g[(H - 1) * W + i] = 0; for (let i = 0; i < H; i++) g[i * W] = g[i * W + W - 1] = 0;
    let on = []; g.forEach((v, i) => v && on.push(i)); const nb = [-W, -W + 1, 1, W + 1, W, W - 1, -1, -W - 1];
    for (let ch = true; ch;) { ch = false; for (let ps = 0; ps < 2; ps++) { const del = []; for (const i of on) { let n = 0, t = 0; for (let j = 0; j < 8; j++) { const v = g[i + nb[j]]; n += v; if (!v && g[i + nb[(j + 1) & 7]]) t++; } if (n < 2 || n > 6 || t !== 1) continue; const a = g[i - W], b = g[i + 1], e = g[i + W], f = g[i - 1]; if (ps ? (a * b * f || a * e * f) : (a * b * e || b * e * f)) continue; del.push(i); } if (del.length) { ch = true; for (const i of del) g[i] = 0; on = on.filter(i => g[i]); } } }
    const deg = i => nb.reduce((n, j) => n + g[i + j], 0), used = new Uint8Array(W * H), paths = [];
    const walk = i => { const path = [i]; used[i] = 1; let dx = 0, dy = 0; for (;;) { let best = -1, bs = -9; const cx = i % W, cy = i / W | 0; for (const j of nb) { const q = i + j; if (!g[q] || used[q]) continue; const ux = q % W - cx, uy = (q / W | 0) - cy, s = (ux * dx + uy * dy) / Math.hypot(ux, uy) - (ux && uy ? .05 : 0); if (s > bs) { bs = s; best = q; } } if (best < 0) break; const ux = best % W - cx, uy = (best / W | 0) - cy; dx = dx * .75 + ux; dy = dy * .75 + uy; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; used[best] = 1; path.push(best); i = best; } return path; };
    const ends = on.filter(i => deg(i) === 1).sort((a, b) => a % W - b % W); for (const i of ends) if (!used[i]) paths.push(walk(i)); for (const i of on) if (!used[i]) { const q = walk(i); if (q.length > 12 && Math.hypot(q[0] % W - q[q.length - 1] % W, (q[0] / W | 0) - (q[q.length - 1] / W | 0)) < 4) q.push(q[0], q[1]); paths.push(q); }
    paths.filter(q => q.length > 5 || q.every(i => nb.every(j => !g[i + j] || q.includes(i + j)))).map(q => ({ q, x: Math.min(...q.map(i => i % W)) })).sort((a, b) => a.x - b.x).forEach(({ q }) => {
      const pt = q.map(i => [i % W, i / W | 0]), sm = pt.map((_, i) => { let a = 0, b = 0, n = 0; for (let j = Math.max(0, i - 3); j <= Math.min(pt.length - 1, i + 3); j++) { a += pt[j][0]; b += pt[j][1]; n++; } return [a / n, b / n]; });
      sm[0] = pt[0]; sm[sm.length - 1] = pt[pt.length - 1];
      const sb = new StrokeBuilder(o.b, o.c, o.w, {}); const wob = Math.random() * 6; let t = 0;
      sm.forEach((v, i) => { if (i % 3 && i !== sm.length - 1) return; const u = i / Math.max(1, sm.length - 1); t += 7; sb.v = .4; sb.add(o.x + (v[0] - 12) * k, o.y + li * (o.lead || o.size * 1.7) + (v[1] - F * 1.35) * k + Math.sin(v[0] * .012 + wob) * .5, (o.press || .55) * (.75 + .35 * Math.sin(Math.PI * Math.min(1, u * 1.1 + .12))), t); });
      const s = sb.finish(); s.born = undefined; res.push(s);
    });
  });
  return res;
}
