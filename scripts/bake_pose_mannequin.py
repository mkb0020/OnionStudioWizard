"""BAKES THE 3D MANNEQUIN FOR POSE RIG (src/tools/poseRig.html).

RUN IT AGAIN AFTER REDRAWING THE MANNEQUIN OR SWAPPING THE WOOD:   python scripts/bake_pose_mannequin.py      (NEEDS: pip install pillow numpy scipy)

READS   assets/images/mannequin3d/source/body.png    5 x 1 FRAMES OF 1000 PX (FRONT, FRONT 3/4, SIDE, BACK 3/4, BACK). ONLY FRONT, SIDE AND BACK ARE USED.
                                                     PALE = RAISED CHEST PLATE (READ FROM THE FRONT FRAME). THE OTHER COLORS ARE FOR THE EYE ONLY.
        assets/images/mannequin3d/source/limbs.png   5 x 1: 0 FULL FIGURE (JOINT POSITIONS WERE MEASURED FROM IT), 1 UPPER ARM, 2 FOREARM, 3 THIGH, 4 SHIN
        assets/images/mannequin3d/source/wood.jpg    ANY TEXTURE WITH VERTICAL GRAIN
WRITES  json_files/mannequin3d.json (OUTLINES) + assets/images/mannequin3d/*.jpg, *_bump.png (WRAPPED TEXTURES)

HOW: THE FRONT OUTLINE GIVES EACH PART'S WIDTH, THE SIDE OUTLINE ITS DEPTH. THE TOOL SKINS A STACK OF ROUNDED RINGS OVER THEM.
RIB LINE, ARM SOCKETS AND LEG SOCKETS ARE NUMBERS BELOW (MEASURED FROM body.png), SO UPDATE THEM IF THOSE MOVE. SAME FOR J (LIMB JOINTS)."""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as n
from scipy.interpolate import PchipInterpolator as PI
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', '')
ART = ROOT + 'assets/images/mannequin3d/'
g1=lambda a,s:n.gaussian_filter1d(np.asarray(a,float),s,mode='nearest')
A=np.array(Image.open(ART + 'source/body.png').convert('RGBA'));AL=A[...,3]>127
S=np.array(Image.open(ART + 'source/limbs.png').convert('RGBA'))[...,3]
W=np.array(Image.open(ART + 'source/wood.jpg').convert('RGB')).astype(float)*1.2
W=np.concatenate([W,W[:,::-1]],1);W=np.concatenate([W,W[::-1]],0)          # mirrored, so it repeats without a seam
def wood(u,v):return np.dstack([n.map_coordinates(W[...,c],[v%W.shape[0],u%W.shape[1]],order=1,mode='wrap') for c in range(3)])
def wrap(phi,R,v,off):                                                     # blend the join at the back
  D=2.5;w=(.5*np.clip((np.abs(phi)-(np.pi-.5))/.5,0,1)**2)[...,None];a=wood(phi*R*D+off[0],v*D+off[1]);b=wood((phi-np.sign(phi)*2*np.pi)*R*D+off[0],v*D+off[1]);return a*(1-w)+b*w
