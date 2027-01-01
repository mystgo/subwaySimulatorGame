import numpy as np
from pyproj import Transformer
F=Transformer.from_crs(4326,5179,always_xy=True)
def tm(g): a=np.array(g); x,y=F.transform(a[:,0],a[:,1]); return np.c_[x-1e6,y-1.9e6]
