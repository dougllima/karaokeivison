import numpy as np, math
from PIL import Image, ImageDraw
SS=8
def rgb(h):
    h=h if len(h)==7 else '#'+''.join(c*2 for c in h[1:])
    return np.array([int(h[i:i+2],16) for i in(1,3,5)],float)
def ramp(h,forte=1):
    b=rgb(h); mix=lambda a,c,t:a*(1-t)+np.array(c,float)*t
    return [np.clip(v,0,255).astype(int) for v in(mix(b*.62,(46,22,74),.22),b,mix(b*1.18,(255,232,176),.30*forte),mix(b*.30,(26,12,36),.45))]
def smooth(p,n=12):
    q=[];N=len(p)
    for i in range(N-1):
        a,b,c,d=p[max(i-1,0)],p[i],p[i+1],p[min(i+2,N-1)]
        for t in np.linspace(0,1,n,endpoint=False): q.append(tuple(.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*t*t+(3*b[k]-a[k]-3*c[k]+d[k])*t**3) for k in(0,1)))
    return q+[p[-1]]
class Pen:
    def __init__(s,d): s.d=d
    def ell(s,x,y,rx,ry=None): ry=ry or rx; s.d.ellipse([(x-rx)*SS,(y-ry)*SS,(x+rx)*SS,(y+ry)*SS],fill=255); return s
    def poly(s,*p): s.d.polygon([(x*SS,y*SS) for x,y in p],fill=255); return s
    def rect(s,x,y,w,h): s.d.rectangle([x*SS,y*SS,(x+w)*SS-1,(y+h)*SS-1],fill=255); return s
    def limb(s,p,w0,w1=None):
        w1=w1 or w0; q=smooth(p); n=len(q)
        for i,(x,y) in enumerate(q): s.ell(x,y,(w0+(w1-w0)*i/n)/2)
        return s
def sh(m,dx,dy):
    o=np.zeros_like(m); H,W=m.shape
    o[max(dy,0):H+min(dy,0),max(dx,0):W+min(dx,0)]=m[max(-dy,0):H+min(-dy,0),max(-dx,0):W+min(-dx,0)]; return o
class Spr:
    def __init__(s,w,h): s.w,s.h=w,h; s.c=np.zeros((h,w,3),int); s.a=np.zeros((h,w),bool)
    def part(s,fn,cor,ol=True,dk=2,luz=True,forte=1):
        im=Image.new('L',(s.w*SS,s.h*SS)); fn(Pen(ImageDraw.Draw(im))); m=np.asarray(im.resize((s.w,s.h),Image.BOX))>120
        r=ramp(cor,forte) if isinstance(cor,str) else cor
        if ol: d=(sh(m,1,0)|sh(m,-1,0)|sh(m,0,1)|sh(m,0,-1))&~m; s.c[d]=r[3]; s.a|=d
        s.c[m]=r[1]
        if luz: s.c[m&~sh(m,1,1)]=r[2]
        if dk: s.c[m&~sh(m,-dk,-1)]=r[0]
        s.a|=m; return m
    def px(s,x,y,cor,w=1,h=1):
        x,y=int(round(x)),int(round(y)); c=rgb(cor) if isinstance(cor,str) else cor
        s.c[max(y,0):y+h,max(x,0):x+w]=c; s.a[max(y,0):y+h,max(x,0):x+w]=True
    def tint(s,m,cor): s.c[m]=rgb(cor)
    def flip(s): o=Spr(s.w,s.h); o.c=s.c[:,::-1].copy(); o.a=s.a[:,::-1].copy(); return o
    def img(s): return Image.fromarray(np.dstack([s.c,s.a*255]).astype('uint8'),'RGBA')
G={'A':'0110 1001 1111 1001 1001','B':'1110 1001 1110 1001 1110','C':'0111 1000 1000 1000 0111','D':'1110 1001 1001 1001 1110','E':'1111 1000 1110 1000 1111','I':'111 010 010 010 111','L':'1000 1000 1000 1000 1111','M':'10001 11011 10101 10001 10001','N':'1001 1101 1011 1001 1001','O':'0110 1001 1001 1001 0110','R':'1110 1001 1110 1010 1001','T':'11111 00100 00100 00100 00100','U':'1001 1001 1001 1001 0110','V':'10001 10001 10001 01010 00100','Z':'1111 0001 0110 1000 1111','G':'0111 1000 1011 1001 0111','J':'0011 0001 0001 1001 0110','P':'1110 1001 1110 1000 1000','S':'0111 1000 0110 0001 1110',
'0':'0110 1001 1001 1001 0110','1':'010 110 010 010 111','2':'1110 0001 0110 1000 1111','3':'1110 0001 0110 0001 1110','4':'1001 1001 1111 0001 0001','5':'1111 1000 1110 0001 1110','6':'0110 1000 1110 1001 0110','7':'1111 0001 0010 0100 0100','8':'0110 1001 0110 1001 0110','9':'0110 1001 0111 0001 0110',' ':'00 00 00 00 00'}
AC={'É':('E','ac'),'Ã':('A','til'),'Ê':('E','ci')}
def larg(t): return sum(len(G[AC.get(c,(c,))[0]].split()[0])+1 for c in t)-1
def texto(s,t,cx,y,cor,k=1):
    x=cx-larg(t)*k/2; x=int(math.floor(x+.5))
    for c in t:
        b=AC.get(c); g=G[b[0] if b else c].split()
        for j,l in enumerate(g):
            for i,v in enumerate(l):
                if v=='1': s.px(x+i*k,y+j*k,cor,k,k)
        if b: [s.px(x+i*k,y+j*k,cor,k,k) for i,j in {'ac':((2,-2),),'til':((0,-2),(1,-2),(2,-2),(3,-2)),'ci':((1,-2),(2,-2))}[b[1]]]
        x+=(len(g[0])+1)*k