def save(a,name,**k): Image.fromarray(a.clip(0,255).round().astype('uint8')).save(ART+name,**k);return 'assets/images/mannequin3d/'+name
def ext(i,y):r=np.where(AL[int(y),1000*i:1000*i+1000])[0];return (r[0]-500,r[-1]-499) if len(r) else None
out={'core':{},'limb':{}}
for name,(a,b,ca,cb,pw,R,off) in {'head':(50,170,50,168,2.1,50,(100,400)),'torso':(187,332,188,325,2.7,64,(900,60)),'hips':(357,461,363,460,2.8,58,(1900,700))}.items():
  ys=np.arange(a,b+1);q=np.clip(ys,ca,cb)
  if name=='head':q=np.clip(ys,50,170)
  f=np.array([ext(0,y) for y in q],float);k=np.array([ext(4,y) for y in q],float);sd=np.array([ext(2,max(y,51)) for y in q],float)
  Xf=g1((f[:,1]-f[:,0])/2,1.5);Xb=g1((k[:,1]-k[:,0])/2,1.5);z0=g1(sd[:,0],1.5);z1=sd[:,1].copy();nose=np.zeros(len(ys))
  if name=='head':
    m=(ys>=118)&(ys<=158);li=np.interp(ys,[118,158],[z1[118-a],z1[158-a]]);nose[m]=np.clip(z1-li,0,None)[m];z1[m]=li[m];nose=g1(nose,1)
  z1=g1(z1,1.5)
  ed=np.minimum(np.arange(len(ys)),np.arange(len(ys))[::-1]);big={'head':7,'torso':6,'hips':2.5}[name];w=np.clip((ed-3)/14,0,1)
  Xf,Xb,z0,z1=[v*(1-w)+g1(v,big)*w for v in(Xf,Xb,z0,z1)]            # smooth out pixel steps, but keep the ends
  if name=='head':
    m0=(z0+z1)/2
    for i,f in((0,.35),(1,.35),(2,.75),(3,.75),(-1,.62),(-2,.62),(-3,.9),(-4,.9)):Xf[i]*=f;Xb[i]*=f;z0[i]=m0[i]+(z0[i]-m0[i])*f;z1[i]=m0[i]+(z1[i]-m0[i])*f
  tw,th=1024,512;phi=((np.arange(tw)+.5)/tw*2-1)*np.pi;Y=a+(np.arange(th)+.5)/th*(b-a);P,YY=np.meshgrid(phi,Y);I=lambda v:np.interp(YY,ys,v)
  s,c=np.sin(P),np.cos(P);bl=.5+.5*c;X=np.sign(s)*np.abs(s)**(2/pw)*(I(Xf)*bl+I(Xb)*(1-bl));zc=(I(z0)+I(z1))/2;Z=zc+np.sign(c)*np.abs(c)**(2/pw)*(I(z1)-I(z0))/2
  alb=wrap(P,R,YY,off);HM=np.zeros(P.shape);hole=np.zeros(P.shape)
  if name=='torso':
    fr=A[:,:1000].astype(int);rows=np.arange(188,284);xl=[]
    for y in rows:
      p=np.where((fr[max(y,190),:,:3].min(-1)>170)&AL[max(y,190),:1000])[0];xl.append((p[-1]-p[0]+1)/2 if len(p) else 0)
    lim=np.interp(YY,rows,g1(xl,1),right=0);plate=((np.abs(X)<lim)&(c>0)&(YY<283)).astype(float)
    rib=(YY>PI(np.array([0,.25,.5,.75,1])*np.pi,[297,307,321,318,314])(np.abs(P))).astype(float)
    hole=(((Z+12.7)/17.5)**2+((YY-219)/25.7)**2<1)&(np.abs(P)>.6)&(np.abs(P)<2.5);hole=hole.astype(float)
    alb2=wrap(P,R,YY,(off[0]+500,off[1]+310))*1.06;pm=n.gaussian_filter(plate,.8)[...,None];alb=alb*(1-pm)+alb2*pm;HM=plate-1.1*rib;alb*=(1-.13*n.gaussian_filter(rib,1))[...,None]
  if name=='hips':
    hole=np.maximum(*[((X-s_*57)**2+(YY-460)**2+Z**2<40**2).astype(float) for s_ in(1,-1)])
  hs=n.gaussian_filter(hole,1.2);H=n.gaussian_filter(HM-2*hole,(1.6,2.4));ao=np.clip(n.gaussian_filter(HM-2*hole,(5,8))-H,0,1)
  alb*=(1-.45*ao)[...,None];alb=alb*(1-.82*hs)[...,None]
  out['core'][name]={'y':ys[::2].tolist(),'xf':Xf[::2].round(2).tolist(),'xb':Xb[::2].round(2).tolist(),'z0':z0[::2].round(2).tolist(),'z1':z1[::2].round(2).tolist(),'nose':nose[::2].round(2).tolist(),'pw':pw,'map':save(alb,name+'.jpg',quality=88),'bump':save((H+3.2)/4.4*255,name+'_bump.png',optimize=True) if name!='head' else None}
J={'upperarm':((80,228.5),(107,355.5)),'forearm':((107,355.5),(137,467.8)),'thigh':((48,444),(53,631.5)),'shin':((53,631.5),(73.5,841))}
for i,(name,(a,b)) in enumerate(J.items(),1):
  f=S[:,1000*i:1000*i+1000]>127;l,c=n.label(f);f=l==1+np.argmax(n.sum(f,l,range(1,c+1)));ys=np.where(f.any(1))[0];e=np.array([[np.where(f[y])[0][0],np.where(f[y])[0][-1]+1] for y in ys],float)
  L=np.hypot(b[0]-a[0],b[1]-a[1]);co=(b[1]-a[1])/L;m=int(len(ys)*.09);r=(e[:,1]-e[:,0])/2*co;cx=500-e.mean(1)   # mirrored: positive = outward
  if name!='thigh':r[:m]=r[m]
  r[-m:]=r[-m-1];r=g1(r,4);cx[:m]=cx[m];cx[-m:]=cx[-m-1];t=(ys-a[1])/(b[1]-a[1]);line=a[0]+(b[0]-a[0])*t;o=(cx-line)*co;o[:m]=o[m];o[-m:]=o[-m-1];o=g1(o,6)
  s=t*L;tw,th=256,512;phi=((np.arange(tw)+.5)/tw*2-1)*np.pi;P,V=np.meshgrid(phi,(np.arange(th)+.5)/th*(s[-1]-s[0]));alb=wrap(P,r.mean(),V,(300*i+77,170*i))
  d=np.minimum(V if name!='thigh' else 99,V[-1,0]-V);alb*=(1-.4*np.exp(-d/6))[...,None]
  st=max(1,len(ys)//40);ix=np.r_[0:len(ys)-1:st,len(ys)-1];out['limb'][name]={'len':round(float(L),2),'s':s[ix].round(2).tolist(),'r':r[ix].round(2).tolist(),'o':o[ix].round(2).tolist(),'map':save(alb,name+'.jpg',quality=86)}
  print(name,'len',round(L,1),'s',s[0].round(1),s[-1].round(1),'r',r.min().round(1),r.max().round(1),'offset',o.min().round(1),o.max().round(1))
P,V=np.meshgrid(((np.arange(256)+.5)/256*2-1)*np.pi,np.arange(128)/128*50);out['ball']=save(wrap(P,18,V,(1200,900))*.93,'ball.jpg',quality=86)
json.dump(out,open(ROOT+'json_files/mannequin3d.json','w'),separators=(',',':'))
print('wrote json_files/mannequin3d.json')
