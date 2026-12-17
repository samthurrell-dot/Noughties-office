#!/usr/bin/env python3
"""Add a pass of the light bake to the ones so far:  add.py total/ pass/ passes-so-far
Each file becomes the average of everything yet baked (a missing one in the new pass is left alone)."""
import os, sys
import numpy as np
A, B, n = sys.argv[1], sys.argv[2], int(sys.argv[3])
for f in ('ind.f32', 'dir.f32', 'verts.f32'):
    if not os.path.exists(f'{B}/{f}'): continue
    a, b = np.memmap(f'{A}/{f}', np.float32, 'r+'), np.memmap(f'{B}/{f}', np.float32, 'r')
    for i in range(0, len(a), 1 << 24): a[i:i + (1 << 24)] = (a[i:i + (1 << 24)] * n + b[i:i + (1 << 24)]) / (n + 1)
    a.flush(); print(f, 'now the average of', n + 1, 'passes')
