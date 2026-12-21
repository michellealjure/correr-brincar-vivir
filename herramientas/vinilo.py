"""Procesa fotos al estilo del libro: disco de vinilo y foto de cabecera.

Lo usa construir.py. Se puede probar solo:
    python herramientas/vinilo.py foto.jpg "Título" salida/
"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageOps

AQUI = Path(__file__).parent
FUENTE = str(AQUI / "fuentes" / "Adventor-Bold.otf")
BLANCO = (242, 241, 239)
NEGRO = (13, 13, 13)
ROJO = (204, 54, 33)
LADO, R = 720, 330          # lienzo y radio del disco (como el prototipo)

try:                        # fotos HEIC del iPhone
    from pillow_heif import register_heif_opener
    register_heif_opener()
except ImportError:
    pass


def abrir(ruta):
    im = Image.open(ruta)
    im = ImageOps.exif_transpose(im)          # respeta la orientación del celular
    return im.convert("RGB")


def cuadrado(im, lado, zoom=1.0):
    w, h = im.size
    s = int(min(w, h) / zoom)
    # un poco más arriba del centro: suele estar la cara
    top = max(0, min(h - s, int((h - s) * 0.4)))
    left = (w - s) // 2
    return im.crop((left, top, left + s, top + s)).resize((lado, lado), Image.LANCZOS)


def tono_calido(a):
    """Color de foto vieja: algo de sepia, contraste suave, sin negros puros."""
    a = a.astype(np.float32)
    gris = a.mean(axis=2, keepdims=True)
    sepia = np.concatenate([gris * 1.07 + 18, gris * 0.98 + 10, gris * 0.82 + 2], axis=2)
    color = 0.55 * a + 0.45 * sepia
    color = 28 + color * 0.84                  # levanta negros, baja blancos
    return np.clip(color, 0, 255).astype(np.uint8)


def giro(a, fuerza=0.022):
    """Desenfoque de giro: más fuerte hacia el borde, como un disco en marcha."""
    c = (a.shape[1] / 2, a.shape[0] / 2)
    rmax = a.shape[0] / 2
    polar = cv2.warpPolar(a, (a.shape[1], 720), c, rmax, cv2.WARP_POLAR_LINEAR)
    # filas = ángulo, columnas = radio
    salida = polar.copy()
    bandas = 12
    ancho = polar.shape[1] // bandas
    for b in range(bandas):
        x0, x1 = b * ancho, polar.shape[1] if b == bandas - 1 else (b + 1) * ancho
        k = max(1, int(polar.shape[0] * fuerza * ((b + 1) / bandas) ** 2)) | 1
        trozo = np.concatenate([polar[-k:, x0:x1], polar[:, x0:x1], polar[:k, x0:x1]], axis=0)
        trozo = cv2.blur(trozo, (1, k))
        salida[:, x0:x1] = trozo[k:-k]
    return cv2.warpPolar(salida, (a.shape[1], a.shape[0]), c, rmax,
                         cv2.WARP_POLAR_LINEAR | cv2.WARP_INVERSE_MAP)


def grano(a, cantidad=14, semilla=7):
    rng = np.random.default_rng(semilla)
    ruido = rng.normal(0, cantidad, a.shape[:2]).astype(np.float32)[..., None]
    return np.clip(a.astype(np.float32) + ruido, 0, 255).astype(np.uint8)


def vineta(a, fuerza=0.55):
    h, w = a.shape[:2]
    y, x = np.ogrid[:h, :w]
    d = np.sqrt((x - w / 2) ** 2 + (y - h / 2) ** 2) / (w / 2)
    m = 1 - fuerza * np.clip(d - 0.45, 0, 1) ** 1.6
    return np.clip(a.astype(np.float32) * m[..., None], 0, 255).astype(np.uint8)


def texto_centrado(dib, xy, txt, tam, color, espacio=0.0):
    f = ImageFont.truetype(FUENTE, tam)
    anchos = [dib.textlength(ch, font=f) for ch in txt]
    total = sum(anchos) + espacio * tam * (len(txt) - 1)
    x = xy[0] - total / 2
    for ch, w in zip(txt, anchos):
        dib.text((x, xy[1]), ch, font=f, fill=color, anchor="lm")
        x += w + espacio * tam


def ajustar(dib, txt, tam_max, ancho_max, espacio):
    tam = tam_max
    while tam > 12:
        f = ImageFont.truetype(FUENTE, tam)
        total = sum(dib.textlength(ch, font=f) for ch in txt) + espacio * tam * (len(txt) - 1)
        if total <= ancho_max:
            break
        tam -= 1
    return tam


def detalles_disco(capa, titulo, etiqueta_roja=False, solo_titulo=False):
    """Surcos, etiqueta central y textos encima de un disco ya pintado (RGBA).

    Con solo_titulo el disco lleva únicamente el nombre de la pista: sin letras en la
    etiqueta, sin «AM» y sin «33 1/3». Así van los discos de los capítulos sin foto.
    """
    d = ImageDraw.Draw(capa)
    c = LADO // 2
    for r in range(70, R, 41):                  # surcos tenues
        d.ellipse((c - r, c - r, c + r, c + r), outline=(255, 255, 255, 12), width=1)
    for r in (84, 96):
        d.ellipse((c - r, c - r, c + r, c + r), outline=(255, 255, 255, 120), width=1)
    re = 52
    if etiqueta_roja:
        d.ellipse((c - re, c - re, c + re, c + re), fill=ROJO + (255,))
        if not solo_titulo:
            texto_centrado(d, (c, c - 26), "CORRER, BRINCAR,", 8, NEGRO + (255,), 0.12)
            texto_centrado(d, (c, c - 15), "VIVIR", 8, NEGRO + (255,), 0.12)
            texto_centrado(d, (c, c + 22), "ALFONSO MARTÍN", 7, NEGRO + (200,), 0.16)
    else:
        d.ellipse((c - re, c - re, c + re, c + re), fill=BLANCO + (255,))
        d.ellipse((c - re + 6, c - re + 6, c + re - 6, c + re - 6), outline=ROJO + (255,), width=2)
        texto_centrado(d, (c, c - 14), "BRINCO", 16, ROJO + (255,), 0.08)
    d.ellipse((c - 5, c - 5, c + 5, c + 5), fill=BLANCO + (255,), outline=(120, 120, 120, 255))
    if not solo_titulo:
        texto_centrado(d, (c, c + 165), "AM", 11, (255, 255, 255, 210), 0.5)
        f = ImageFont.truetype(FUENTE, 24)
        d.text((c + 150, c + 8), "33", font=f, fill=(255, 255, 255, 235), anchor="lm")
        f2 = ImageFont.truetype(FUENTE, 11)
        d.text((c + 186, c), "1", font=f2, fill=(255, 255, 255, 235), anchor="lm")
        d.text((c + 186, c + 15), "3", font=f2, fill=(255, 255, 255, 235), anchor="lm")
        d.line((c + 184, c + 8, c + 194, c + 8), fill=(255, 255, 255, 235), width=1)
    if titulo:
        t = titulo.upper()
        # sin los otros textos, el título puede ir un poco más grande
        tam = ajustar(d, t, 27 if solo_titulo else 22, 350 if solo_titulo else 300, 0.18)
        texto_centrado(d, (c, c - 160), t, tam, (255, 255, 255, 225), 0.18)


def recorte_circular(a):
    m = Image.new("L", (LADO * 4, LADO * 4), 0)
    ImageDraw.Draw(m).ellipse((4 * (LADO // 2 - R), 4 * (LADO // 2 - R),
                               4 * (LADO // 2 + R), 4 * (LADO // 2 + R)), fill=255)
    m = m.resize((LADO, LADO), Image.LANCZOS)
    capa = Image.fromarray(a).convert("RGBA")
    capa.putalpha(m)
    return capa


def a_fondo(capa):
    fondo = Image.new("RGB", (LADO, LADO), BLANCO)
    sombra = Image.new("L", (LADO, LADO), 0)
    c = LADO // 2
    ImageDraw.Draw(sombra).ellipse((c - R + 6, c - R + 14, c + R + 6, c + R + 14), fill=60)
    sombra = sombra.filter(__import__("PIL.ImageFilter", fromlist=["x"]).GaussianBlur(14))
    fondo.paste(Image.new("RGB", (LADO, LADO), NEGRO), (0, 0), sombra)
    fondo.paste(capa, (0, 0), capa)
    return fondo


def disco_de_foto(ruta, titulo):
    """Disco de vinilo con la foto (fondo claro, JPG 720 px)."""
    im = cuadrado(abrir(ruta), LADO, zoom=1.2)
    a = np.array(im)
    a = tono_calido(a)
    a = giro(a)
    a = cv2.GaussianBlur(a, (0, 0), 0.8)
    a = vineta(a)
    a = grano(a)
    capa = recorte_circular(a)
    detalles_disco(capa, titulo)
    return a_fondo(capa)


def disco_neutro(titulo):
    """Disco negro con la etiqueta roja del libro, para capítulos sin foto."""
    a = np.full((LADO, LADO, 3), 16, np.uint8)
    c = LADO // 2
    for r in range(64, R, 3):
        cv2.circle(a, (c, c), r, (27, 27, 27) if r % 2 else (21, 21, 21), 1, cv2.LINE_AA)
    # brillo
    brillo = np.zeros((LADO, LADO), np.float32)
    pts = np.array([[c, c], [c - 230, c - 290], [c - 70, c - 330]], np.int32)
    cv2.fillPoly(brillo, [pts], 1.0)
    pts2 = np.array([[c, c], [c + 230, c + 290], [c + 70, c + 330]], np.int32)
    cv2.fillPoly(brillo, [pts2], 1.0)
    brillo = cv2.GaussianBlur(brillo, (0, 0), 25)[..., None]
    a = np.clip(a + brillo * 22, 0, 255).astype(np.uint8)
    a = grano(a, 5)
    capa = recorte_circular(a)
    detalles_disco(capa, titulo, etiqueta_roja=True, solo_titulo=True)
    return a_fondo(capa)


def radio_del_disco(im):
    """Radio real del disco en una imagen de LADO px sobre fondo claro.

    Un «disco.jpg» ya hecho puede traer el disco más pequeño que R; si se recorta a R queda
    un aro claro en el borde. Se mide desde afuera hacia adentro, en varias direcciones,
    dónde termina el fondo claro.
    """
    gris = np.array(im.convert("L")).astype(np.int16)
    c = LADO // 2
    radios = []
    for ang in np.linspace(0, 2 * np.pi, 24, endpoint=False):
        for r in range(R, R // 2, -1):
            x, y = int(c + r * np.cos(ang)), int(c + r * np.sin(ang))
            if gris[y, x] < 150:
                radios.append(r)
                break
    return int(np.median(radios)) if radios else R


def recortar_disco(im, lado=640):
    """Deja solo el círculo del disco, con fondo transparente (para que gire sobre cualquier color)."""
    im = im.convert("RGB")
    if im.size != (LADO, LADO):
        im = cuadrado(im, LADO)
    r = radio_del_disco(im)
    r = R if r >= R - 4 else r - 2          # disco más pequeño que lo normal: se recorta a su borde
    m = Image.new("L", (LADO * 4, LADO * 4), 0)
    c = LADO * 2
    ImageDraw.Draw(m).ellipse((c - 4 * r, c - 4 * r, c + 4 * r, c + 4 * r), fill=255)
    m = m.resize((LADO, LADO), Image.LANCZOS)
    rgba = im.copy()
    rgba.putalpha(m)
    caja = (LADO // 2 - r, LADO // 2 - r, LADO // 2 + r, LADO // 2 + r)
    return rgba.crop(caja).resize((lado, lado), Image.LANCZOS)


def foto_cabecera(ruta, ancho=825):
    """Foto de la pista: blanco y negro, contraste, grano y esquinas suaves."""
    im = abrir(ruta)
    if im.width > ancho:
        im = im.resize((ancho, round(im.height * ancho / im.width)), Image.LANCZOS)
    a = np.array(im.convert("L")).astype(np.float32)
    a = (a - a.mean()) * 1.15 + a.mean() + 8
    a = np.clip(a, 12, 245)
    rng = np.random.default_rng(3)
    a = np.clip(a + rng.normal(0, 11, a.shape), 0, 255).astype(np.uint8)
    out = Image.fromarray(a).convert("RGB")
    m = Image.new("L", out.size, 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, out.width - 1, out.height - 1), radius=14, fill=255)
    fondo = Image.new("RGB", out.size, BLANCO)
    fondo.paste(out, (0, 0), m)
    return fondo


if __name__ == "__main__":
    foto, titulo, dest = sys.argv[1], sys.argv[2], Path(sys.argv[3])
    dest.mkdir(parents=True, exist_ok=True)
    disco_de_foto(foto, titulo).save(dest / "disco.jpg", quality=86)
    foto_cabecera(foto).save(dest / "foto.jpg", quality=86)
    disco_neutro(titulo).save(dest / "neutro.jpg", quality=86)
    print("listo:", dest)
