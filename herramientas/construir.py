"""Arma el libro a partir de las carpetas de capitulos.

Cada carpeta dentro de capitulos/ es una pista:
  - el nombre de la carpeta es el titulo de la pista;
  - adentro va un Word (.docx) con el texto;
  - y ninguna, una o varias fotos (.jpg, .jpeg, .png, .heic, .webp).

Uso:  python herramientas/construir.py            -> deja el sitio en _site/
"""
import hashlib, html, json, re, shutil, subprocess, sys, unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "herramientas"))
import vinilo  # noqa: E402

FOTOS = {".jpg", ".jpeg", ".png", ".heic", ".heif", ".webp"}
avisos = []


def slug(t):
    t = unicodedata.normalize("NFKD", t).encode("ascii", "ignore").decode()
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-") or "pista"


def clave(t):
    """Para comparar nombres sin importar mayusculas, tildes ni espacios."""
    return slug(t)


def word_a_html(ruta):
    r = subprocess.run(["pandoc", str(ruta), "-f", "docx", "-t", "html5", "--wrap=none"],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(r.stderr.strip() or "pandoc no pudo leer el Word")
    h = r.stdout
    h = re.sub(r"<img[^>]*>", "", h)                       # las fotos van aparte
    h = re.sub(r"<(/?)h[1-6]([^>]*)>", r"<\1h3\2>", h)     # todos los subtitulos iguales
    h = re.sub(r"<p>\s*</p>", "", h)
    return h.strip()


def quitar_titulo(h, titulo):
    """Si el Word empieza con el mismo titulo de la carpeta, no lo repetimos."""
    m = re.match(r"\s*<(h3|p)[^>]*>(.*?)</\1>", h, re.S)
    if m:
        texto = re.sub(r"<[^>]+>", "", m.group(2))
        if clave(texto) == clave(titulo):
            return h[m.end():].lstrip()
    return h


def palabras(h):
    return len(re.sub(r"<[^>]+>", " ", h).split())


def huella(ruta):
    return hashlib.sha1(ruta.read_bytes()).hexdigest()[:10]


def procesar_fotos(carpeta, cid, titulo, media):
    fotos = sorted(p for p in carpeta.iterdir()
                   if p.suffix.lower() in FOTOS and not p.name.startswith((".", "~")))
    discos, cabecera = [], None
    hechas = [p for p in fotos if p.stem.lower() in ("disco", "cabecera") or p.stem.lower().startswith("disco-")]
    for p in hechas:                                   # imagenes ya preparadas (uso interno)
        if p.stem.lower() == "cabecera":
            nombre = f"{cid}-{huella(p)}{p.suffix.lower()}"
            shutil.copyfile(p, media / nombre)
            cabecera = "media/" + nombre
        else:
            nombre = f"{cid}-{huella(p)}-disco.webp"
            vinilo.recortar_disco(vinilo.abrir(p)).save(media / nombre, quality=82)
            discos.append("media/" + nombre)
    normales = [p for p in fotos if p not in hechas]
    for p in normales:
        h = huella(p)
        try:
            d = f"{cid}-{h}-disco.webp"
            vinilo.recortar_disco(vinilo.disco_de_foto(p, titulo)).save(media / d, quality=82)
            discos.append("media/" + d)
            if cabecera is None:
                c = f"{cid}-{h}-foto.jpg"
                vinilo.foto_cabecera(p).save(media / c, quality=84)
                cabecera = "media/" + c
        except Exception as e:                         # una foto dañada no tumba el libro
            avisos.append(f"«{titulo}»: no pude abrir la foto {p.name} ({e}).")
    if not discos:
        d = f"{cid}-neutro.webp"
        vinilo.recortar_disco(vinilo.disco_neutro(titulo)).save(media / d, quality=82)
        discos.append("media/" + d)
    return discos, cabecera


def leer_capitulo(carpeta, media):
    titulo = carpeta.name.strip()
    cid = slug(titulo)
    words = sorted(p for p in carpeta.iterdir()
                   if p.suffix.lower() == ".docx" and not p.name.startswith(("~$", ".")))
    if not words:
        viejos = [p.name for p in carpeta.iterdir() if p.suffix.lower() in (".doc", ".pages", ".odt")]
        extra = f" Encontré {', '.join(viejos)}: guárdelo como .docx." if viejos else ""
        avisos.append(f"«{titulo}»: no tiene Word (.docx), no entra al libro.{extra}")
        return None
    if len(words) > 1:
        avisos.append(f"«{titulo}»: tiene {len(words)} Word; usé {words[0].name}.")
    try:
        cuerpo = quitar_titulo(word_a_html(words[0]), titulo)
    except Exception as e:
        avisos.append(f"«{titulo}»: no pude leer el Word ({e}).")
        return None
    discos, cabecera = procesar_fotos(carpeta, cid, titulo, media)
    return dict(id=cid, titulo=titulo, html=cuerpo, palabras=palabras(cuerpo),
                discos=discos, foto=cabecera)


def leer_centro(media):
    """Los tres pilares: un Word cuyos subtitulos separan cada pilar."""
    carpeta = RAIZ / "centro"
    words = sorted(carpeta.glob("*.docx")) if carpeta.exists() else []
    if not words:
        return None
    h = word_a_html(words[0])
    partes = re.split(r"<h3[^>]*>(.*?)</h3>", h)
    pilares = []
    for i in range(1, len(partes), 2):
        t = re.sub(r"<[^>]+>", "", partes[i]).strip()
        t = re.sub(r"^\d+\.\s*", "", t)
        if clave(t) == clave(words[0].stem):
            continue
        pilares.append(dict(titulo=t[:1].upper() + t[1:].lower(), html=partes[i + 1].strip()))
    discos, _ = procesar_fotos(carpeta, "centro", words[0].stem, media) if carpeta.exists() else ([], None)
    return dict(titulo=words[0].stem, pilares=pilares, discos=discos)


def main():
    salida = RAIZ / (sys.argv[1] if len(sys.argv) > 1 else "_site")
    if salida.exists():
        shutil.rmtree(salida)
    shutil.copytree(RAIZ / "plantilla", salida)
    media = salida / "media"
    media.mkdir(exist_ok=True)
    conf = json.loads((RAIZ / "libro.json").read_text(encoding="utf-8"))

    caps = []
    for carpeta in sorted((RAIZ / "capitulos").iterdir(), key=lambda p: clave(p.name)):
        if carpeta.is_dir() and not carpeta.name.startswith("."):
            c = leer_capitulo(carpeta, media)
            if c:
                caps.append(c)
    ids = [c["id"] for c in caps]
    if len(set(ids)) != len(ids):
        avisos.append("Hay dos carpetas con el mismo nombre (sin contar tildes ni mayúsculas).")

    inicio, final = clave(conf.get("inicio", "")), clave(conf.get("final", ""))
    for c in caps:
        c["fijo"] = "inicio" if c["id"] == inicio else "final" if c["id"] == final else None
    caps.sort(key=lambda c: (c["fijo"] != "inicio", c["fijo"] == "final", clave(c["titulo"])))

    # cascarillas y citas, por titulo de pista
    for c in caps:
        c["cascarillas"] = [x for k, v in conf.get("cascarillas", {}).items() if clave(k) == c["id"] for x in v]
        c["cita"] = next((v for k, v in conf.get("citas", {}).items() if clave(k) == c["id"]), None)

    datos = dict(titulo=conf.get("titulo"), autor=conf.get("autor"),
                 playlist=conf.get("playlist", ""), musica_intro=conf.get("musica_intro", ""), pistas=caps, centro=leer_centro(media))
    (salida / "datos.js").write_text("window.LIBRO = " + json.dumps(datos, ensure_ascii=False) + ";\n",
                                     encoding="utf-8")

    # version en los enlaces para que el navegador no muestre una copia vieja
    import time
    v = str(int(time.time()))
    ix = salida / "index.html"
    ix.write_text(ix.read_text(encoding="utf-8")
                  .replace('src="datos.js"', f'src="datos.js?v={v}"')
                  .replace('src="libro.js"', f'src="libro.js?v={v}"'), encoding="utf-8")

    print(f"Libro armado: {len(caps)} pistas.")
    for c in caps:
        fotos = len([d for d in c["discos"] if "neutro" not in d])
        print(f"  - {c['titulo']}: {c['palabras']} palabras, {fotos} foto(s)" + (f" [{c['fijo']}]" if c["fijo"] else ""))
    for a in avisos:
        print("AVISO:", a)
        # GitHub muestra estas lineas como avisos amarillos en la pestaña Actions
        print(f"::warning::{a}")


if __name__ == "__main__":
    main()
