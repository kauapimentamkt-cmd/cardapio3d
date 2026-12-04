import trimesh,numpy as np,matplotlib,sys
matplotlib.use('Agg');import matplotlib.pyplot as plt
from mpl_toolkits.mplot3d.art3d import Poly3DCollection
s=trimesh.load(sys.argv[1]);m=list(s.geometry.values())[0]
img=np.asarray(m.visual.material.baseColorTexture.convert('RGB'))/255;H,W=img.shape[:2]
uv=m.visual.uv[m.faces].mean(1);c=img[np.clip(((1-uv[:,1])*H).astype(int),0,H-1),np.clip((uv[:,0]*W).astype(int),0,W-1)]
n=m.face_normals;sh=np.clip(0.55+0.45*(n@np.array([0.3,0.9,0.3])/np.linalg.norm([0.3,0.9,0.3])),0,1)[:,None];c=c*sh
v=m.vertices[:,[0,2,1]];v[:,1]*=-1
fig=plt.figure(figsize=(14,5),facecolor='#333')
for k,(el,az) in enumerate([(35,-90),(15,-90),(85,-90)]):
    ax=fig.add_subplot(1,3,k+1,projection='3d');ax.set_facecolor('#333')
    ax.add_collection3d(Poly3DCollection(v[m.faces],facecolors=c,linewidths=0))
    ax.set_xlim(-.14,.14);ax.set_ylim(-.14,.14);ax.set_zlim(0,.1);ax.set_box_aspect((.28,.28,.1));ax.view_init(el,az);ax.axis('off')
plt.subplots_adjust(0,0,1,1,0,0);plt.savefig(sys.argv[2],dpi=80,facecolor='#333')
