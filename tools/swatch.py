# Median colour of parts of saved captures, to compare with photos. Usage: python tools/swatch.py docs/x.jpg x0,y0,x1,y1 ...
import sys, cv2, numpy as np
im = cv2.imread(sys.argv[1])
for a in sys.argv[2:]:
    x0, y0, x1, y1 = map(int, a.split(',')); q = im[y0:y1, x0:x1].reshape(-1, 3)[:, ::-1]; print(sys.argv[1], a, 'median', np.median(q, 0).round(), '10%', np.percentile(q, 10, 0).round(), '90%', np.percentile(q, 90, 0).round())
