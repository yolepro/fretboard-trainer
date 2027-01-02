"""Lossless packing of 16-bit samples (as FLAC does: a fixed predictor, then Rice codes), base64. Read by
src/audio/pcmCodec.ts. The number of samples (32 bits), then blocks of 256: the predictor's order (2 bits), the Rice
parameter k (4 bits), and for each sample the residual, zigzag: its high part in unary (zeros, then a 1), its k low bits."""
import base64
import numpy as np

BLOCK = 256

def pack16(v):
    v = np.asarray(v).astype(np.int64)
    assert len(v) and abs(v).max() <= 32768
    bits = [format(len(v), "032b")]
    past = np.r_[np.zeros(3, np.int64), v]
    for a in range(0, len(v), BLOCK):
        n = len(v[a:a + BLOCK]); best = None
        for o in range(4):
            r = np.diff(past[a:a + 3 + n], n=o)[-n:]
            u = np.where(r >= 0, 2 * r, -2 * r - 1)
            for k in range(16):
                size = int((u >> k).sum()) + n * (k + 1)
                if best is None or size < best[0]: best = (size, o, k, u)
        _, o, k, u = best
        bits.append(format(o, "02b") + format(k, "04b"))
        low = (1 << k) - 1
        bits += ["0" * (x >> k) + "1" + (format(x & low, f"0{k}b") if k else "") for x in u.tolist()]
    s = "".join(bits); s += "0" * (-len(s) % 8)
    return base64.b64encode(int(s, 2).to_bytes(len(s) // 8, "big")).decode()
