from motor import *
PELE={'a':'#f0b48c','b':'#d9925f','c':'#b06a40','d':'#80482c','e':'#5c3324'}
def pessoa(nome,pele,cab,estilo,camisa,baixo='#3f5a8a',pose='baixo',tipo='bermuda',larg_=0,alt=0,t=0,nota=None,num=None,listra=None,cor_nome='#fff6e0'):
    """de costas; t = quadro 0..3"""
    s=Spr(56,84); S=PELE[pele]; cx=28; pe=82; o=-alt; W=10.5+larg_
    b=[0,-1,-2,-1][t%4] if pose in('festa','placa','filma') else [0,0,-1,-1][t%4]
    q=lambda y:y+o if y<74 else y; Y=lambda y:q(y)+b
    # pernas
    for k in(-1,1):
        x=cx+k*(W*.46)
        if tipo=='calca': s.part(lambda p:p.limb([(x,q(66)),(x+k*.4,79)],8,7.5),baixo)
        else:
            s.part(lambda p:p.limb([(x,q(68)),(x+k*.3,79)],5.4,4.8),S)
        if tipo=='chinelo' or tipo=='saia': s.part(lambda p:p.ell(x+k*.6,80.2,3.6,2),S); s.px(x-3+k,81,'#2f7fb0' if k else '#fff',7,1)
        else: s.part(lambda p:p.ell(x+k*.8,80,4.3,2.6),'#ece4d4'); s.px(x-3+k,82,'#a03a2c',7,1)
    if tipo=='saia': s.part(lambda p:p.poly((cx-W*.8,Y(58)),(cx+W*.8,Y(58)),(cx+W*1.12,q(73)),(cx-W*1.12,q(73))),baixo); [s.px(cx+i*5,q(66),ramp(baixo)[0],1,7) for i in(-1,0,1)]
    elif tipo!='calca':
        for k in(-1,1): s.part(lambda p:p.poly((cx,Y(58)),(cx+k*W*.92,Y(58)),(cx+k*W*1.0,q(71.5)),(cx+k*1.2,q(71.5))),baixo)
    else: s.part(lambda p:p.rect(cx-W*.86,Y(58),W*1.72,8),baixo)
    # braços atrás
    M=ramp(camisa); ax=W-.5; sw=[0,1.2,0,-1.2][t%4]
    def braco(k,pts,manga=.42):
        s.part(lambda p:p.limb(pts,5.6,4.4),S); n=max(2,int(len(smooth(pts))*manga)); s.part(lambda p:[p.ell(x,y,3.7) for x,y in smooth(pts)[:n]],camisa)
    maos=[]
    def up(k,alto=30,ab=6): h=(cx+k*(ax+ab-1)+sw,Y(alto)); braco(k,[(cx+k*ax,Y(44)),(cx+k*(ax+ab),Y(39)),h]); s.part(lambda p:p.ell(h[0],h[1]-1,2.9),S); maos.append(h)
    def down(k): h=(cx+k*(ax+3.2),Y(61)); braco(k,[(cx+k*ax,Y(44)),(cx+k*(ax+3.6),Y(53)),h]); s.part(lambda p:p.ell(h[0],h[1],2.7),S); maos.append(h)
    if pose=='baixo': down(-1); down(1)
    if pose=='festa': up(-1); up(1,28,7)
    if pose in('placa','filma'): down(-1); up(1,31,5)
    if pose in('copo','espeto'):
        down(-1); h=(cx+ax+6,Y(45)); braco(1,[(cx+ax,Y(44)),(cx+ax+5,Y(54)),h]); s.part(lambda p:p.ell(h[0],h[1],2.8),S); maos.append(h)
    if pose=='palma':
        for k in(-1,1): braco(k,[(cx+k*ax,Y(44)),(cx+k*(ax+5+sw*k*.5),Y(50)),(cx+k*(ax-1),Y(47))])
    # tronco
    tr=s.part(lambda p:(p.poly((cx-W+1.5,Y(41.5)),(cx+W-1.5,Y(41.5)),(cx+W,Y(45)),(cx+W*.9,Y(62)),(cx-W*.9,Y(62)),(cx-W,Y(45))),p.ell(cx-W+3,Y(44),3),p.ell(cx+W-3,Y(44),3)),camisa,dk=3)
    if listra:
        yy=np.arange(s.h)[:,None]*np.ones(s.w)[None]; m=tr&((yy-int(Y(42)))%6<2)&(yy>Y(55)); s.c[m]=ramp(listra)[1]
    s.part(lambda p:p.rect(cx-2.7,Y(37),5.4,5.4),S,luz=False)
    s.px(cx-4,Y(41.5),M[0],8,1)
    if nome: texto(s,nome,cx,int(Y(47+(4 if estilo in('longo','trancas','cacho') else 0))),cor_nome)
    if num is not None: texto(s,str(num),cx,int(Y(54)),cor_nome)
    # cabeça
    hy=30; 
    for k in(-1,1): s.part(lambda p:p.ell(cx+k*7,Y(hy+1.5),1.7,2.3),S)
    s.part(lambda p:p.ell(cx,Y(hy),7,7.6),S)
    H=ramp(cab)
    def brilho(pts): [s.px(cx+x,Y(hy+y),H[2],w,1) for x,y,w in pts]
    if estilo=='curto': s.part(lambda p:(p.ell(cx,Y(hy-1.5),7.6,7.4),p.rect(cx-6,Y(hy),12,5)),cab); brilho([(-4,-6,4),(-5,-5,2)])
    if estilo=='raspado': s.part(lambda p:p.ell(cx,Y(hy-1.8),7.1,6.4),cab,ol=False); s.px(cx-5,Y(hy+4),H[1],11,1)
    if estilo=='careca': s.part(lambda p:(p.ell(cx-6,Y(hy+1),2,3.4),p.ell(cx+6,Y(hy+1),2,3.4),p.rect(cx-6,Y(hy+1.5),12,3)),cab); s.px(cx-3,Y(hy-5),'#fff2dc',3,1); s.px(cx-4,Y(hy-4),'#fff2dc',1,1)
    if estilo=='longo': s.part(lambda p:(p.ell(cx,Y(hy-1),8.6,8.4),p.poly((cx-8.6,Y(hy)),(cx+8.6,Y(hy)),(cx+8+sw*.5,Y(hy+12)),(cx+sw*.5,Y(hy+14)),(cx-8+sw*.5,Y(hy+12)))),cab,dk=3); [s.px(cx-5+i*3,Y(hy-3+i%2*2),H[2],1,9) for i in range(2)]; [s.px(cx+i*3,Y(hy+3),H[0],1,9) for i in(0,1)]
    if estilo=='cacho':
        pts=[(math.cos(a)*7.5,math.sin(a)*7-1) for a in np.linspace(0,6.28,10)[:-1]]+[(-7,8),(7,8),(-3,10),(3,10)]
        s.part(lambda p:[p.ell(cx+x,Y(hy+y),4.4) for x,y in pts]+[p.ell(cx,Y(hy),7.5)],cab); [s.px(cx+x,Y(hy+y),H[2],2,1) for x,y in((-7,-6),(-2,-9),(3,-6),(-5,0),(1,-1),(6,-2),(-7,6),(-1,6),(4,5))]; [s.px(cx+x,Y(hy+y),H[0],2,1) for x,y in((-4,-3),(4,2),(-2,3),(7,3),(-5,9),(2,9))]
    if estilo=='black':
        s.part(lambda p:(p.ell(cx,Y(hy-3),12.4,11.6),p.ell(cx-8,Y(hy+2),5),p.ell(cx+8,Y(hy+2),5)),cab,dk=3)
        for i in range(26): a=i*2.399; r=1.9*math.sqrt(i); s.px(cx+r*math.cos(a)*1.05,Y(hy-3)+r*math.sin(a),H[2] if math.sin(a)*r<1 else H[0],2 if i%3 else 1,1)
    if estilo=='coque': s.part(lambda p:p.ell(cx,Y(hy-10),4.2,3.8),cab); s.part(lambda p:(p.ell(cx,Y(hy-1.2),7.6,7.6),p.rect(cx-5,Y(hy+1),10,4)),cab); s.px(cx-3,Y(hy-7),'#e2574a',6,1); brilho([(-3,-12,2),(-4,-5,3)])
    if estilo=='rabo': s.part(lambda p:(p.ell(cx,Y(hy-1.2),7.7,7.6),p.rect(cx-5,Y(hy+1),10,4)),cab); s.part(lambda p:p.limb([(cx,Y(hy-3)),(cx+2+sw,Y(hy+6)),(cx+sw*1.6,Y(hy+16))],5.4,2.4),cab); s.px(cx-2,Y(hy-3),'#f2c14a',5,2); brilho([(-4,-6,3)])
    if estilo=='trancas': s.part(lambda p:(p.ell(cx,Y(hy-1.2),7.8,7.6),p.rect(cx-6,Y(hy+1),12,4)),cab); [(s.part(lambda p:p.limb([(cx+x,Y(hy+3)),(cx+x*1.12+sw*.5,Y(hy+13))],2.6,2),cab),s.px(cx+x*1.1-1+sw*.5,Y(hy+12),c,2,2)) for x,c in((-6,'#f2c14a'),(-2,'#e2574a'),(2,'#56b3a0'),(6,'#f2c14a'))]
    if estilo=='bone': s.part(lambda p:p.rect(cx-6,Y(hy),12,5),cab); s.part(lambda p:(p.ell(cx,Y(hy-2),8,7),p.rect(cx-8,Y(hy-3),16,4)),listra or '#d8452f'); s.part(lambda p:p.ell(cx,Y(hy+2.4),6.8,2),listra or '#d8452f',dk=1); s.px(cx,Y(hy-9),'#fff2dc',1,1)
    if estilo=='chapeu': s.part(lambda p:p.rect(cx-6,Y(hy),12,5),cab); s.part(lambda p:p.ell(cx,Y(hy-1.5),14,3.6),'#e0b565'); s.part(lambda p:(p.ell(cx,Y(hy-7),7.4,4.6),p.rect(cx-7.4,Y(hy-7),14.8,5)),'#e0b565'); s.px(cx-7,Y(hy-4),'#a83a2c',15,2); [s.px(cx-6+i*4,Y(hy-9+i%2*2),'#b98638',2,1) for i in range(4)]; [s.px(cx-11+i*5,Y(hy-1),'#b98638',2,1) for i in range(5)]
    # objetos
    h=maos[-1] if maos else (0,0)
    if pose=='placa' and nota is not None:
        px_,py=int(h[0]),int(h[1]); s.part(lambda p:p.rect(px_-1,py-9,2.4,14),'#a8743f'); s.part(lambda p:p.ell(h[0],h[1]-1,2.9),S)
        w=22 if nota==10 else 18; X=px_-w//2+1; s.part(lambda p:p.rect(X,py-26,w,18),'#fbefd2',dk=1); texto(s,str(nota),X+w/2,py-22,'#c4301f',2)
    if pose=='copo': x,y=int(h[0])-2,int(h[1])-9; s.px(x-1,y-1,'#40301c',7,10); s.px(x,y,'#fff6e0',5,3); s.px(x,y+3,'#f0a92c',5,5); s.px(x,y+3,'#ffd467',1,5); s.part(lambda p:p.ell(h[0],h[1],2.8),S)
    if pose=='espeto': x,y=int(h[0]),int(h[1]); s.px(x,y-16,'#c9ced6',1,20); [s.part(lambda p:p.ell(x+.5,y-14+i*4,2.8,2),['#8a3324','#d9a35a','#8a3324'][i]) for i in range(3)]
    if pose=='filma': x,y=int(h[0]),int(h[1]); s.part(lambda p:p.rect(x-4,y-8,9,6),'#2b2b38'); s.px(x-3,y-7,'#7fd4e6',7,4); s.px(x-1,y-5,'#e85a3c',2,2)
    return s
