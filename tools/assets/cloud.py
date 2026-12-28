import numpy as np
from PIL import Image,ImageFilter
from scipy.ndimage import minimum_filter,gaussian_filter
a=np.load('sky/a.npy').astype('f'); r=a[...,0]/np.maximum(a[...,2],1e-3); L=a.mean(2)
b=gaussian_filter(minimum_filter(gaussian_filter(r,1),size=(61,421),mode=('nearest','wrap')),(25,120),mode=('nearest','wrap')); m=np.clip((r/b-1.12)/.85,0,1); l0=gaussian_filter(L,(20,80),mode=('nearest','wrap')); s=np.clip(L/l0*.5,0,1)
sx=1255; m[:, :]=m*(1-np.exp(-(((np.arange(2048)-sx)/95)**2))[None]*np.clip((np.arange(520)-230)/120,0,1)[:,None]*.9)
o=np.dstack([m,s,np.zeros_like(m)])[:512]; Image.fromarray((o*255).astype('u1')).save('/home/user/korea-rail-sim/assets/clouds.webp',quality=86,method=6); Image.fromarray((np.hstack([m,s])[:512]*255).astype('u1')).resize((1800,225)).save('../H1.png')
