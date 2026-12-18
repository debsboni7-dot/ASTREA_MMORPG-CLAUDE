# Génération de textures médiévales tileables (procédurales, sans service externe ni crédit).
import numpy as np
from PIL import Image
N = 512
OUT = "/home/claude/blender_work/textures/"

def fnoise(beta=2.0, seed=0, aniso=(1.0, 1.0)):
    r = np.random.default_rng(seed)
    f = np.fft.fftfreq(N)
    fx, fy = np.meshgrid(f * aniso[0], f * aniso[1])
    d = np.sqrt(fx**2 + fy**2); d[0, 0] = 1
    spec = (r.standard_normal((N, N)) + 1j * r.standard_normal((N, N))) / d**beta
    spec[0, 0] = 0
    o = np.real(np.fft.ifft2(spec))
    return (o - o.min()) / (o.max() - o.min())

def smooth(x, a, b):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def voronoi(k, seed):
    r = np.random.default_rng(seed)
    pts = r.random((k, 2)) * N
    yy, xx = np.mgrid[0:N, 0:N].astype(np.float32)
    d1 = np.full((N, N), 1e9, np.float32); d2 = d1.copy(); idx = np.zeros((N, N), np.int32)
    for i, (px, py) in enumerate(pts):
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                d = np.sqrt((xx - (px + ox))**2 + (yy - (py + oy))**2)
                m = d < d1
                d2 = np.where(m, d1, np.minimum(d2, d)); idx = np.where(m, i, idx); d1 = np.where(m, d, d1)
    return d1, d2, idx

def normal_from_height(h, strength=3.0):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack([-dx, dy, np.ones_like(h)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return ((n * 0.5 + 0.5) * 255).astype(np.uint8)

def save(name, rgb, height, strength=3.0):
    Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8)).save(OUT + name + "_albedo.jpg", quality=88)
    Image.fromarray(normal_from_height(height, strength)).save(OUT + name + "_normal.jpg", quality=90)

def tint(base, var, field):
    return np.array(base)[None, None, :] + (field[..., None] - 0.5) * var

# 1. Pavés / pierre de route et de pont (cellules irrégulières)
d1, d2, idx = voronoi(46, 3)
edge = d2 - d1
h = smooth(edge, 1.5, 9.0)
cell = np.random.default_rng(5).random(46)[idx]
g = fnoise(2.0, 11)
rgb = tint([128, 124, 116], 70, cell) * (0.8 + 0.35 * g[..., None]) * (0.45 + 0.55 * h[..., None])
save("cobble", rgb, h * 0.8 + g * 0.2, 4.0)

# 2. Mur de pierres appareillées
rows, rh = 8, N // 8
h = np.zeros((N, N)); col = np.zeros((N, N))
r = np.random.default_rng(21)
for ri in range(rows):
    widths = []
    total = 0
    while total < N:
        w = int(r.choice([96, 128, 160, 192]))
        w = min(w, N - total)
        if N - total - w < 64 and N - total - w > 0: w = N - total
        widths.append(w); total += w
    x = 0
    for w in widths:
        tone = r.random()
        y0, y1 = ri * rh, (ri + 1) * rh
        h[y0 + 3:y1 - 3, x + 3:x + w - 3] = 1.0
        col[y0:y1, x:x + w] = tone
        x += w