ELENCO=[dict(nome='LEO',pele='a',cab='#5a3420',estilo='curto',camisa='#d99a22',tipo='chinelo',baixo='#355a7c'),
 dict(nome='BIA',pele='d',cab='#33201f',estilo='black',camisa='#2f9384',tipo='saia',baixo='#e8b23c'),
 dict(nome='DUDA',pele='a',cab='#b3482a',estilo='longo',camisa='#7d3f7a',tipo='calca',baixo='#4b6ea0',alt=2),
 dict(nome='TIÃO',pele='c',cab='#2a1c1c',estilo='bone',camisa='#efe3c8',cor_nome='#8a2b1c',larg_=2.5,tipo='bermuda',baixo='#6a4b34',listra='#d8452f',alt=3),
 dict(nome='CIDA',pele='b',cab='#d9d2cc',estilo='coque',camisa='#5673b8',tipo='saia',baixo='#c4513a',alt=-3,larg_=1),
 dict(nome='ZÉ',num=10,pele='b',cab='#3a2618',estilo='chapeu',camisa='#c43d2c',tipo='chinelo',baixo='#e9dfc8',larg_=1.5),
 dict(nome='GUI',pele='e',cab='#241616',estilo='raspado',camisa='#e2703a',tipo='bermuda',baixo='#2f4a44',alt=4),
 dict(nome='MEL',pele='c',cab='#4a2a1c',estilo='cacho',camisa='#f0e2c0',cor_nome='#2f6f64',tipo='calca',baixo='#37618a',alt=-1),
 dict(nome='IVO',pele='a',cab='#8e8580',estilo='careca',camisa='#4f8a48',tipo='bermuda',baixo='#d8c79c',larg_=3.5,alt=-1),
 dict(nome='LIA',pele='e',cab='#2a1a1e',estilo='trancas',camisa='#d9527a',tipo='saia',baixo='#38507e',alt=-1),
 dict(nome='NINA',pele='b',cab='#7a4a26',estilo='rabo',camisa='#3d7fa8',tipo='calca',baixo='#3a3a4c',alt=0)]
