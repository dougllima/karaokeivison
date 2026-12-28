# Praia em VHS que aparece na tela do videokê. Uso: python vhs.py
import numpy as np, math, random
from PIL import Image, ImageDraw, ImageFilter
random.seed(3); np.random.seed(3)
W,H=960,720
im=Image.new('RGB',(W,H)); d=ImageDraw.Draw(im); lerp=lambda a,b,t:tuple(int(a[i]+(b[i]-a[i])*t) for i in range(3))
stops=[(0,(38,92,150)),(.28,(112,150,176)),(.45,(236,178,120)),(.58,(250,206,122))]
for y in range(430):
    t=y/720
    for (a,c),(b,e) in zip(stops,stops[1:]):
        if a<=t<=b: d.line([(0,y),(W,y)],fill=lerp(c,e,(t-a)/(b-a)))
    if t>.58: d.line([(0,y),(W,y)],fill=stops[-1][1])
for x,y,r in((640,345,64),): d.ellipse([x-r,y-r,x+r,y+r],fill=(255,240,196))
for _ in range(26): x,y,w=random.randint(-60,900),random.randint(120,330),random.randint(90,260); d.ellipse([x,y,x+w,y+random.randint(8,20)],fill=lerp((250,214,170),(180,150,160),random.random()))
d.polygon([(0,430),(0,350),(90,318),(200,352),(300,330),(430,392),(540,430)],fill=(84,96,120)); d.polygon([(700,430),(790,388),(880,398),(960,360),(960,430)],fill=(104,108,126))
for y in range(430,600): d.line([(0,y),(W,y)],fill=lerp((226,170,120),(24,92,116),((y-430)/170)**.6))
for _ in range(420): y=int(432+168*random.random()**1.3); x=int(random.gauss(640,40+(y-430)*.9)); w=random.randint(8,60); d.line([(x,y),(x+w,y)],fill=(255,232,180),width=random.choice([1,2,3]))
for y in range(590,720): d.line([(0,y),(W,y)],fill=lerp((214,178,128),(146,104,72),(y-590)/130))
d.polygon([(0,600),(200,588),(420,606),(700,590),(960,602),(960,612),(660,604),(400,618),(180,600),(0,612)],fill=(248,240,224))
def palm(x,y,h,lean,k):
    pts=[(x+lean*t*t,y-h*t) for t in np.linspace(0,1,20)]
    for i,(a,b) in enumerate(pts): r=(13-7*i/20)*k; d.ellipse([a-r,b-r,a+r,b+r],fill=(26,30,30))
    a,b=pts[-1]
    for ang in(-2.9,-2.45,-1.95,-1.4,-.9,-.4,.05,.5,2.7,3.1):
        p=[]; L=170*k
        for t in np.linspace(0,1,14): p.append((a+math.cos(ang)*L*t,b+math.sin(ang)*L*t+110*k*t*t))
        for i,(q,w) in enumerate(p):
            l=(1-abs(i/13-.4))*44*k
            d.line([(q,w),(q-l*.3,w+l)],fill=(22,34,30),width=int(5*k)); d.line([(q,w),(q+l*.45,w+l*.8)],fill=(22,34,30),width=int(5*k))
        d.line(p,fill=(22,34,30),width=int(6*k))
palm(80,712,470,120,1.15); palm(10,720,330,60,.9)
a=np.asarray(im.filter(ImageFilter.GaussianBlur(1.5)).resize((W//3,H//2),2).resize((W,H),2),float)
b=a.copy(); b[:,:,0]=np.roll(a[:,:,0],7,1); b[:,:,2]=np.roll(a[:,:,2],-6,1); a=b*1.04
a+=np.repeat(np.repeat(np.random.randn(H//2,W//4),2,0),4,1)[:,:,None]*9
for y in range(H):
    s=int(2.2*math.sin(y/23)+(random.random()<.02)*random.randint(-10,10)); a[y]=np.roll(a[y],s,0)
    if y>696: a[y]=np.roll(a[y],int((y-696)*3+random.randint(-14,14)),0)*.8+random.randint(0,60)
for y in(96,97,98,512,513): a[y,random.randint(0,300):random.randint(500,960)]+=70
yy,xx=np.mgrid[0:H,0:W]; v=1-.55*(((xx-W/2)/(W/2))**4+((yy-H/2)/(H/2))**4)*.6; a*=v[:,:,None]
Image.fromarray(np.clip(a,0,255).astype('uint8')).save(__file__.replace('vhs.py','../web/src/arte/vhs.jpg'),quality=82)
