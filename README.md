# Correr, brincar, vivir

Libro digital de Alfonso Martín. Se lee como un disco: empieza en **Leer**, cada **BRINCO** lleva a otra pista al azar, termina en **Agradecimiento** y llega al centro, **Los tres pilares**.

**Libro en línea:** https://michellealjure.github.io/correr-brincar-vivir/

**Para Alfonso:** lee [COMO-AGREGAR-UN-CAPITULO.md](COMO-AGREGAR-UN-CAPITULO.md).

## Cómo está armado

| Carpeta / archivo | Qué es |
|---|---|
| `capitulos/<Título>/` | Una pista por carpeta: un Word (`.docx`) y sus fotos. El nombre de la carpeta es el título. |
| `centro/` | Word de *Los tres pilares*. Cada subtítulo del Word es un pilar. |
| `libro.json` | Pista de inicio y de cierre, lista de YouTube, texto sobre la música, cascarillas y citas. |
| `plantilla/` | La página (HTML, estilos, lógica). No cambia al agregar capítulos. |
| `herramientas/` | `construir.py` arma el libro; `vinilo.py` procesa las fotos al estilo disco. |
| `.github/workflows/publicar.yml` | Cada vez que se sube algo a `main`, arma el libro y lo publica en GitHub Pages. |

## Fotos

- Cualquier foto (`.jpg`, `.png`, `.heic`, `.webp`) se convierte en disco de vinilo y la primera también en foto de cabecera (blanco y negro con grano).
- Nombres reservados (uso interno, para imágenes ya hechas a mano): `disco.jpg` / `disco-*.jpg` entra tal cual como disco; `cabecera.jpg` entra tal cual como foto de cabecera.

## Música

- **Leer** suena con `plantilla/media/zaratustra.mp3` (si no está el archivo, esa pista queda en silencio).
- Las demás pistas usan la lista de YouTube de `libro.json` → `playlist` (solo el ID, lo que va después de `list=` en el enlace). Suena en aleatorio cuando el lector pulsa **Sonar**.
- `musica_intro` (HTML corto) aparece en «Cómo se lee este libro».

## Probar en el computador

```bash
pip install -r herramientas/requisitos.txt   # y pandoc instalado
python herramientas/construir.py             # deja el sitio en _site/
python -m http.server -d _site 8000
```

## Insertarlo en WordPress

En una página, un bloque **HTML personalizado** con:

```html
<iframe src="https://michellealjure.github.io/correr-brincar-vivir/" style="width:100%;height:100vh;border:0" allow="autoplay; fullscreen" title="Correr, brincar, vivir"></iframe>
```