def cantora(t=0):
    s=Spr(76,96); S=PELE['c']; b=[0,-1,-1,0][t%4]; sw=[0,1,2,1][t%4]; Y=lambda y:y+b
    J='#3f6fa6'
    s.part(lambda p:p.limb([(43,Y(62)),(47,76),(51,89)],9,10.5),J); s.part(lambda p:p.limb([(33,Y(62)),(31,76),(26,89)],9.5,10.5),J)
    for x,k in((23,-1),(54,1)): s.part(lambda p:p.ell(x,91.5,6,3),'#f2e9d8'); s.px(x-5,94,'#c0392b',11,1)
    # cabelo atrás
    H='#38211f'; h=ramp(H); s.part(lambda p:(p.ell(37,Y(20),18.5,17),p.ell(23,Y(28),8),p.ell(51,Y(28),8)),H,dk=3)
    for i in range(44):
        a=i*2.399; r=2.35*math.sqrt(i)+4; x,y=37+r*math.cos(a)*1.02,Y(20)+r*math.sin(a)*.94; s.px(x,y,h[2] if y<Y(18) else h[0],2,1)
    # braço aberto
    s.part(lambda p:p.limb([(27,Y(45)),(15,Y(42)),(8-sw*.5,Y(29-sw))],6.4,4.8),S); hx,hy=8-sw*.5,Y(26-sw)
    s.part(lambda p:(p.ell(hx,hy,3.1),p.limb([(hx-1,hy),(hx-4,hy-4)],2),p.limb([(hx,hy),(hx-1,hy-6)],2),p.limb([(hx+1,hy),(hx+2.4,hy-5.5)],2),p.limb([(hx+1,hy),(hx+5,hy-2)],2)),S,dk=1)
    [s.px(10+i,Y(34-i*2+(-sw//2)),'#f2c14a',4,1) for i in(0,)]
    # tronco: camisa florida amarrada
    C='#e2553a'; m=s.part(lambda p:(p.poly((27,Y(42)),(47,Y(41)),(49,Y(46)),(45,Y(59)),(30,Y(60)),(25,Y(47))),p.ell(28,Y(45),4),p.ell(46,Y(44.5),4)),C,dk=3)
    s.part(lambda p:p.rect(31,Y(58),14,4),S,luz=False); s.part(lambda p:p.rect(30.5,Y(61),15.5,4),J); s.px(31,Y(62),'#8a5a30',15,2); s.px(37,Y(62),'#f2c14a',3,2)
    for x,y in((30,48),(42,46),(35,53),(43,54),(28,54)):
        if m[int(Y(y)),x]: [s.px(x+i,Y(y+j),'#ffd467') for i,j in((-1,0),(1,0),(0,-1),(0,1))]; s.px(x,Y(y),'#fff6e0')
    s.part(lambda p:p.poly((34,Y(41)),(42,Y(41)),(38,Y(48))),S,ol=False,luz=False); s.part(lambda p:(p.ell(36,Y(58.5),2.4,1.8),p.ell(40.5,Y(58.5),2.4,1.8)),C)
    # pescoço e rosto
    s.part(lambda p:p.rect(34.5,Y(36),7,7),ramp(S)[:1]*3+[ramp(S)[3]],luz=False)
    s.part(lambda p:(p.ell(38,Y(25),9.4,10.2),p.ell(38,Y(31),7,6)),S)
    s.part(lambda p:p.poly((28,Y(24)),(29,Y(14)),(38,Y(12)),(47,Y(14)),(48,Y(24)),(45,Y(18)),(38,Y(17.5)),(31,Y(18.5))),H,ol=False,luz=False)
    K='#1f1016'
    for x in(31,41): s.px(x,Y(23),K,5,1); s.px(x-1 if x<36 else x+5,Y(22),K,1,1); s.px(x+1,Y(24),K,3,1); s.px(x+(0 if x<36 else 0),Y(19),K,5,1)
    s.px(37,Y(26),ramp(S)[0],3,1); s.px(38,Y(25),ramp(S)[2],1,1); s.px(30,Y(27),'#cf6c4c',3,2); s.px(44,Y(27),'#cf6c4c',3,2)
    s.part(lambda p:p.ell(37.5,Y(32),4,3.6),'#5e1622',luz=False,dk=0); s.px(35,Y(29),'#fff6e0',5,1); s.px(36,Y(34),'#e0596a',4,1)
    for x in(27,48): s.px(x,Y(30),'#ffd467',2,3); s.px(x,Y(30),'#fff6e0',1,1)
    # flor no cabelo
    [s.part(lambda p:p.ell(51+3*math.cos(a),Y(13)+3*math.sin(a),2.4),'#ffd467',dk=1) for a in np.linspace(0,6.28,6)[:-1]]; s.px(50,Y(12),'#e2553a',3,3)
    # braço do microfone
    s.part(lambda p:p.limb([(47,Y(45)),(57,Y(50)),(50,Y(39))],6.4,5),S); s.part(lambda p:p.limb([(47,Y(45)),(51,Y(47.5))],7.6,7),C)
    s.part(lambda p:p.limb([(50,Y(40)),(44,Y(34.5))],3.4),'#3a3a48'); s.part(lambda p:p.ell(42.6,Y(33),3.3),'#c3c9d6'); s.px(41,Y(31),'#ffffff',2,1); s.px(42,Y(34),'#7a8496',3,1)
    s.part(lambda p:p.ell(50,Y(39.5),3.3),S); s.px(48,Y(39),ramp(S)[3],3,1); s.px(48,Y(41),ramp(S)[0],3,1)
    return s
def churrasqueiro(t=0):
    s=Spr(60,92); S=PELE['a']; b=[0,0,-1,-1][t%4]; Y=lambda y:y+b
    for x in(24,36): s.part(lambda p:p.limb([(x,68),(x,85)],8.5,8),'#46506a'); s.part(lambda p:p.ell(x,87,5,2.8),'#5a3a2a')
    s.part(lambda p:p.limb([(18,Y(43)),(9,Y(52)),(13,Y(60))],7,5.4),S); s.part(lambda p:p.limb([(18,Y(43)),(13,Y(48))],8,7.4),'#4c7f86')
    s.part(lambda p:(p.ell(30,Y(56),15.5,14.5),p.poly((17,Y(40)),(43,Y(40)),(45,Y(56)),(15,Y(56)))),'#4c7f86',dk=3)
    s.part(lambda p:(p.poly((23,Y(43)),(37,Y(43)),(44,Y(54)),(43,Y(72)),(17,Y(72)),(16,Y(54)))),'#f3ead6',dk=3); s.px(22,Y(38),'#d8c8a4',2,6); s.px(36,Y(38),'#d8c8a4',2,6)
    texto(s,'BRASA',30,int(Y(56)),'#b8372a')
    s.part(lambda p:(p.ell(30,Y(27),9.6,10),p.ell(30,Y(32),8.6,6.6)),S); [s.part(lambda p:p.ell(x,Y(28),2,2.8),S) for x in(20.5,39.5)]
    B='#5b3826'; s.part(lambda p:(p.poly((21,Y(29)),(39,Y(29)),(38.5,Y(37)),(30,Y(42)),(21.5,Y(37)))),B); s.part(lambda p:p.poly((25,Y(29.5)),(35,Y(29.5)),(33,Y(27)),(27,Y(27))),S,ol=False,luz=False,dk=0)
    s.px(25,Y(31),ramp(B)[2],10,1); s.px(27,Y(34),'#fff6e0',7,2); s.px(28,Y(36),'#8a2b30',5,1)
    for x in(25,33): s.px(x,Y(23),'#1f1016',2,3); s.px(x,Y(23),'#fff',1,1); s.px(x-1,Y(20),B,4,1)
    s.px(29,Y(26),ramp(S)[0],3,2); s.px(22,Y(27),'#e58a6a',3,2); s.px(36,Y(27),'#e58a6a',3,2)
    s.part(lambda p:(p.ell(30,Y(18),10.4,6.5),p.rect(19.6,Y(17),20.8,3)),'#c8402f'); s.part(lambda p:p.ell(30,Y(20.5),12,2),'#a83325'); s.px(27,Y(14),'#fff6e0',6,3)
    s.part(lambda p:p.limb([(42,Y(43)),(51,Y(50)),(52,Y(39))],7,5.4),S); s.part(lambda p:p.limb([(42,Y(43)),(47,Y(47))],8,7.4),'#4c7f86'); s.part(lambda p:p.ell(52,Y(38),3.4),S)
    s.px(52,Y(14),'#c9ced6',1,30); s.part(lambda p:p.ell(52.5,Y(28),5,4),'#8c3222'); s.part(lambda p:p.ell(52.5,Y(20),4.6,3.6),'#8c3222'); [s.px(49,Y(y),'#f3dba6',7,1) for y in(25,17)]
    return s
def caramelo(t=0):
    s=Spr(46,42); C='#cf8a3f'; w=[0,2,4,2][t%4]
    s.part(lambda p:p.limb([(34,34),(40,30),(41-w*.4,23-w*.3)],4,2.4),C)
    s.part(lambda p:(p.ell(28,31,9,8.4),p.poly((17,20),(26,20),(35,30),(20,37))),C,dk=3); s.part(lambda p:p.ell(31,37,7,3),C)
    s.part(lambda p:p.limb([(18,26),(17,38)],5,4.4),C); s.part(lambda p:p.limb([(23,27),(23,38)],5,4.4),C); [s.px(x,38,'#f3dba6',4,2) for x in(14,20)]
    s.part(lambda p:p.ell(19,27,3,5),'#f0cf96',ol=False)
    s.part(lambda p:(p.ell(18,13,7.6,7),p.poly((13,12),(4,10.5),(4,16),(13,19))),C); s.part(lambda p:p.poly((5,13.5),(13,15),(13,19),(6,17)),'#f0cf96',ol=False,luz=False)
    s.part(lambda p:p.poly((20,7),(27,8),(28,19),(22,16)),'#9a5c24'); s.px(3,10,'#26141a',3,2); s.px(13,10,'#26141a',2,3); s.px(13,10,'#fff',1,1); s.px(8,17,'#26141a',5,1); s.px(8,18,'#e0596a',3,3+t%2)
    s.px(17,20,'#3a8f8a',8,2); s.px(17,22,'#f2c14a',2,2)
    return s
if __name__=='__main__':
    P=['copo','festa','filma','espeto','palma','placa','festa','copo','placa','festa','baixo']; im=Image.new('RGBA',(480,200),'#4a5a4c')
    for i,(e,p) in enumerate(zip(ELENCO,P)): a=pessoa(pose=p,nota=[9,10][i%2],t=i%4,**e).img(); im.alpha_composite(a,(i*42-6,2))
    for a,x,y in((cantora(1).img(),10,98),(churrasqueiro().img(),96,102),(caramelo(1).img(),166,152)): im.alpha_composite(a,(x,y))
    for i,p in enumerate(('festa','placa','copo','espeto','filma')): im.alpha_composite(pessoa(pose=p,nota=8,t=1,**ELENCO[(i*3+2)%11]).img(),(220+i*50,112))
    im.convert('RGB').resize((1440,600),0).save('preview/folha.png')