m = 5
mort = np.minimum.reduce([np.roll(h, s, a) for a in (0, 1) for s in range(-m // 2, m // 2 + 1)])
bev = smooth(mort * 1.0, 0, 1)
bev = np.clip(0.18 + 0.82 * bev, 0, 1)  # mortier en creux
g = fnoise(2.2, 12)
hh = np.clip(bev * (0.75 + 0.25 * g), 0, 1)
rgb = tint([150, 145, 135], 80, col) * (0.8 + 0.4 * g[..., None]) * (0.4 + 0.6 * bev[..., None])
save("stone_wall", rgb, hh, 4.0)

# 3. Enduit / plâtre
g1 = fnoise(2.4, 31); g2 = fnoise(1.2, 32)
rgb = tint([224, 208, 176], 40, g1) * (0.93 + 0.12 * g2[..., None])
save("plaster", rgb, g1 * 0.5 + g2 * 0.5, 1.2)

# 4. Planches de bois (verticales)
planks = 8; pw = N // planks
rr = np.random.default_rng(41)
grain = fnoise(2.0, 42, aniso=(1.0, 0.06))
fine = fnoise(1.5, 43, aniso=(1.0, 0.08))
pid = (np.arange(N) // pw)[None, :].repeat(N, 0)
ptone = rr.random(planks)[pid]
lx = (np.arange(N) % pw)[None, :].repeat(N, 0)
gap = smooth(np.minimum(lx, pw - 1 - lx), 0, 4)
rgb = tint([128, 92, 56], 64, ptone) * (0.65 + 0.7 * (grain * 0.6 + fine * 0.4))[..., None] * (0.35 + 0.65 * gap[..., None])
save("wood_planks", rgb, gap * 0.7 + grain * 0.3, 3.0)

# 5. Poutres sombres
grain2 = fnoise(2.0, 51, aniso=(1.0, 0.05))
rgb = tint([74, 52, 34], 40, grain2) * (0.7 + 0.5 * fnoise(1.6, 52, aniso=(1.0, 0.1))[..., None])
save("timber_dark", rgb, grain2, 2.0)

# 6. Tuiles de toit (écailles d'argile)
th = 64; tw = 64
yy, xx = np.mgrid[0:N, 0:N]
row = yy // th
xs = (xx + (row % 2) * (tw // 2)) % N
cx = xs % tw; cy = yy % th
rr = np.random.default_rng(61)
tid = (row * (N // tw) + (xs // tw)) % 97
tone = np.random.default_rng(62).random(97)[tid]
edge_x = smooth(np.minimum(cx, tw - 1 - cx), 0, 4)
shade = smooth(cy, 0, th * 0.9)
bottom = 1 - smooth(cy, th - 8, th - 1)
h = edge_x * (0.35 + 0.65 * shade) * (0.4 + 0.6 * (1 - 0 * bottom))
g = fnoise(2.0, 63)
rgb = tint([168, 82, 52], 70, tone) * (0.7 + 0.5 * g[..., None]) * (0.45 + 0.55 * (edge_x * (0.5 + 0.5 * shade)))[..., None]
save("roof_tiles", rgb, h, 4.0)

# 7. Roche naturelle (strates)
g1 = fnoise(2.6, 71); g2 = fnoise(1.6, 72)
strata = np.sin((np.arange(N)[:, None] / N * 2 * np.pi * 6) + g1 * 6.0)
grit = fnoise(0.9, 73)
rgb = tint([112, 106, 98], 90, g1 * 0.6 + g2 * 0.4) * (0.85 + 0.15 * strata[..., None]) * (0.8 + 0.3 * g2[..., None]) * (0.85 + 0.3 * grit[..., None])
save("rock", rgb, g1 * 0.5 + g2 * 0.3 + grit * 0.2, 6.0)

# 8. Fer forgé
g = fnoise(1.4, 81)
rgb = tint([58, 58, 62], 36, g)
save("iron", rgb, g, 1.0)
print("textures générées")

# ---------- Personnages : peau, étoffes, cuir, cheveux ----------
def weave(period, seed, base, var):
    x = np.arange(N)[None, :]; y = np.arange(N)[:, None]
    w = 0.5 + 0.25 * np.sin(2 * np.pi * x / period) + 0.25 * np.sin(2 * np.pi * y / period)
    g = fnoise(1.6, seed)
    rgb = np.array(base)[None, None, :] * (0.78 + 0.3 * w[..., None]) * (0.88 + 0.24 * g[..., None])
    return rgb, w * 0.6 + g * 0.4

g = fnoise(2.4, 91)
save("skin", tint([226, 176, 144], 26, g) * (0.96 + 0.06 * fnoise(1.0, 92)[..., None]), g, 0.8)
rgb, hh = weave(8, 93, [70, 92, 128], 0); save("cloth_blue", rgb, hh, 2.0)
rgb, hh = weave(8, 94, [104, 80, 58], 0); save("cloth_brown", rgb, hh, 2.0)
g1 = fnoise(1.8, 95); g2 = fnoise(1.0, 96)
save("leather", tint([96, 62, 40], 40, g1) * (0.8 + 0.4 * g2[..., None]), g1 * 0.6 + g2 * 0.4, 3.0)
gr = fnoise(1.8, 97, aniso=(1.0, 0.05))
save("hair", tint([54, 36, 26], 40, gr) * (0.7 + 0.5 * gr[..., None]), gr, 2.0)
print("textures personnages générées")
