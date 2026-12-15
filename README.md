# oscar-cid — web personal y blog

Web personal de Oscar Cid (Senior Mobile Engineer) publicada con GitHub Pages.
HTML, CSS y JS estáticos, **cero frameworks** y **cero dependencias en runtime**.
El blog se escribe en Markdown y se compila a HTML estático con un script de Node sin dependencias.

## Estructura

```
index.html               Página principal (ES/EN con conmutador de idioma)
assets/site.css          Estilos compartidos (tokens, nav, secciones, tema claro/oscuro)
assets/blog.css          Estilos del blog (tarjetas, prosa, código, tabla de contenidos)
assets/site.js           JS de la home (i18n, tema, reveal)
assets/blog.js           JS de las páginas del blog (tema, reveal, idioma)
content/blog/*.md        Entradas del blog en Markdown + front matter  ← aquí se escribe
tools/build-blog.mjs     Generador estático del blog (Node, sin dependencias)
blog/                    SALIDA GENERADA: no editar a mano
blog/posts.json          Índice JSON de entradas (generado)
blog/feed.xml            RSS en inglés (generado)
blog/es/feed.xml         RSS en español (generado)
sitemap.xml              Sitemap (generado)
CV_Oscar_Cid*.pdf        Currículum (EN / ES)
```

URLs del blog:

| Página | Inglés (por defecto) | Español |
| --- | --- | --- |
| Índice | `/blog/` | `/blog/es/` |
| Entrada | `/blog/<slug>/` | `/blog/es/<slug>/` |

## Escribir una entrada

1. Crea un archivo en `content/blog/`:

   ```
   content/blog/2026-12-20-mi-entrada.es.md   ← español
   content/blog/2026-12-20-my-post.en.md      ← inglés (opcional)
   ```

   El `slug` (URL) se toma del front matter o del nombre del archivo (sin fecha ni idioma).
   Para que dos archivos sean traducciones el uno del otro, **deben compartir `slug`**.

2. Front matter obligatorio (`title`, `date`, `summary`); opcional: `tags`, `lang`, `slug`, `draft`.

   ```md
   ---
   title: "Título de la entrada"
   date: 2026-12-20
   summary: "Una o dos frases que aparecen en el listado y en el RSS."
   tags: [flutter, arquitectura]
   lang: es
   slug: mi-entrada
   draft: false
   ---

   Aquí empieza el Markdown…
   ```

   - `lang`: `es` o `en`. Si falta, se deduce del sufijo `.es.md` / `.en.md`; si no, inglés.
   - `draft: true` deja la entrada fuera de la web (no se borra el archivo).
   - Una entrada puede existir solo en un idioma: aparece en el índice de ese idioma
     y, en la home, se muestra con una etiqueta del idioma original en el otro idioma.

3. Genera la web:

   ```bash
   node tools/build-blog.mjs      # o: npm run build:blog
   ```

   Se regenera `blog/`, `sitemap.xml`, los RSS, `blog/posts.json` y el bloque
   «últimas entradas» de `index.html` (entre los marcadores
   `<!-- BLOG:LATEST:START -->` / `<!-- BLOG:LATEST:END -->`).

4. Previsualiza en local (no abras con `file://`):

   ```bash
   python3 -m http.server 8080    # o: npm run preview
   # http://localhost:8080/
   ```

5. Publica: haz commit del contenido **y** de los archivos generados y súbelo a `main`.
   GitHub Pages sirve directamente el resultado; no hay CI ni build remoto.

## Markdown soportado

- Encabezados `#`–`######` con anclas automáticas (los `##` y `###` generan la tabla de contenidos).
- **Negrita**, *cursiva*, ~~tachado~~, `código inline`, enlaces e imágenes.
- Listas ordenadas y no ordenadas (anidadas), listas de tareas `- [ ]` / `- [x]`.
- Citas `>`, reglas `---`, tablas GFM, bloques de código con ``` y ~~~ y resaltado ligero
  en tiempo de build (js/ts, kotlin, dart, java, bash, python, json, yaml, css, html/xml).
- Autolinks `<https://…>` y HTML en bloque permitido tal cual.
- Los enlaces externos (`http…`) se abren en pestaña nueva con `rel="noopener noreferrer"`.

## Detalles a tener en cuenta

- **Rutas relativas**: la web se publica en `https://oscarcidcoder.github.io/know-me/`.
  Todas las rutas internas son relativas, por eso funciona igual en local y en Pages.
- **URLs absolutas** (canonical, Open Graph, RSS, sitemap, JSON-LD): se generan con la
  constante `SITE_URL` al inicio de `tools/build-blog.mjs`. Si cambias de dominio, edítala.
- **Idioma**: el conmutador de idioma de la home es en cliente; en el blog cada página
  es estática en su idioma y el botón EN/ES navega a la traducción (o al índice del otro
  idioma si no hay traducción). La última lengua usada se guarda en `localStorage`.
- **Tema claro/oscuro**: se mantiene entre home y blog (misma clave `theme`).
- `blog/` y `sitemap.xml` son artefactos generados: no editar a mano.
- `.nojekyll` evita que GitHub Pages procese el sitio con Jekyll.
