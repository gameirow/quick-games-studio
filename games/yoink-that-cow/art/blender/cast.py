"""Vertex-painted characters. Run Blender -b --factory-startup --python-exit-code 1
--python art/blender/cast.py -- public/art [kind ...] from the game directory.
Designs follow art/src sheets. Dimensions in metres, +Z faces the player.
"""
import os, sys, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from animal import np, lin, ball, Extras, normals, occlusion, write_glb, OUT

SIDES = [(1,'L'),(-1,'R')]
DARK, CREAM, PINK, WHITE = 0x321f32, 0xffdf98, 0xf46979, 0xfff9ec
def unit(v):
    return v / np.linalg.norm(v)

class Character:
    def __init__(self, body, head, color, belly=CREAM):
        self.body, self.head, self.color, self.belly = body, head, color, belly
        self.bones = {'root':(None,(0,0,0)), 'body':('root',(0,body,0))}
        self.mesh = Extras()

    def add(self, v, f, color, bone, ao=True):
        self.mesh.add(v,f,lin(color) if isinstance(color,int) else color,
                      {bone:1} if isinstance(bone,str) else bone,ao)

    def oval(self, bone, pos, size, color, n=12, steps=8, tilt=0, bottom=None):
        # Ellipsoid with an optional contrasting underside and a soft transition.
        v,f,c = ball((0,0,0),1,(0,-.999,.045) if bottom is None else (0,-.96,.28),
                     [(a,lin(color if bottom is None or a>60 else bottom))
                      for a in np.linspace(.05,179.95,steps+1)],n)
        v *= size
        if tilt:
            t=math.radians(tilt)
            v[:,0:2] = v[:,0:2] @ np.array([[math.cos(t),math.sin(t)],[-math.sin(t),math.cos(t)]])
        self.add(v+pos,f,c,bone)

    def sweep(self, bone, path, color, n=10, underside=None):
        """Each ring is (x,y,z,radius[,width]). Carry a frame along the
        curve. Blend ring weights between pivots so elastic necks stay closed."""
        v,f,c,w=[],[],[],[]
        p=np.array([row[:3] for row in path],float)
        axis=np.eye(3)[np.argmin(abs(unit(p[1]-p[0])))]
        if np.max(abs(p[:,0]-p[0,0]))<.001: axis=np.array([1.,0,0])
        for i,row in enumerate(path):
            d=unit(p[min(i+1,len(p)-1)]-p[max(i-1,0)])
            axis=unit(axis-d*(axis@d))
            up=np.cross(d,axis)
            for k in range(n):
                u=math.tau*k/n
                v.append(p[i]+axis*math.cos(u)*row[-1]+up*math.sin(u)*row[3])
                c.append(lin(underside if underside and math.sin(u)*(1 if d[2]>=0 or d[1]>.8 else -1)<-.48 else color))
                b=bone if isinstance(bone,str) else bone[i]
                w.append({b:1} if isinstance(b,str) else b)
                if i:
                    a=(i-1)*n+k
                    j=(i-1)*n+(k+1)%n
                    f.append((a,j,j+n,a+n))
        for i in range(1,n-1):
            m=len(v)-n
            f.extend([(0,i+1,i),(m,m+i,m+i+1)])
        self.add(v,f,np.array(c),w)

    def neck(self, path):
        # First and last rings are buried inside torso and skull.
        parent='body'
        weights=['body']
        for i,row in enumerate(path[1:-1],1):
            name='neck'+str(i)
            self.bones[name]=(parent,row[:3])
            weights.append({parent:.25,name:.75})
            parent=name
        self.bones['head']=(parent,(0,*self.head))
        weights.append('head')
        self.sweep(weights,path,self.color,16,self.belly)

    def tail(self, path=None, color=None):
        start=(0,self.body,0) if not path else path[0][:3]
        mid=start if not path else path[len(path)//2][:3]
        self.bones['tail1']=('body',start)
        self.bones['tail2']=('tail1',mid)
        if path:
            k=len(path)//2
            weights=['tail1']*k+[{'tail1':.5,'tail2':.5}]+['tail2']*(len(path)-k-1)
            self.sweep(weights,path,color or self.color,12,None if color else self.belly)

    def skull(self, size, eye, iris=0x9d5423, angry=False, color=None, dome=True):
        y,z=self.head
        skin=color or self.color
        if dome: self.oval('head',(0,y,z),size,skin,22,14)
        spacing,dy,r=eye
        for s,N in SIDES:
            # Intersect the actual skull ellipse at the eye line.
            depth=size[2]*math.sqrt(1-(spacing/size[0])**2-(dy/size[1])**2)
            center=np.array([s*spacing,y+dy,z+depth-.16*r])
            for b in ('eye','lid'): self.bones[b+N]=('head',center)
            look=unit(np.array([s*.09,.03,1]))
            rings=[(.01,0x211522),(24,0x211522),(25,iris),(36,iris),(37,DARK),(41,DARK),
                   (42,WHITE),(65,WHITE),(90,WHITE),(120,0xe5ccbb),(158,0xb19d94)]
            v,f,c=ball(center,r,look,[(a,lin(t)) for a,t in rings],16)
            self.add(v,f,c,'eye'+N,False)
            self.oval('eye'+N,center+np.array([-.18,.27,.91])*r,(r*.155,)*3,0xffffff,8,5)
            v,f,c=ball(center,r*1.04,(0,.68,-.73),[(a,lin(t)) for a,t in
                       [(.01,skin),(35,skin),(61,skin),(83,skin),(89,DARK),(91,DARK)]],14)
            self.add(v,f,c,'lid'+N,False)
            # Brows follow the curvature of the skull, including during a yank.
            brow=[]
            for i,t in enumerate([-.81,-.44,0,.47,.8]):
                x=spacing+t*r
                h=dy+r*(1.09-.24*t*t+(.42*t if angry else -.09*t))
                h=min(h,size[1]*.92*math.sqrt(max(.02,1-(x/size[0])**2)))
                a=size[2]*math.sqrt(max(.001,1-(x/size[0])**2-(h/size[1])**2))
                brow.append((s*x,y+h,z+a,r*(.06 if i in (0,4) else .16)))
            self.sweep('head',brow,DARK,7)

    def muzzle(self, width, length, level, height, teeth=0, color=None, chin=None, nose=True):
        y,z=self.head
        h=y+level
        self.bones['jaw']=('head',(0,h,z))
        self.oval('head',(0,h+height*.61,z+length*.54),(width,height,length*.55),color or self.color,18,10)
        self.oval('jaw',(0,h-height*.42,z+length*.51),(width*.95,height*.58,length*.565),chin or self.belly,16)
        # Bridge the mouth corners with a flexible dark throat. The upper rim
        # follows the skull while the lower rim swings with the jaw.
        rings=[(0,h+height*.28,z+length*.45,length*.26,width*.69),
               (0,h,z+length*.45,length*.24,width*.78),
               (0,h-height*.09,z+length*.45,length*.24,width*.73)]
        self.sweep(['head',{'head':.5,'jaw':.5},'jaw'],rings,0x681b32,14)
        self.oval('jaw',(0,h-height*.046,z+length*.56),(width*.897,height*.27,length*.51),0x571833,18)
        self.oval('jaw',(0,h+height*.14,z+length*.72),(width*.59,height*.14,length*.237),PINK,14)
        for s,_ in SIDES:
            if nose:
                self.oval('head',(s*width*.38,h+height*1.10,z+length*.958),
                          (width*.089,height*.21,length*.05),0x542a37,8,5,s*27)
            for i in range(teeth):
                t=(i+.45)/teeth*1.24
                x=s*width*.84*math.sin(t)
                a=z+length*(.54+.47*math.cos(t))
                self.sweep('head',[(x,h+height*.41,a,width*.073),(x,h,a,width*.052),
                                   (x,h-height*(.27 if i%2 else .42),a,.005)],WHITE,7)

    def limbs(self, pair, hip, knee, ankle, foot, color=None, toes=0, boot=None):
        # Each pair shares a continuous mesh across the elbow or knee.
        for s,N in SIDES:
            a,b=pair+N+'1',pair+N+'2'
            def side(q): return (s*q[0],*q[1:])
            self.bones[a]=('body',side(hip[:3]))
            self.bones[b]=(a,side(knee[:3]))
            p,q,r=[np.array(side(t)) for t in (hip,knee,ankle)]
            cap=p.copy(); cap[:3]-=unit(q[:3]-p[:3])*p[3]; cap[3]=.004
            rim=(cap+p)*.5; rim[3]=p[3]*.87
            self.sweep([a,a,a,a,{a:.5,b:.5},b,b],
                       [cap,rim,p,(p+q)*.5,q,(q+r)*.5,r],color or self.color,12)

            fw,fh,fl=foot
            center=r[:3]+[0,0,fl*.28]
            self.oval(b,center,foot,boot or color or self.color)
            for i in range(toes):
                x=(i-(toes-1)/2)*.5
                self.oval(b,center+[fw*x,-fh*.24,fl*(.88-.36*x*x)],
                          (fw*.22,fh*.48,fl*.26),WHITE,7,5)

    def save(self,name):
        mesh=self.mesh
        p,f=np.array(mesh.v),np.array(mesh.f)
        n=normals(p,f)
        ao=occlusion([(p,f)],p,n,.32,.54,.008)
        ao[~np.array(mesh.ao)]=1
        color=np.array(mesh.c)*np.stack([ao,ao**1.25,ao**1.45],1)
        w=np.array([[row.get(bone,0) for bone in self.bones] for row in mesh.w])
        j=np.argsort(-w,axis=1)[:,:4]
        assert np.isfinite(p).all() and np.allclose(w.sum(1),1)
        write_glb(os.path.join(OUT,name+'.glb'),self.bones,dict(pos=p,nor=n,uv=np.zeros((len(p),2)),
                  col=color,joints=j,weights=np.take_along_axis(w,j,1),index=f))
        print('MODEL',name,len(f),'triangles',p.min(0).round(2),p.max(0).round(2))

def babydino():
    a=Character(.86,(1.59,.66),0xb783e0,0xffdb94)
    a.oval('body',(0,.86,0),(.46,.51,.73),a.color,20,12,bottom=a.belly)
    a.neck([(0,.79,.27,.38),(0,1.03,.47,.34),(0,1.29,.57,.28),(0,1.58,.66,.28)])
    a.skull((.46,.44,.43),(.201,.13,.129),0x815042)
    a.muzzle(.407,.57,-.18,.15)
    a.tail([(0,.91,-.39,.33),(0,.88,-.73,.23),(0,.88,-.96,.16),(0,.97,-1.23,.093),(0,1.17,-1.44,.012)])
    for pair,z in [('B',-.38),('F',.38)]:
        a.limbs(pair,(.30,.84,z,.189),(.32,.49,z+.05,.158),(.34,.128,z,.135),(.182,.138,.222),toes=3)
    for i in range(5):
        a.oval('body',(0,1.35-.015*i*i,.28-i*.2),(.059,.127,.1),0x773fa1,9,6)
    for s,_ in SIDES:
        for i,(y,z) in enumerate([(1.11,-.26),(1.18,-.07),(1.09,.1)]):
            x=.46*math.sqrt(1-((y-.86)/.51)**2-(z/.73)**2)
            a.oval('body',(s*(x-.014),y,z),(.027,.049,.045),0x8347b0,8,5)
    a.oval('head',(0,2,.66),(.075,.118,.1),0x773fa1)
    return a


def trike():
    a=Character(1.17,(1.59,1.08),0xe38a39,0xffcf83)
    a.oval('body',(0,1.17,0),(.68,.72,1.11),a.color,22,12,bottom=a.belly)
    a.neck([(0,1.24,.32,.49),(0,1.35,.61,.51),(0,1.46,.86,.46),(0,1.58,1.12,.42)])
    a.skull((.65,.568,.57),(.293,.114,.151),angry=True)
    a.muzzle(.469,.925,-.226,.202,color=0xc7662c)
    a.tail([(0,1.3,-.56,.43),(0,1.18,-.98,.33),(0,.93,-1.34,.19),(0,.78,-1.74,.092),(0,.8,-2,.015)])
    for pair,z in [('B',-.54),('F',.59)]:
        a.limbs(pair,(.42,1.09,z,.315),(.47,.64,z+.1,.237),(.48,.195,z,.215),(.26,.199,.326),toes=3)
    # A scalloped frill, a raised boss around its edge and three ivory horns.
    a.oval('head',(0,1.91,.934),(.91,.855,.24),0xb74a31,24,12)
    a.oval('head',(0,1.91,1.026),(.827,.79,.208),0xf5a435,22,12)
    for i in range(-5,6):
        t=i*.355
        x,y=.83*math.sin(t),.794*math.cos(t)
        a.sweep('head',[(x,1.91+y,.93,.12),(x*1.17,1.91+y*1.17,.92,.01)],CREAM,8)
    for s,_ in SIDES:
        a.sweep('head',[(s*.31,1.87,1.29,.165),(s*.356,2.1,1.51,.138),(s*.413,2.34,1.71,.077),(s*.48,2.66,1.89,.008)],WHITE)
    a.sweep('head',[(0,1.59,1.818,.133),(0,1.8,1.86,.091),(0,2,1.97,.008)],WHITE)
    return a

def longneck():
    a=Character(1.59,(4.48,1.15),0x589fed,0xffde9d)
    a.oval('body',(0,1.59,0),(.73,.86,1.36),a.color,22,14,bottom=a.belly)
    a.neck([(0,1.56,.56,.67),(0,1.98,.846,.546),(0,2.55,1.04,.367),
            (0,3.2,1.075,.285),(0,3.85,1.09,.26),(0,4.52,1.15,.283)])
    a.skull((.47,.468,.48),(.217,.092,.143),0x39798f)
    a.muzzle(.423,.772,-.191,.148)
    a.tail([(0,1.68,-.65,.574),(0,1.48,-1.2,.414),(0,.99,-1.8,.287),
            (0,.701,-2.36,.172),(0,.6,-2.92,.082),(0,.65,-3.33,.012)])
    for pair,z in [('B',-.69),('F',.74)]:
        a.limbs(pair,(.494,1.48,z,.363),(.554,.815,z+.045,.245),(.546,.235,z,.219),(.294,.24,.373),toes=3)
    for s,_ in SIDES:
        for i in range(6):
            z=-.87+i*.31
            y=2.12+.077*(i%2)
            x=.73*math.sqrt(1-((y-1.59)/.86)**2-(z/1.36)**2)
            a.oval('body',(s*(x-.027),y,z),(.066,.099,.123),0x3569be,9,6)
    return a

def trex():
    a=Character(1.63,(2.75,1.22),0xcc4934,0xffca82)
    a.oval('body',(0,1.63,0),(.76,.843,1.18),a.color,20,12,bottom=a.belly)
    a.neck([(0,1.59,.18,.59),(0,1.96,.594,.634),(0,2.4,.858,.512),(0,2.75,1.23,.516)])
    a.skull((.745,.724,.745),(.345,.178,.189),0xf89c28,True)
    a.muzzle(.666,1.32,-.324,.286,6)
    a.tail([(0,1.78,-.56,.569),(0,1.63,-1.22,.418),(0,1.64,-1.96,.259),
            (0,1.76,-2.55,.136),(0,1.702,-3.28,.01)])
    a.limbs('B',(.59,1.67,-.23,.467),(.749,.944,.162,.322),(.747,.21,-.087,.208),(.366,.22,.52),toes=3)
    a.limbs('F',(.48,1.97,.75,.168),(.561,1.608,1.017,.11),(.56,1.64,1.38,.074),(.105,.108,.166),toes=2)
    for i in range(6):
        z=.45-.283*i
        y=1.63+.843*math.sqrt(1-(z/1.18)**2)
        a.oval('body',(0,y-.093,z),(.42,.14,.088),0x942d31,10,6)
    return a




def pigeon():
    a=Character(.74,(1.337,.316),0x637292,0x8292ae)
    a.oval('body',(0,.74,-.03),(.394,.496,.553),a.color,18,12,bottom=a.belly)
    a.neck([(0,.71,.13,.354),(0,.93,.236,.297),(0,1.14,.287,.205),(0,1.36,.316,.183)])
    a.oval('neck1',(0,1.011,.24),(.28,.225,.312),0x38656d)
    a.skull((.279,.269,.268),(.135,.045,.086),0xf78e21)
    a.muzzle(.109,.455,-.078,.065,color=0x524458,chin=0x74667d,nose=False)
    a.oval('head',(0,1.327,.621),(.087,.049,.093),0xcac7cf)
    a.tail([(0,.68,-.286,.127,.225),(0,.619,-.57,.108,.223),(0,.55,-.89,.062,.208),(0,.531,-1.043,.025,.166)],0x394360)
    a.limbs('B',(.138,.436,0,.079),(.15,.239,-.064,.042),(.159,.047,.03,.032),(.078,.046,.138),0xcb6871)
    for s,N in SIDES:
        b='wing'+N
        a.bones[b]=('body',(s*.306,.946,.1))
        a.sweep(b,[(s*.31,.825,.296,.078,.045),(s*.342,.79,.153,.237,.094),
                   (s*.367,.73,-.135,.268,.096),(s*.336,.701,-.431,.14,.071),
                   (s*.221,.63,-.83,.012,.018)],0x8292ac,14)
        for i in range(3):
            a.sweep(b,[(s*.398,.753-i*.08,-.067,.095,.044),
                       (s*.391,.733-i*.062,-.36,.083,.05),
                       (s*.257,.618-i*.04,-.78+i*.08,.013,.017)],0x394263 if i!=1 else a.color,9)
            x=(i-1)*.106
            a.sweep('B'+N+'2',[(s*.159,.043,.09,.028),(s*.159+x,.03,.214-abs(x)*.5,.018)],0xe1807a,7)
    return a

def keeper():
    skin,khaki,brim,boot=0xe8a077,0xd1ae68,0x93542b,0x693a27
    a=Character(1.225,(2.096,.105),khaki,khaki)
    a.oval('body',(0,1.281,0),(.497,.578,.398),khaki,20,12)
    a.oval('body',(0,.934,0),(.452,.248,.353),0x7d492c,18)
    a.sweep('body',[(0,1.003,0,.37,.467),(0,1.107,0,.38,.483)],boot,20)
    a.oval('body',(0,1.054,.369),(.113,.066,.025),0xffbd3a)
    a.neck([(0,1.511,0,.198),(0,1.722,.053,.219),(0,1.864,.073,.193),(0,2.1,.105,.209)])
    a.skull((.365,.402,.36),(.142,.046,.094),angry=True,color=skin)
    a.muzzle(.219,.36,-.146,.083,color=skin,chin=skin,nose=False)
    a.oval('head',(0,2.071,.473),(.102,.084,.093),0xdc7858)
    a.oval('head',(0,2.401,.061),(.532,.051,.502),brim,22)
    a.oval('head',(0,2.449,.061),(.395,.247,.397),khaki,20)
    a.sweep('head',[(0,2.43,.061,.414),(0,2.506,.061,.394)],boot,22)
    a.oval('head',(0,2.47,.461),(.061,.067,.017),0xffcb43)
    a.limbs('B',(.222,.96,0,.192),(.225,.576,.035,.146),(.221,.137,0,.122),(.175,.145,.253),skin,boot=boot)
    a.limbs('F',(.404,1.595,.015,.153),(.579,1.29,.073,.118),(.598,.927,.132,.093),(.128,.159,.124),skin)
    for s,N in SIDES:
        a.oval('head',(s*.353,2.058,.096),(.073,.123,.078),skin)
        a.oval('head',(s*.117,1.999,.45),(.156,.063,.071),0x753118,14,8,-s*18)
        a.oval('F'+N+'1',(s*.472,1.519,.042),(.195,.227,.205),khaki,12,8,s*26)
        a.oval('B'+N+'1',(s*.226,.817,.009),(.211,.224,.205),0x814c2e)
        a.oval('B'+N+'2',(s*.221,.264,.015),(.154,.169,.151),boot)
        a.oval('body',(s*.203,1.435,.334),(.116,.115,.029),0xb48b47)
        a.sweep('body',[(s*.19,1.745,.244,.017),(s*.099,1.6,.33,.017),(0,1.434,.4,.017)],0x99302d,7)
    a.oval('body',(0,1.393,.408),(.054,.078,.032),0x435569)
    a.tail()
    return a

def monkey():
    fur,tan=0x90472b,0xffbb86
    a=Character(.87,(1.428,.122),fur,tan)
    a.oval('body',(0,.876,0),(.271,.414,.252),fur,18,12)
    a.oval('body',(0,.88,.107),(.212,.328,.178),tan,16,10)
    a.neck([(0,1.005,0,.174),(0,1.127,.053,.172),(0,1.236,.079,.161),(0,1.44,.122,.161)])
    a.skull((.364,.363,.346),(.146,.051,.106),color=tan)
    a.oval('head',(0,1.463,.051),(.394,.367,.346),fur,22,14)
    a.muzzle(.235,.441,-.124,.087,color=tan,chin=tan)
    a.limbs('F',(.211,1.093,.022,.092),(.352,.802,.074,.073),(.444,.426,.171,.061),(.087,.108,.071),boot=tan)
    a.limbs('B',(.174,.652,-.059,.138),(.248,.397,.05,.101),(.24,.079,-.069,.072),(.11,.076,.166),boot=tan)
    for s,N in SIDES:
        b='ear'+N
        a.bones[b]=('head',(s*.301,1.44,.073))
        a.oval(b,(s*.398,1.449,.061),(.148,.185,.09),fur,14,10,-s*22)
        a.oval(b,(s*.422,1.449,.089),(.108,.131,.078),0xf88f72,12,8,-s*22)
        a.oval('F'+N+'2',(s*.386,.449,.201),(.04,.06,.044),tan)
        for i in range(3):
            a.oval('F'+N+'2',(s*(.402+.042*i),.353,.22),(.025,.073,.031),tan,7,5)
            a.oval('B'+N+'2',(s*(.183+.06*i),.049,.127),(.038,.044,.069),tan,7,5)
    for i in range(3):
        x=(i-1)*.076
        a.sweep('head',[(x,1.76,.077,.073),(x+.018,1.828,.065,.044),(x+.07,1.893-abs(x)*.57,.026,.004)],fur,8)
    curl=[(0,.752,-.128,.061),(0,.68,-.348,.058),(0,.69,-.558,.054),
            (0,.861,-.746,.05),(0,1.165,-.762,.049),(0,1.368,-.678,.049),
            (0,1.425,-.527,.047),(0,1.34,-.424,.043),(0,1.239,-.453,.036),(0,1.228,-.527,.017)]
    for _ in range(2):
        curl=[curl[0]]+[tuple(np.array(u)*t+np.array(v)*(1-t)) for u,v in zip(curl,curl[1:]) for t in (.75,.25)]+[curl[-1]]
    a.tail(curl,fur)
    return a




def toad():
    a=Character(.534,(.939,.231),0x92ad43,0xffdc91)
    a.oval('body',(0,.534,-.097),(.562,.491,.553),a.color,20,12,bottom=a.belly)
    a.neck([(0,.518,.057,.414),(0,.66,.144,.423),(0,.799,.188,.37),(0,.947,.232,.36)])
    a.skull((.536,.366,.408),(.265,.147,.14),0xe89818)
    a.muzzle(.532,.488,-.095,.108)
    a.tail()
    a.limbs('B',(.416,.542,-.21,.222),(.609,.277,.01,.183),(.64,.102,-.357,.084),(.196,.102,.235))
    a.limbs('F',(.382,.622,.234,.138),(.51,.349,.32,.115),(.412,.058,.54,.071),(.118,.06,.105))
    for s,N in SIDES:
        for i in range(-1,2):
            x=s*(.412+.128*i)
            a.sweep('F'+N+'2',[(s*.412,.061,.55,.045),(x,.034,.711-i*i*.04,.025)],a.color,7)
            a.oval('F'+N+'2',(x,.034,.711-i*i*.04),(.042,.029,.045),0xb2c85b,8,5)
        for i in range(3):
            a.oval('body',(s*(.22+.087*i),.934-i*.039,-.294),(.079,.075,.08),0x638433,8,6)
    return a

def gator():
    a=Character(.629,(.952,1.04),0x609341,0xf4d484)
    a.oval('body',(0,.629,0),(.585,.463,1.242),a.color,22,12,bottom=a.belly)
    a.neck([(0,.662,.52,.386),(0,.758,.721,.381),(0,.843,.931,.345),(0,.953,1.049,.341)])
    a.skull((.494,.458,.49),(.232,.196,.129),0xef9f23)
    a.muzzle(.459,1.227,-.086,.164,7)
    a.tail([(0,.737,-.727,.415),(0,.551,-1.207,.336),(0,.415,-1.651,.233),
            (0,.319,-2.16,.155),(0,.262,-2.54,.114),(0,.31,-3,.018)])
    for pair,z in [('B',-.69),('F',.607)]:
        a.limbs(pair,(.469,.629,z,.205),(.634,.367,z-.164,.156),(.653,.103,z+.027,.114),(.183,.108,.226),toes=3)
    for i in range(7):
        z=.642-i*.226
        for s,_ in SIDES:
            y=.629+.463*math.sqrt(1-(z/1.242)**2-.11)
            a.sweep('body',[(s*.181,y-.048,z,.095),(s*.181,y+.033,z,.08),(s*.181,y+.109,z-.084,.01)],0x36592d,8)
    return a

def bat():
    a=Character(.691,(1.104,.097),0xcb6632,0xffbf72)
    a.oval('body',(0,.691,0),(.286,.362,.246),a.color,18,12,bottom=a.belly)
    a.neck([(0,.76,0,.187),(0,.86,.04,.173),(0,.973,.068,.183),(0,1.117,.097,.192)])
    a.skull((.341,.312,.312),(.144,.049,.097),0x754123)
    a.muzzle(.177,.364,-.115,.071,2,nose=False)
    a.oval('head',(0,1.045,.466),(.074,.042,.044),0xae4444)
    a.limbs('B',(.12,.474,0,.05),(.14,.326,.032,.04),(.133,.214,-.036,.027),(.046,.08,.063),0x75372a)
    a.tail()
    for s,N in SIDES:
        b='ear'+N
        a.bones[b]=('head',(s*.215,1.259,.054))
        for dz,r,col in [(0,.143,a.color),(.056,.097,0xf59075)]:
            a.sweep(b,[(s*.22,1.224,.035+dz,r*.7),(s*.329,1.413,.027+dz,r),
                       (s*.411,1.599,.015+dz,r*.623),(s*.476,1.762,.014+dz*.17,.009)],col,12)
        b='wing'+N
        root=(s*.196,.84,.019)
        a.bones[b]=('body',root)
        wrist=(s*.653,1.094,-.01)
        a.sweep(b,[(*root,.061),(s*.433,.872,-.014,.046),(*wrist,.037)],0x873828,9)
        tips=[root,(s*.201,.525,.014),(s*.52,.378,-.037),(s*.831,.49,-.091),
              (s*1.107,.606,-.108),(s*1.296,.759,-.11)]
        for i,(l,r) in enumerate(zip(tips,tips[1:])):
            rim=[np.array(l)*(1-t)+np.array(r)*t+[0,math.sin(t*math.pi)*(.099 if i else 0),-.023*math.sin(t*math.pi)] for t in np.linspace(0,1,7)]
            v=[wrist,*rim]
            f=[(0,j,j+1) for j in range(1,len(rim))]
            # Separate reverse side so the normals on both surfaces stay valid.
            a.add(v,f,0xf09262,b)
            a.add(v,[q[::-1] for q in f],0xf09262,b)
            a.sweep(b,[(*wrist,.024),(*r,.013)],0x8c412f,7)
    return a

def ghost():
    a=Character(.941,(1.646,.024),0xe3fff9,0xc0efe8)
    a.bones['neck1']=('body',(0,1.08,0))
    a.bones['neck2']=('neck1',(0,1.35,0))
    a.bones['head']=('neck2',(0,*a.head))
    a.skull((.524,.539,.524),(.205,.09,.133),0x33637c,dome=False)
    a.bones['jaw']=('head',(0,1.507,.54))
    a.oval('jaw',(0,1.507,.54),(.106,.044,.038),0x374460)
    a.tail()
    # Scalloped double-sided hem, with the top ring skinned to the skull.
    v,f,c,w=[],[],[],[]
    n=48
    rings=[
        (.245,.722,.092,0x68c8cd,'body'),(.302,.729,.087,0xa0e6e5,'body'),
        (.67,.653,.062,a.color,'body'),(1.05,.575,.025,a.color,'body'),
        (1.29,.536,.005,a.color,'neck1'),(1.39,.53,0,a.color,'neck2'),
        (1.491,.524,0,a.color,'head'),(1.646,.524,0,a.color,'head')]
    for t in np.linspace(.16,math.pi/2,10):
        rings.append((1.646+.539*math.sin(t),.524*math.cos(t),0,a.color,'head'))
    for i,(y,r,amplitude,color,bone) in enumerate(rings):
        for j in range(n):
            t=math.tau*j/n
            d=r+amplitude*math.cos(8*t)
            v.append((d*math.sin(t),y+amplitude*.72*math.sin(8*t),d*math.cos(t)+.024))
            c.append(lin(color))
            w.append({bone:1})
            if i:
                l=(i-1)*n+j
                q=(i-1)*n+(j+1)%n
                f.append((l,q,q+n,l+n))
    a.add(v,f,np.array(c),w)
    a.add(v[:3*n],[q[::-1] for q in f[:2*n]],0x64b7c8,w[:3*n])
    for s,N in SIDES:
        b='wing'+N
        a.bones[b]=('body',(s*.41,1.177,0))
        a.sweep(b,[(s*.378,1.19,0,.158),(s*.618,1.048,.022,.149),
                   (s*.834,.907,.054,.14),(s*.963,.788,.099,.085),(s*.99,.736,.117,.008)],a.color,12)
        a.oval(b,(s*.787,.844,.129),(.081,.126,.069),a.color,10,7,s*28)
    return a




def striped(a,bone,center,size,axis,frequency):
    # Dark bands wrap all the way around each cross-section, with a shallower
    # curve over the belly. Extra rings make the stripe edges crisp.
    v,f,c=[],[],[]
    n=22
    for i in range(frequency):
        for u in (0,.43,.45,.98):
            angle=.012+(math.pi-.024)*(i+u)/frequency
            for j in range(n):
                t=math.tau*j/n
                beta=angle+(.126*math.sin(2*t)+.06*math.cos(3*t))*math.sin(angle)
                x,y,z=math.sin(beta)*math.cos(t),math.sin(beta)*math.sin(t),math.cos(beta)
                v.append(np.array(center)+np.array((x,y,z) if axis=='z' else (x,z,-y))*size)
                # Break the bands on the breast and belly.
                edge = .71 + .21 * y
                stripe = (z < edge and y > -.69 if axis=='z' else y > -.54 and abs(z)<.79) and u < .44
                c.append(lin(0x302937 if stripe else a.color))
                if i or u:
                    k=len(v)-1
                    h=k+1 if j<n-1 else k-n+1
                    f.append((k-n,k,h,h-n))
    a.add(v,f,np.array(c),bone)

def zebra():
    a=Character(1.48,(2.353,.721),0xfff3dd,0xfff3dd)
    dark=0x302937
    striped(a,'body',(0,1.48,0),(.439,.469,.91),'z',10)
    a.neck([(0,1.49,.304,.393),(0,1.715,.422,.329),(0,2.079,.535,.247),(0,2.36,.71,.256)])
    a.skull((.341,.378,.346),(.164,.059,.095),dome=False)
    striped(a,'head',(0,2.353,.721),(.341,.378,.346),'y',8)
    a.muzzle(.274,.643,-.216,.159,color=0x6a5050,chin=0x745654)
    a.tail([(0,1.616,-.763,.054),(0,1.404,-1.03,.047),(0,1.057,-1.118,.039),
            (0,.824,-1.144,.079),(0,.674,-1.197,.01)],dark)
    for pair,z in [('B',-.531),('F',.505)]:
        a.limbs(pair,(.267,1.448,z,.195),(.282,.796,z+.01,.106),(.295,.116,z,.081),(.106,.121,.149),boot=dark)
        for s,N in SIDES:
            for i in range(3):
                y=1.217-i*.139
                r=.177-i*.018
                a.sweep(pair+N+'1',[(s*.272,y,z+.004,r),(s*.272,y-.066,z+.005,r-.009)],dark,12)
    for s,N in SIDES:
        b='ear'+N
        a.bones[b]=('head',(s*.163,2.552,.687))
        a.sweep(b,[(s*.15,2.513,.685,.084),(s*.237,2.775,.706,.114),(s*.339,2.937,.698,.016)],a.color,12)
        a.oval(b,(s*.237,2.77,.779),(.061,.144,.082),0xc28984,10,7,-s*24)
    for i in range(6):
        a.sweep('head',[(0,2.559,.561+.058*i,.067),(.012,2.732,.523+.058*i,.067),
                        (.038,2.839+.05*math.sin(i),.55+.058*i,.009)],dark,9)
    for i in range(5):
        b='neck1' if i<2 else 'neck2'
        a.oval(b,(0,1.763+i*.143,.092+i*.068),(.069,.162,.133),dark,10,7)
    return a

def elephant():
    a=Character(2.032,(2.79,1.28),0x92899c,0xb9a7ad)
    a.oval('body',(0,2.032,0),(.978,1.048,1.483),a.color,22,14,bottom=a.belly)
    a.neck([(0,2.16,.5,.677),(0,2.364,.841,.724),(0,2.587,1.041,.714),(0,2.79,1.28,.678)])
    a.skull((.834,.871,.833),(.361,.112,.187),0x725336)
    a.muzzle(.439,.861,-.459,.107,color=a.color,chin=a.color,nose=False)
    a.sweep('head',[(0,2.936,1.913,.263),(0,2.708,2.15,.244),(0,2.335,2.334,.206),
                    (0,1.916,2.398,.178),(0,1.581,2.512,.144),(0,1.405,2.701,.13),
                    (0,1.418,2.897,.118),(0,1.587,3.012,.148)],a.color,16)
    a.oval('head',(0,1.589,3.012),(.108,.047,.09),0x564762)
    for s,N in SIDES:
        b='ear'+N
        a.bones[b]=('head',(s*.543,2.866,1.26))
        a.oval(b,(s*.937,2.825,1.174),(.627,.821,.205),a.color,18,12,-s*23)
        a.oval(b,(s*1.029,2.839,1.239),(.482,.666,.169),0xd98f99,18,12,-s*23)
        a.sweep('head',[(s*.339,2.531,1.801,.123),(s*.415,2.27,2.042,.118),
                       (s*.552,2.19,2.344,.083),(s*.627,2.294,2.622,.01)],WHITE,12)
    a.tail([(0,2.223,-1.254,.075),(0,1.858,-1.574,.047),(0,1.271,-1.638,.044),(0,.893,-1.761,.086),(0,.684,-1.722,.013)])
    for pair,z in [('B',-.804),('F',.721)]:
        a.limbs(pair,(.581,1.926,z,.402),(.623,1.11,z,.314),(.634,.21,z,.296),(.346,.219,.402),toes=3)
    return a

def lion():
    a=Character(1.17,(1.857,.896),0xe48331,0xffca88)
    mane=0x863121
    a.oval('body',(0,1.17,0),(.461,.494,.896),a.color,20,12,bottom=a.belly)
    a.neck([(0,1.204,.238,.37),(0,1.426,.501,.406),(0,1.718,.722,.427),(0,1.83,.87,.39)])
    a.oval('head',(0,1.792,.681),(.717,.862,.605),mane,22,14)
    for i in range(15):
        t=i*math.tau/15
        a.oval('head',(.57*math.sin(t),1.812+.692*math.cos(t),.714),(.183,.224,.326),
               [0xa33f1e,0x973623,0x802d1f][i%3],10,7,-math.degrees(t))
    a.skull((.54,.56,.575),(.23,.092,.127),0xb26229,True)
    a.muzzle(.363,.702,-.219,.144,2,color=a.belly)
    for s,N in SIDES:
        b='ear'+N
        a.bones[b]=('head',(s*.346,2.15,.921))
        a.oval(b,(s*.451,2.257,.967),(.159,.174,.098),a.color)
        a.oval(b,(s*.451,2.257,1.006),(.103,.111,.084),0x963c2b)
        a.oval('head',(s*.137,1.734,1.501),(.179,.145,.159),a.belly)
    a.oval('head',(0,1.819,1.611),(.135,.083,.086),DARK)
    for pair,z in [('B',-.492),('F',.513)]:
        a.limbs(pair,(.281,1.178,z,.216),(.307,.68,z-.078,.159),(.341,.14,z,.132),(.171,.15,.235),toes=3)
    a.tail([(0,1.347,-.701,.061),(0,1.361,-1.047,.048),(0,1.177,-1.247,.044),(0,.939,-1.341,.043),(0,.827,-1.534,.038)])
    a.oval('tail2',(0,.829,-1.537),(.094,.099,.149),mane)
    return a

def ostrich():
    a=Character(1.63,(2.914,.493),0xdea18d,0xf5c1a8)
    a.oval('body',(0,1.63,0),(.554,.498,.736),0x343043,20,12)
    a.neck([(0,1.77,.285,.221),(0,2.015,.412,.169),(0,2.316,.477,.12),
            (0,2.618,.478,.11),(0,2.934,.493,.148)])
    a.skull((.28,.248,.291),(.121,.057,.091))
    a.muzzle(.197,.489,-.071,.064,color=0xe48655,chin=0xf6a863,nose=False)
    a.limbs('B',(.226,1.473,-.075,.114),(.245,.832,-.182,.063),(.251,.058,-.104,.041),(.088,.063,.17))
    for s,N in SIDES:
        b='wing'+N
        a.bones[b]=('body',(s*.372,1.813,.204))
        a.oval(b,(s*.452,1.631,-.02),(.158,.331,.546),0x474359,16,10)
        for i in range(3):
            a.oval(b,(s*(.49-.012*i),1.572-i*.064,-.356+i*.099),(.086,.08,.223),WHITE,10,6)
            a.sweep('B'+N+'2',[(s*.251,.051,-.052,.041),(s*.251+.114*(i-1),.033,.207-.092*abs(i-1),.016)],a.color,7)
    a.tail([(0,1.782,-.381,.119),(0,1.821,-.716,.137),(0,1.902,-.87,.158),(0,1.945,-1.047,.019)],WHITE)
    for i in range(3):
        a.sweep('head',[((i-1)*.059,3.113,.448,.037),((i-1)*.086,3.228,.387,.01)],0x914f43,8)
    return a


# Export selected characters or the entire cast.
cast = {'babydino': babydino, 'trike': trike, 'longneck': longneck, 'trex': trex, 'pigeon': pigeon, 'keeper': keeper, 'monkey': monkey, 'toad': toad, 'gator': gator, 'bat': bat, 'ghost': ghost, 'zebra': zebra, 'elephant': elephant, 'lion': lion, 'ostrich': ostrich}
for key in sys.argv[sys.argv.index('--')+2:] or cast:
    cast[key]().save(key)
