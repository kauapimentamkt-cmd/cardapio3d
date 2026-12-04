# Gera o GLB do guacamole a partir da foto de cima: malha em relevo + textura real, prato com 27 cm
import numpy as np,trimesh,sys
from PIL import Image
from scipy import ndimage as nd
SRC,OUT=sys.argv[1],sys.argv[2]
CX,CY,RX,RY=629,631,585,592         # elipse do prato na foto (px)
R=0.135                              # raio real do prato (m) -> 27 cm
im=Image.open(SRC).convert('RGB')
# recorta o quadrado do prato e normaliza para 1024
box=(CX-RX,CY-RY,CX+RX,CY+RY);tex=im.crop(box).resize((1024,1024),Image.LANCZOS)
A=np.asarray(tex).astype(float)/255;S=1024
hsv=np.asarray(tex.convert('HSV')).astype(float);H=hsv[...,0]*360/255;Sa=hsv[...,1]/255;V=hsv[...,2]/255
Rr,Gg,Bb=A[...,0],A[...,1],A[...,2]
yy0,xx0=np.mgrid[0:S,0:S];r0=np.hypot((xx0+.5)/S*2-1,(yy0+.5)/S*2-1)
nacho=(V>.84)&(Sa>.3)&(Rr>Gg)&(Rr>Bb*1.5)
nacho=nd.binary_opening(nacho,iterations=2)
verde=(r0<.6)&(Sa>.3)&~nd.binary_dilation(nacho,iterations=1)
tomate=((H<22)|(H>335))&(Sa>.42)&(V>.3)
lim=lambda m,k: nd.binary_opening(nd.binary_closing(m,iterations=k),iterations=k)
verde=nd.binary_closing(verde|tomate,iterations=10);verde=nd.binary_opening(verde,iterations=8);verde=nd.binary_fill_holes(verde)
lab,n=nd.label(verde);
if n: verde=lab==(np.argmax(nd.sum(verde,lab,range(1,n+1)))+1)
nacho=lim(nacho,2)&~verde;tomate=lim(tomate,1)
yy,xx=np.mgrid[0:S,0:S];u=(xx+.5)/S*2-1;v=(yy+.5)/S*2-1;r=np.hypot(u,v)
# prato: base 1 cm, aba subindo nas bordas
h=0.008+np.where(r>0.76,0.012*np.clip((r-0.76)/0.2,0,1)**1.6,0)
h=np.where(r>0.97,0.020-0.010*np.clip((r-0.97)/0.03,0,1)**2,h)
# guacamole em domo arredondado
d=nd.distance_transform_edt(verde);dn=d/max(d.max(),1)
gua=0.042*np.sqrt(np.clip(dn,0,1))*(1-0.25*dn**3)
lum=nd.gaussian_filter(A.mean(2),2);gua+=verde*(lum-nd.gaussian_filter(lum,12))*0.012
h=h+nd.gaussian_filter(gua,3)
# nachos: chapa de 3 mm levemente inclinada para fora
nk=nd.gaussian_filter(nacho.astype(float),1.5)
h=np.maximum(h,(h+0.003+0.006*np.clip(r-0.35,0,1))*(nk>0.5)+h*(nk<=0.5))
# tomate em cubos por cima
h=h+nd.gaussian_filter(tomate.astype(float),1.2)*0.006*(verde>0)
h=nd.gaussian_filter(h,0.8)
samp=lambda U,Vv: nd.map_coordinates(h,[(Vv+1)/2*S-.5,(U+1)/2*S-.5],order=1,mode='nearest')
# malha polar do topo
NR,NS=120,256
rs=np.linspace(0,1,NR)**0.85;ang=np.linspace(0,2*np.pi,NS,endpoint=False)
P=[[0,0]]+[[ri*np.cos(a),ri*np.sin(a)] for ri in rs[1:] for a in ang];P=np.array(P)
Ht=samp(P[:,0],P[:,1])
vt=np.c_[P[:,0]*R,Ht,P[:,1]*R];uvt=np.c_[(P[:,0]+1)/2,1-(P[:,1]+1)/2]
F=[]
idx=lambda i,j:1+(i-1)*NS+(j%NS)
for j in range(NS):F.append([0,idx(1,j+1),idx(1,j)])
for i in range(1,NR-1):
    for j in range(NS):
        a,b,c,d2=idx(i,j),idx(i,j+1),idx(i+1,j),idx(i+1,j+1);F+= [[a,b,d2],[a,d2,c]]
F=np.array(F)
# lateral e fundo do prato (cor branca da louça, puxada da textura)
nv=len(vt);aba=np.array([idx(NR-1,j) for j in range(NS)])
fundo_r=0.70
lado=np.c_[np.cos(ang)*R*0.995,np.full(NS,0.004),np.sin(ang)*R*0.995]
pe=np.c_[np.cos(ang)*R*fundo_r,np.zeros(NS),np.sin(ang)*R*fundo_r]
V=np.vstack([vt,lado,pe,[[0,0,0]],vt[aba]]);branco=[0.5,0.975]
UV=np.vstack([uvt,np.tile(branco,(3*NS+1,1))])
L0,P0,C0=nv,nv+NS,nv+2*NS
A0=C0+1;aba=A0+np.arange(NS)
for j in range(NS):
    k=(j+1)%NS
    F=np.vstack([F,[[aba[j],aba[k],L0+k],[aba[j],L0+k,L0+j],[L0+j,L0+k,P0+k],[L0+j,P0+k,P0+j],[P0+j,P0+k,C0]]])
pass
import io
buf=io.BytesIO();tex.save(buf,'JPEG',quality=86);tex=Image.open(io.BytesIO(buf.getvalue()))
mat=trimesh.visual.material.PBRMaterial(name='Guacamole_foto_real',baseColorTexture=tex,metallicFactor=0.0,roughnessFactor=0.72,doubleSided=True)
m=trimesh.Trimesh(V,F,visual=trimesh.visual.TextureVisuals(uv=UV,material=mat),process=False)
nT=2*NS*(NR-2)+NS;fn=m.face_normals;fc=m.triangles_center;print("topo y",round(fn[:nT,1].mean(),2),"lado radial",round(np.mean(np.sum(fn[nT:,[0,2]]*fc[nT:,[0,2]],1)),5))
cena=trimesh.Scene();cena.add_geometry(m,node_name='Guacamole_da_casa',geom_name='Guacamole_da_casa')
cena.export(OUT)
print('verts',len(V),'faces',len(F),'bounds',m.bounds.round(3).tolist(),'verde%',round(verde.mean()*100,1),'nacho%',round(nacho.mean()*100,1),'tomate%',round(tomate.mean()*100,1))
Image.fromarray((np.dstack([verde,nacho,tomate])*255).astype(np.uint8)).resize((400,400)).save('/tmp/masks.png')
