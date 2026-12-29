# Puts saved captures on one sheet: python tools/sheet.py out.jpg name name ...
import sys, cv2, numpy as np
c=[cv2.putText(cv2.resize(cv2.imread(f'docs/{k}.jpg'),(960,540),interpolation=cv2.INTER_AREA),k,(10,530),0,.8,(255,255,255),2) for k in sys.argv[2:]]
if len(c)%2: c.append(np.zeros_like(c[0]))
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(c[i:i+2]) for i in range(0,len(c),2)]))
