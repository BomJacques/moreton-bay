"""Join the satellite tiles into one 4096 x 4096 picture."""
import cv2, numpy as np, sys
s=sys.argv[1] if len(sys.argv)>1 else 'low_true'
I=np.vstack([np.hstack([cv2.imread(f'data/raw/colour/{s}/{j}_{i}.png') for i in range(8)]) for j in range(8)])
cv2.imwrite('public/data/colour.jpg',I,[cv2.IMWRITE_JPEG_QUALITY,90]); print(I.shape)
