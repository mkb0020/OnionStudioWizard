"""BAKES THE GIANT CHESS HAND FOR GLITCH LAB (src/js/giantChess.js).

RUN IT AGAIN AFTER REDRAWING THE HAND OR ARM:   python scripts/bake_chess_hand.py      (NEEDS: pip install pillow numpy scipy)

READS   glitchRooms/parts.png       3 x 3 FRAMES OF 1000 PX: 0 UPPER ARM, 1 FOREARM, 2 (SPARE FOREARM), 3 THUMB BASE, 4 PALM, 5 THUMB TIP, 6-8 POINTER FINGER
        glitchRooms/chessHand.png   4 x 3 FRAMES. FRAME 7 (COUNTING FROM 0) IS THE SAME POSE AS THE PARTS, SO ITS PAINTED WRIST BECOMES THE BENDY SLEEVE
WRITES  glitchRooms/chessHandRig.png + json_files/glitchRooms/chess_hand_rig.json

WHAT IT DOES: DROPS STRAY PIXELS, RECOLORS THE SOFT RIMS (NO LIGHT RINGS), FADES THE END OF EACH FINGER PIECE INTO WHAT IT SITS ON, DARKENS COPIES OF THE POINTER
FOR THE OTHER THREE FINGERS, JOINS THE TWO ARM FRAMES INTO ONE LONG ARM, AND BUILDS THE SLEEVE (PALM TO MID FOREARM, OUTLINE SMOOTHED).
THE PARTS HAVE TO STAY WHERE THEY ARE ON THEIR FRAMES. IF THE ARM FRAMES MOVE, UPDATE THE TWO put() CALLS; IF THE JOINTS MOVE, UPDATE REST IN giantChess.js TOO."""
import json, os
import numpy as np
from PIL import Image
from scipy import ndimage as nd
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','src','')
A=ROOT+'assets/images/map/glitchRooms/';made=[]
P=Image.open(A+'parts.png').convert('RGBA')
def g(i):
    a=np.array(P.crop((i%3*1000,i//3*1000,i%3*1000+1000,i//3*1000+1000)));l,n=nd.label(a[...,3]>40);s=nd.sum(np.ones_like(l),l,range(1,n+1));a[~nd.binary_dilation(l==1+int(np.argmax(s)),iterations=2)]=0;return Image.fromarray(a)
def clean(im,r=3): # recolor the soft rim from the paint just inside it, so no light ring shows
    a=np.array(im);core=nd.binary_erosion(a[...,3]>240,iterations=r);ix=nd.distance_transform_edt(~core,return_distances=False,return_indices=True);rgb=a[...,:3][ix[0],ix[1]];rim=~core&(nd.distance_transform_edt(~core)<12);a[rim,:3]=rgb[rim];return Image.fromarray(a)
def edges(a,x):
    q=np.where(a[:,x,3]>128)[0];return (q[0],q[-1]) if len(q) else None
def remap(a,want,x0,x1): # slide each column so its outline meets "want", fully at x0 and not at all at x1
    o=a.copy();from_=np.arange(a.shape[0],dtype=float)
    for x in range(a.shape[1]):
        k=float(np.clip((x1-x)/(x1-x0),0,1));k=k*k*(3-2*k);e=edges(a,x)
        if k<=0 or e is None:continue
        t=want(x)
        if t is None:continue
        T=[e[j]+(t[j]-e[j])*k for j in(0,1)];src=e[0]+(from_-T[0])*(e[1]-e[0])/(T[1]-T[0])
        for c in range(4):o[:,x,c]=np.interp(src,from_,a[:,x,c],left=0,right=0)
    return o
def out(i,name,o=(0,0)):
    b=i.getbbox();b=(max(0,b[0]-3),max(0,b[1]-3),min(i.width,b[2]+3),min(i.height,b[3]+3));made.append((name,i.crop(b),b[0]+o[0],b[1]+o[1]))
for i,n in((3,'th1'),(4,'palm'),(5,'th2'),(6,'ix1'),(7,'ix2'),(8,'ix3')):
    im=clean(g(i))
    J={'th1':((438,698),(306,769)),'th2':((306,769),(187,807)),'ix1':((321,488),(159,598)),'ix2':((159,598),(94,730)),'ix3':((94,730),(85,817))}.get(n)
    if J: # melt the near end of each finger piece into whatever it sits on
        (jx,jy),(kx,ky)=J;a=np.array(im);yy,xx=np.mgrid[:1000,:1000];l_=np.hypot(kx-jx,ky-jy);t=((xx-jx)*(kx-jx)+(yy-jy)*(ky-jy))/l_;d=nd.distance_transform_edt(a[...,3]>128);k=np.clip((14-t)/26,0,1);a[...,3]=(a[...,3]*(1-k*(1-np.clip((d-1)/20,0,1)))).astype('uint8');im=Image.fromarray(a)
    if n=='palm': # soften only the edge that lies on top of the wrist
        a=np.array(im);a[...,3]=(a[...,3]*np.clip((456-np.arange(1000))/26,0,1)[None,:]).astype('uint8');im=Image.fromarray(a)
    out(im,n)
    if n[0]=='i':
        lo,hi={'ix1':(.55,.68),'ix2':(.66,.76),'ix3':(.74,.86)}[n];a=np.array(im).astype(float);ys=np.where(a[...,3].any(1))[0];t=np.clip((np.arange(1000)-ys[0])/(ys[-1]-ys[0]),0,1)[:,None,None];a[...,:3]*=lo+(hi-lo)*t;out(Image.fromarray(a.astype('uint8')),n+'d')
# Long arm: MK's two arm frames placed where the full-arm picture shows them (hand coordinates, origin 400,-600)
OX,OY=400,-600;W=Image.new('RGBA',(1920,1500))
def put(i,k,x,y,feather=None):
    im=g(i);
    im=im.resize((round(1000*k),)*2,Image.LANCZOS);a=np.array(im).astype(float)
    if feather:X=np.arange(im.width)[None,:]+x;a[...,3]*=np.clip((feather[1]-X)/(feather[1]-feather[0]),0,1)
    W.alpha_composite(Image.fromarray(a.astype('uint8')),(round(x-OX),round(y-OY)))
put(0,1.0,1304,-528);put(1,1.067,408,-151,(1385,1470))
f=np.array(clean(Image.open(A+'chessHand.png').convert('RGBA').crop((3000,1000,4000,2000))));sk=np.zeros_like(f);sk[102:,:819]=f[:898,181:]
pal=np.array(g(4));pe=edges(pal,500)
def palm_edge(x):
    e=edges(pal,min(x,540));return e
sk[:,:420]=0;sk=remap(sk,palm_edge,446,540)
a=np.array(clean(W));a[:,:773-OX]=0
fit={x:edges(sk,x) for x in range(765,812)};sl=[(fit[808][q]-fit[768][q])/40 for q in(0,1)]
def skin_edge(X):
    x=X+OX;e=fit[min(x,808)];d=max(0,x-808);return (e[0]+sl[0]*d-OY,e[1]+sl[1]*d-OY)
a=remap(a,skin_edge,815-OX,1010-OX)
# One long sleeve, palm to mid forearm, with a smoothed outline (no wrist-bone bump, no seam)
S0,S1=420,1120;k=sk.copy();X=np.arange(1000)[None,:];k[...,3]=(k[...,3]*np.clip((816-X)/40,0,1)).astype('uint8')
L=Image.fromarray(a);L.alpha_composite(Image.fromarray(k).crop((OX,0,1000,1000)),(0,-OY));L=np.array(L);L[:,:S0-OX]=0
ed=np.array([edges(L,x-OX) for x in range(S0,S1)],float)
def smooth(v,q):
    n=len(v);p=int(q*3);w=np.r_[2*v[0]-v[p:0:-1],v,2*v[-1]-v[-2:-p-2:-1]];w=nd.gaussian_filter1d(w,q)[p:p+n];t=np.clip(np.minimum(np.arange(n)/70,(n-1-np.arange(n))/70),0,1);t=t*t*(3-2*t);return v+(w-v)*t
sm=np.array([smooth(ed[:,q],48) for q in(0,1)]).T;R=L.astype(float).copy();yy=np.arange(L.shape[0],dtype=float)
for n,x in enumerate(range(S0-OX,S1-OX)):
    src=ed[n,0]+(yy-sm[n,0])*(ed[n,1]-ed[n,0])/(sm[n,1]-sm[n,0])
    for c in range(4):R[:,x,c]=np.interp(src,yy,L[:,x,c].astype(float),left=0,right=0)
XX=np.arange(L.shape[1])[None,:]+OX;R[...,3]*=(XX<S1)*np.clip((S1-XX)/35,0,1)
out(Image.fromarray(R.clip(0,255).astype('uint8')),'wrist',(OX,OY));mid=[round(float(v.mean())+OY,1) for v in sm]
a[:,:S1-45-OX]=0;out(Image.fromarray(a),'arm',(OX,OY))

# PACK EVERYTHING INTO ONE SHEET. at = WHERE THE PIECE SITS ON ITS 1000 PX FRAME, from = WHERE IT IS ON THE SHEET
made.sort(key=lambda p:-p[1].height);SW=2048;x=y=row=0;spots=[]
for n,im,ox,oy in made:
    if x+im.width+4>SW:x=0;y+=row+4;row=0
    spots.append((x,y));x+=im.width+4;row=max(row,im.height)
sheet=Image.new('RGBA',(SW,y+row));parts={}
for (n,im,ox,oy),(px,py) in zip(made,spots):sheet.paste(im,(px,py));parts[n]={'from':[px,py,im.width,im.height],'at':[int(ox),int(oy)]}
sheet.save(A+'chessHandRig.png',optimize=True)
json.dump({'parts':parts,'midX':S0,'midStep':10,'mid':mid[::10]},open(ROOT+'json_files/glitchRooms/chess_hand_rig.json','w'))
print('SHEET',sheet.size,sorted(parts))
