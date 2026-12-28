# Fundos do quintal, sem as pessoas (elas são desenhadas ao vivo em web/src/pixel/gente.ts).
# Uso: python quintal.py [palco|nota|podio|fone]   -> web/src/arte/<cena>.webp, 4 quadros empilhados
from motor import *; from gente import *; import random,sys,os
W,H=480,270
BAY=np.array([[0,8,2,10],[12,4,14,6],[3,11,1,9],[15,7,13,5]])/16
class Cena:
    def __init__(s,sem=7): s.c=np.zeros((H,W,3),float); s.r=random.Random(sem); s.luz=[]; s.emi=np.zeros((H,W),bool); s.fg=np.zeros((H,W),bool)
    def rect(s,x,y,w,h,c): s.c[max(y,0):max(y+h,0),max(x,0):max(x+w,0)]=rgb(c) if isinstance(c,str) else c; s.emi[max(y,0):max(y+h,0),max(x,0):max(x+w,0)]=False
    def cola(s,sp,x,y,emi=False,fg=False):
        for j in range(max(0,-y),min(sp.h,H-y)):
            l=sp.a[j]; i0,i1=max(0,-x),min(sp.w,W-x)
            m=l[i0:i1]; s.c[y+j,x+i0:x+i1][m]=sp.c[j,i0:i1][m]; s.emi[y+j,x+i0:x+i1][m]=emi; s.fg[y+j,x+i0:x+i1][m]=fg
    def brilho(s,x,y,w,h,c): s.rect(x,y,w,h,c); s.emi[max(y,0):y+h,max(x,0):x+w]=True
    def lampada(s,x,y,raio,cor,f=1,ry=None): s.luz.append((x,y,raio,ry or raio,np.array(cor,float),f))
    def acende(s,amb=(.50,.53,.70),n=7):
        yy,xx=np.mgrid[0:H,0:W]; L=np.ones((H,W,3))*np.array(amb); by=np.tile(BAY,(H//4+1,W//4+1))[:H,:W]
        for x,y,rx,ry,cor,f in s.luz:
            d=np.sqrt(((xx-x)/rx)**2+((yy-y)/ry)**2); k=np.clip(1-d,0,1)**1.35*f; k=np.floor(k*n+by*.9)/n; L+=k[:,:,None]*cor
        L[s.fg]=np.maximum(L[s.fg],np.array((.93,.90,.95))); o=s.c*np.minimum(L,1.4); o[s.emi]=s.c[s.emi]; s.L=L; return np.clip(o,0,255).astype('uint8')
def ceu(s,y1,lua=(60,22)):
    fx=[rgb(c) for c in('#0d1430','#13204a','#1d3364','#2f4d7c','#4f6c8e','#8a8696')]; by=np.tile(BAY,(H//4+1,W//4+1))[:H,:W]
    for y in range(y1):
        t=(y/y1)**1.15*(len(fx)-1); i=np.clip(np.floor(t+by[y]*1.0),0,len(fx)-1).astype(int); s.c[y]=np.array(fx)[i]
    for _ in range(46): x,y=s.r.randrange(W),s.r.randrange(int(y1*.7)); s.c[y,x]=rgb(s.r.choice(['#fff6e0','#9fb6dc','#7a92c0']))
    if lua: o=Spr(30,30); o.part(lambda p:p.ell(15,15,10),'#f4e8c4',dk=3); [o.px(x,y,'#d9c795',w,h) for x,y,w,h in((11,10,3,2),(17,15,4,3),(12,18,2,2),(19,9,2,1))]; s.cola(o,lua[0]-15,lua[1]-15)
    s.emi[:y1]=True
def casas(s,y1):
    for x,w,h,c in((-6,46,26,'#3a4a6c'),(34,40,16,'#47506e'),(128,34,20,'#3e4767'),(356,44,22,'#44506f'),(404,40,30,'#38456a'),(446,40,18,'#434e70')):
        s.rect(x,y1-h,w,h,c); s.rect(x,y1-h,w,1,'#6a7698'); s.rect(x+w-3,y1-h,3,h,'#2a3554')
        for i in range(w//11):
            for j in range(h//11): s.rect(x+4+i*11,y1-h+5+j*11,4,5,'#ffcf6e' if (i*3+j+x)%3==0 else '#24304e')
    o=Spr(26,20); o.part(lambda p:p.poly((4,5),(22,5),(20,17),(6,17)),'#3f7fc4'); o.part(lambda p:p.rect(3,3,20,3),'#3f7fc4'); s.cola(o,370,y1-41)
    s.rect(414,y1-46,1,16,'#1b2544'); [s.rect(409,y1-45+i*3,11,1,'#1b2544') for i in range(3)]
    s.emi[y1-50:y1]=True
def arvore(s,x,y,r=1.0,sem=3):
    rr=random.Random(sem); o=Spr(130,110); o.part(lambda p:p.limb([(64,108),(62,80),(68,50)],11,6),'#5a4038')
    B=[(64+rr.gauss(0,26)*r,40+rr.gauss(0,13)*r,rr.uniform(10,17)) for _ in range(17)]
    for q,c in((0,'#1f4a3c'),(1,'#2c6446'),(2,'#418152')):
        o.part(lambda p:[p.ell(a-q*2.4,b-q*4,c_-q*3.6) for a,b,c_ in B],c,ol=q==0,dk=2)
    for _ in range(90):
        a,b=rr.randrange(8,122),rr.randrange(6,74)
        if o.a[b,a]: o.px(a,b,rr.choice(['#5fa362','#2c6446','#1f4a3c','#418152']),3,1)
    for _ in range(9):
        a,b=rr.randrange(24,106),rr.randrange(26,66)
        if o.a[b,a]: o.part(lambda p:p.ell(a,b,2,2.8),'#f0a33a')
    s.cola(o,x,y)
def muro(s,y0,y1):
    s.rect(0,y0,W,y1-y0,'#c4683f')
    for j,y in enumerate(range(y0,y1,7)):
        for x in range(-(j%2)*8,W,16):
            c=s.r.choice(['#c4683f','#c4683f','#b85e39','#d0764a','#bb6540']); s.rect(x,y,15,6,c); s.rect(x,y,15,1,ramp(c)[2]); s.rect(x+14,y,1,6,ramp(c)[0]); s.rect(x,y+5,15,1,ramp(c)[0])
        s.rect(0,y+6,W,1,'#7e4436')
        for x in range(-(j%2)*8,W,16): s.rect(x+15,y,1,7,'#7e4436')
    # reboco
    for cx,cy,rx,ry in((30,y1-6,70,22),(250,y0+8,96,15),(452,y1-4,60,26)):
        yy,xx=np.mgrid[0:H,0:W]; w=np.array([math.sin(x*.21)*2.5+math.sin(x*.53+2)*1.6 for x in range(W)]); m=(((xx-cx)/rx)**2+((yy-cy+w[None,:])/ry)**2<1)&(yy>=y0)&(yy<y1); b=m&~sh(m,0,1); d=m&~sh(m,0,-1)
        s.c[m]=rgb('#d8c6a6'); s.c[b]=rgb('#efe0c2'); s.c[d]=rgb('#9c8570')
        for _ in range(int(rx*1.1)): x,y=int(cx+s.r.uniform(-rx,rx)),int(cy+s.r.uniform(-ry,ry)); 
        for _ in range(int(rx)):
            x,y=int(cx+s.r.uniform(-rx,rx)),int(cy+s.r.uniform(-ry,ry))
            if 0<=x<W-3 and y0<=y<y1 and m[y,x] and m[y,min(x+3,W-1)]: s.rect(x,y,3,1,'#c5b08e')
    s.rect(0,y0-4,W,4,'#cdbfa6'); s.rect(0,y0-4,W,1,'#efe4cc'); s.rect(0,y0,W,1,'#5e3530'); s.rect(0,y0+1,W,1,'#8a4a36')
def chao(s,y0):
    A,B=rgb('#4f7a4a'),rgb('#456d44'); s.rect(0,y0,W,H-y0,'#4a7447')
    for y in range(y0,H):
        t=(y-y0)/(H-y0); s.c[y]=np.array([A if ((x//9)+(y//5))%2 else B for x in range(W)])
    for _ in range(420):
        x,y=s.r.randrange(W-3),s.r.randrange(y0+2,H-1); c=s.r.choice(['#639258','#639258','#365a3a','#7aa866']); s.rect(x,y,1,2,c); s.rect(x+2,y-1,1,2,c)
    s.rect(0,y0,W,1,'#2f4a38')
def palco(s,x,y,w):
    s.rect(x-1,y-1,w+2,17,'#2a1820'); s.rect(x,y,w,5,'#c08a54'); s.rect(x,y,w,1,'#e0b27a'); s.rect(x,y+4,w,1,'#8a5a3a')
    for i in range(x,x+w,14): s.rect(i,y,1,5,'#8a5a3a')
    s.rect(x,y+5,w,3,'#3a2228'); s.rect(x,y+8,w,3,'#a87446'); s.rect(x,y+11,w,2,'#3a2228'); s.rect(x,y+13,w,2,'#8e6040')
    for i in range(x+4,x+w-8,34): s.rect(i,y+5,9,10,'#8a5a3a'); s.rect(i,y+5,9,1,'#c08a54')
def tv(s,x,y,vw,vh,base=18,t=0,pe=None):
    """aparelho de videokê: devolve a posição da tela"""
    w,h=vw+12,vh+base+6
    if pe: s.rect(x+w//5-1,y+h,w*3//5+2,pe-y-h,'#1c141c'); s.rect(x+w//5,y+h,w*3//5,pe-y-h,'#7a4c34'); [s.rect(x+w//5,j,w*3//5,1,'#a87446') for j in range(y+h,pe,5)]; o=Spr(w*3//5,pe-y-h+4); [o.part(lambda p:p.ell(w*3//10+i*30,(pe-y-h)/2+1,r_),c,ol=i==99) for i in(-1,0,1) for r_,c in((9.5,'#1d1a26'),(6.5,'#4a4658'),(2.6,'#c9a24a'))]; s.cola(o,x+w//5,y+h)
    s.rect(x-1,y+1,w+2,h-2,'#0c0a12'); s.rect(x+1,y-1,w-2,h+2,'#0c0a12'); s.rect(x,y,w,h,'#3a3a46'); s.rect(x,y,w,1,'#6c6c7c'); s.rect(x,y,1,h,'#5a5a6a'); s.rect(x+w-2,y,2,h,'#24242e'); s.rect(x,y+h-2,w,2,'#24242e')
    s.rect(x+4,y+4,vw+4,vh+4,'#0c0a12'); s.brilho(x+6,y+6,vw,vh,'#26507a')
    return x+6,y+6,y+6+vh+3
def caixa(s,x,y,t=0):
    o=Spr(36,62); o.part(lambda p:p.rect(2,2,31,57),'#34303e',dk=3); g=[0,1,0,-1][t%4]*.5
    for cy,r in((16,8),(41,12.5)): o.part(lambda p:p.ell(17.5,cy,r),'#1d1a26'); o.part(lambda p:p.ell(17.5,cy,r-2.5+g),'#4a4658',ol=False); o.part(lambda p:p.ell(17.5,cy,r*.34),'#c9a24a',ol=False)
    s.cola(o,x,y)
def churrasqueira(s,x,y,t=0):
    o=Spr(96,150); C='#a5512f'
    def tij(m,cor=C):
        r=ramp(cor)
        for j in range(o.h):
            for i in range(o.w):
                if m[j,i]: 
                    if j%6==5 or (i+(j//6%2)*6)%12==11: o.c[j,i]=rgb('#643228')
                    elif j%6==0: o.c[j,i]=r[2]
    tij(o.part(lambda p:p.poly((30,2),(62,2),(62,34),(84,58),(8,58),(30,34)),C)); o.part(lambda p:p.rect(27,0,38,5),'#cdbfa6')
    tij(o.part(lambda p:p.rect(6,56,80,90),C)); o.part(lambda p:p.rect(2,98,88,6),'#d8cbb0')
    o.part(lambda p:(p.rect(16,68,60,30),p.ell(46,68,30,9)),'#241318',dk=0,luz=False)
    o.part(lambda p:(p.rect(24,112,44,32),p.ell(46,112,22,6)),'#2a171c',dk=0,luz=False); [o.part(lambda p:p.limb([(30+i*8,138-i%2*3),(40+i*7,140-i%2*3)],4.5),'#7a5236') for i in range(0)]
    f=['#ff8a2c','#ffb347','#f2582a','#ffd467']; r=random.Random(t)
    for i in range(30): o.px(17+i*2,94-r.randrange(4),f[r.randrange(4)],2,4)
    for i in range(9): h=r.randrange(3,9); o.px(20+i*6,94-h,'#ff8a2c',2,h); o.px(20+i*6,95-h//2,'#ffd467',1,h//2)
    for i,k in enumerate((0,1,0,1)):
        yy=72+i*5-2; o.px(12,yy+1,'#c9ced6',70,1); o.px(80,yy,'#8a5a3a',8,3)
        for j in range(4 if k==0 else 5):
            if k==0: a=22+j*14; o.part(lambda p:p.ell(a+4,yy+1.5,5.4,2.9),'#96402a'); o.px(a,yy-1,'#f3dba6',8,1)
            else: a=20+j*11; o.part(lambda p:p.ell(a+4,yy+1.5,4.4,2.5),'#e2b25c'); o.px(a+2,yy,'#7aa84a',1,1); o.px(a+5,yy+1,'#7aa84a',1,1)
    s.cola(o,x,y); s.emi[y+86:y+98,x+16:x+76]=True
    s.lampada(x+46,y+90,86,(1.25,.62,.22),[1,.9,1.08,.96][t%4])
def fumaca(s,x,y,t):
    for i in range(6):
        k=i+t/4; r=3+k*1.5; o=Spr(34,34); o.part(lambda p:(p.ell(17,17,r,r*.8),p.ell(17+r*.7,18,r*.7,r*.6)),['#8f97ae','#7f88a4','#6b769a','#586590','#46558a','#36467c'][i],ol=False); X,Y=int(x+math.sin(k*1.1)*4-k*5-17),int(y-k*9-17); 
        if Y+17>-10: s.cola(o,X,Y,True)
def mesa(s,x,y):
    o=Spr(96,62); o.part(lambda p:p.rect(8,26,5,34),'#8a5a3a'); o.part(lambda p:p.rect(80,26,5,34),'#8a5a3a'); m=o.part(lambda p:p.poly((4,18),(90,18),(94,34),(0,34)),'#efe6d2')
    for j in range(o.h):
        for i in range(o.w):
            if m[j,i] and (i//5+j//4)%2: o.c[j,i]=rgb('#c8402f')
    o.part(lambda p:p.ell(20,17,9,5),'#8a4a2c'); o.part(lambda p:p.ell(20,14.5,7.4,3),'#f0c25c',ol=False)
    o.part(lambda p:p.ell(42,18,8,4.6),'#dfe6ea'); [o.px(37+i*2,15+i%2,['#d8452f','#5fa04a','#fff'][i%3],2,2) for i in range(6)]
    o.part(lambda p:(p.rect(58,3,8,17),p.rect(60,-2,4,6)),'#4a8a4a'); o.px(58,8,'#f2c14a',8,6); o.px(60,0,'#c8402f',4,2)
    for a in(71,78,85): o.part(lambda p:p.poly((a-2.6,10),(a+2.6,10),(a+2,19),(a-2,19)),'#f4f0e4'); o.px(a-2,9,'#e0893a',4,1)
    s.cola(o,x,y)
def isopor(s,x,y):
    o=Spr(52,40); o.part(lambda p:p.rect(3,14,44,23),'#e9eef0',dk=4); o.part(lambda p:p.rect(1,11,48,5),'#f7fafa')
    for i,c in enumerate(('#d8452f','#f2c14a','#3f7fc4','#5fa04a','#d8452f')): o.part(lambda p:p.rect(5+i*8.4,3+i%2*2,6,9),c); o.px(5+i*8.4,2+i%2*2,'#dfe6ea',6,1)
    [o.px(6+i*7,12,'#bfe0ee',4,2) for i in range(6)]; texto(o,'GELO',25,23,'#3f7fc4'); s.cola(o,x,y)
def varal(s,y,am,t,passo=24,vao=80):
    pt=lambda x:y+am*(1-((x%vao)/(vao/2)-1)**2)
    for x in range(W): Y=int(pt(x)); s.brilho(x,Y,1,1,'#0a0f22')
    for i,x in enumerate(range(passo//2,W,passo)):
        Y=int(pt(x)); on=1; s.brilho(x-1,Y+1,3,2,'#3a2a2a'); c=['#ffe08a','#ffb25e','#fff0b8'][i%3]; s.brilho(x-2,Y+3,5,4,c); s.brilho(x-1,Y+7,3,1,c); s.brilho(x-1,Y+4,2,2,'#fffbe8')
        for a,b in((-4,5),(4,5),(0,9)): s.brilho(x+a,Y+b,1,1,'#b98a4a')
        s.lampada(x,Y+6,64,(.62,.44,.20),[1,.93,1,1.05][(t+i)%4]*.62)
def quadro(s,x,y,w,h,madeira='#8e5a38',fundo='#26362f'):
    s.rect(x-1,y-1,w+2,h+2,'#24141a'); s.rect(x,y,w,h,madeira); s.rect(x,y,w,1,ramp(madeira)[2]); s.rect(x,y+h-1,w,1,ramp(madeira)[0]); s.rect(x+w-1,y,1,h,ramp(madeira)[0]); s.rect(x+3,y+3,w-6,h-6,fundo); s.rect(x+3,y+3,w-6,1,'#16211c')
    s.emi[y+3:y+h-3,x+3:x+w-3]=True
def placa(s,x,y,w,h):
    s.rect(x-1,y-1,w+2,h+2,'#24141a'); r=random.Random(x*7+y)
    for j in range(y,y+h,9): c=r.choice(['#a56b40','#9a6239','#ad7346']); s.rect(x,j,w,min(9,y+h-j),c); s.rect(x,j,w,1,ramp(c)[2]); s.rect(x,min(j+8,y+h-1),w,1,ramp(c)[0]); [s.rect(x+r.randrange(w-10),j+r.randrange(2,7),r.randrange(4,10),1,ramp(c)[0]) for _ in range(w//18)]
    for a in(x+3,x+w-5): s.rect(a,y+3,2,2,'#4a2c22')
def sprite(s,sp,x,pe,alt): s.cola(sp,x,pe-alt)
def sombra(s,cx,y,r): 
    yy,xx=np.mgrid[0:H,0:W]; m=((xx-cx)/r)**2+((yy-y)/(r*.22))**2<1; s.c[m]=s.c[m]*.5
def nota(t):
    s=Cena(); ceu(s,72,(134,26)); casas(s,72); arvore(s,-34,-10,1.0,5); muro(s,72,170); chao(s,170)
    fumaca(s,440,40,t); churrasqueira(s,392,44,t)
    quadro(s,8,82,92,70); mesa(s,4,146); palco(s,104,176,258)
    tx,ty,ry=tv(s,168,24,176,99,16,t,176); led(s,tx,ry,176,t); caixa(s,340,116,t) if 0 else None
    s.lampada(tx+88,ty+50,170,(.35,.50,.78),.75); s.lampada(134,120,62,(.62,.56,.42),1.0,86); sombra(s,134,178,24)
    sombra(s,384,196,18); s.cola(churrasqueiro(t),352,110); sombra(s,424,205,16); s.cola(caramelo(t),404,166); 
    varal(s,4,11,t); return s.acende()
def led(s,x,y,w,t):
    s.brilho(x,y,w,10,'#140607')
    for i in range(18): h=[3,6,8,5,7,4][(i*5+t*2)%6]; s.brilho(x+w-60+i*3,y+9-h,2,h,'#5fe08a' if h<6 else '#ffd467' if h<8 else '#ff5a3c')
def palco_(t):
    s=Cena(9); ceu(s,64,(420,30)); casas(s,64); arvore(s,382,-26,1.0,8); muro(s,64,196); chao(s,196)
    palco(s,330,206,152); tx,ty,ry=tv(s,6,10,320,180,19,t,None); led(s,tx,ry,320,t)
    placa(s,346,20,126,46); quadro(s,346,74,126,42); s.lampada(tx+160,ty+90,300,(.30,.46,.74),.8,190); s.lampada(376,160,64,(.62,.56,.42),1.0,84); sombra(s,376,208,24)
    s.rect(415,121,60,73,'#24141a'); s.brilho(416,122,58,71,'#fbf4e2'); s.brilho(440,119,10,4,'#e8c46a')
    isopor(s,14,218); mesa(s,206,213); sombra(s,432,262,16); s.cola(caramelo(t),412,222); varal(s,0,7,t); return s.acende()
def fone(t):
    s=Cena(11); ceu(s,64,(17,20)); casas(s,64); muro(s,64,196); chao(s,196); varal(s,6,9,t); s.lampada(56,70,120,(.7,.6,.4),.8); return s.acende()[0:56,0:110]
def engradado(s,x,y,cor='#c8402f'):
    r=ramp(cor); s.rect(x-1,y-1,38,26,'#24141a'); s.rect(x,y,36,24,cor); s.rect(x,y,36,3,r[2]); s.rect(x,y+21,36,3,r[0])
    for j in range(2):
        for i in range(4): s.rect(x+3+i*8,y+5+j*8,6,6,'#3a1a20'); s.rect(x+3+i*8,y+5+j*8,6,1,r[0])
    for i in range(4): s.rect(x+4+i*8,y-4,4,4,'#6b4a24'); s.rect(x+4+i*8,y-5,4,1,'#ffd467')
def podio(t):
    s=Cena(5); ceu(s,72,(96,24)); casas(s,72); arvore(s,396,-22,1.0,8); muro(s,72,176); chao(s,176); varal(s,2,9,t)
    # faixa de pano amarrada
    for a,b in(((116,30),(0,20)),((364,30),(480,20))):
        for i in range(120): k=i/119; s.brilho(int(a[0]+(b[0]-a[0])*k),int(a[1]+(b[1]-a[1])*k+math.sin(k*3.14)*4),1,1,'#d8c8a4')
    for x in range(116,364): y=int(24+math.sin(x*.05+t*.8)*1.5); s.rect(x,y-1,1,34,'#24141a'); s.rect(x,y,1,32,'#f3ead6'); s.rect(x,y,1,3,'#c8402f'); s.rect(x,y+29,1,3,'#c8402f')
    quadro(s,4,56,108,116); quadro(s,368,56,108,116)
    s.lampada(240,120,150,(.60,.52,.38),1.0,110)
    engradado(s,112,196); engradado(s,120,170,'#d99a22'); engradado(s,336,196,'#3d7fa8')
    for x,y,w in((146,166,62),(276,176,62),(206,150,72)): placa(s,x,y+5,w,240-y); s.rect(x-3,y-1,w+6,7,'#24141a'); s.rect(x-2,y,w+4,5,'#c08a54'); s.rect(x-2,y,w+4,1,'#e0b27a')
    return s.acende()
def salva(fr,nome,cores=240):
    g=np.concatenate(fr,0); P=Image.fromarray(g).quantize(cores,method=Image.MEDIANCUT,kmeans=1,dither=0).convert('RGB')
    f=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','web','src','arte',nome+'.webp'); P.save(f,lossless=True,quality=100,method=6); print(nome,P.size,os.path.getsize(f)//1024,'KB')
CENAS={'palco':palco_,'nota':nota,'podio':podio,'fone':fone}
if __name__=='__main__':
    for alvo in sys.argv[1:] or CENAS: salva([CENAS[alvo](t) for t in range(4)],alvo)
