<div align="center">

# Notir · Editor Markdown y TXT para Windows

**Un bloc de notas en español para escribir, leer y guardar archivos locales.**

[Descargar Notir para Windows x64](https://github.com/Javiervalenciam/Notir/releases/latest/download/Notir.exe) · [Versiones](https://github.com/Javiervalenciam/Notir/releases) · [Atajos](#atajos-de-teclado) · [Preguntas frecuentes](#preguntas-frecuentes)

<img src="docs/inicio.png" width="960" alt="Pantalla de inicio de Notir en Windows con tema oscuro, pestañas y barra de herramientas Markdown">

</div>

Notir abre, edita e imprime documentos `.md`, `.markdown` y `.txt`. Cada nota nueva empieza en **Markdown**. Puedes escribir directamente, arrastrar un archivo a la ventana o abrir varios documentos en pestañas. Las notas se guardan en la carpeta que elijas y puedes seguir editándolas con otras aplicaciones.

*Notir is a Spanish-language Markdown and plain text editor for Windows, built with Rust and Tauri. It works offline and includes tabbed editing, rendered Markdown preview, customizable typography and a distraction-free writing mode.*

## De la primera línea a la lectura

| Escribir · Tema oscuro | Leer · Tema hueso |
| :---: | :---: |
| [![Editor de Markdown con títulos, negrita, listas de tareas y tablas](docs/editor.png)](docs/editor.png) | [![Vista de lectura de Notir con fondo hueso, tabla y lista de tareas](docs/hueso.png)](docs/hueso.png) |
| Edita con formato o usa **Ver → Mostrar sintaxis** para ver el Markdown original. | Pulsa **Ctrl + E** para comprobar el resultado. |

- **Escritura sin distracciones.** Con F11 se ocultan las barras. Esc vuelve al editor.
- **Formato Markdown.** Inserta títulos, listas, tareas, citas, enlaces, código y tablas. La vista de lectura también muestra imágenes locales.
- **Edición de texto.** Corta, copia, pega, deshaz y rehace cambios. Busca por palabra completa, mayúsculas o expresión regular y reemplaza una o todas las coincidencias.
- **Control del archivo.** Revisa línea, columna, palabras, caracteres, zoom, codificación y saltos de línea en la barra inferior.
- **Guardado seguro.** Notir escribe primero en un archivo temporal. Si detecta que otro programa cambió el original, te ofrece conservar tu versión con otro nombre.

## Empezar en Windows

1. Descarga [Notir.exe](https://github.com/Javiervalenciam/Notir/releases/latest/download/Notir.exe) y guárdalo en una carpeta permanente. La versión portátil para Windows x64 utiliza [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/).
2. Abre el ejecutable y empieza a escribir. Pulsa **Ctrl + S** para darle nombre a la nota. El formato inicial es `.md` con UTF-8 y finales de línea de Windows.
3. Para abrir tus notas con doble clic, haz clic derecho sobre un archivo, elige **Abrir con → Elegir otra aplicación**, busca `Notir.exe` y selecciona **Siempre**. Repite el proceso para cada extensión que quieras asociar.

El ejecutable se distribuye sin firma digital. Puedes comparar su SHA-256 con el archivo publicado en [Releases](https://github.com/Javiervalenciam/Notir/releases/latest) mediante `Get-FileHash .\Notir.exe` en PowerShell.

## Tipografía y apariencia

Abre **Preferencias** con **Ctrl + ,**. Puedes combinar las fuentes de los títulos, subtítulos y párrafos, cambiar el tamaño y el interlineado, ajustar el ancho de escritura, numerar las líneas y reducir el movimiento.

| Función | Combinación editorial |
| --- | --- |
| Título principal | Michelangelus |
| Subtítulos | Google Sans |
| Cuerpo de texto | Newsreader 400, romana recta |
| Interfaz | Google Sans Flex variable |
| Código y cifras de estado | OpenMono Nerd |

Newsreader, Google Sans y Google Sans Flex se incluyen en la aplicación. Michelangelus y OpenMono Nerd se usan si están instaladas en Windows. En otros equipos el editor recurre a Newsreader y Consolas. Los ajustes visuales se guardan en el equipo y dejan intacto el texto de tus archivos.

## Atajos de teclado

| Acción | Atajo |
| --- | --- |
| Nueva pestaña · Abrir archivo | Ctrl + N · Ctrl + O |
| Guardar · Guardar como · Guardar todo | Ctrl + S · Ctrl + Mayús + S · Ctrl + Alt + S |
| Siguiente pestaña · Cerrar pestaña | Ctrl + Tab · Ctrl + W |
| Deshacer · Rehacer | Ctrl + Z · Ctrl + Y |
| Cortar · Copiar · Pegar · Seleccionar todo | Ctrl + X · Ctrl + C · Ctrl + V · Ctrl + A |
| Buscar · Reemplazar · Ir a línea | Ctrl + F · Ctrl + H · Ctrl + G |
| Negrita · Cursiva · Enlace | Ctrl + B · Ctrl + I · Ctrl + K |
| Títulos de nivel 1 a 6 | Ctrl + 1 a Ctrl + 6 |
| Vista de lectura · Modo de escritura | Ctrl + E · F11 |
| Mostrar u ocultar la sintaxis Markdown | Ctrl + Mayús + M |
| Acercar · Alejar · Zoom original | Ctrl + + · Ctrl + − · Ctrl + 0 |
| Insertar hora y fecha · Imprimir | F5 · Ctrl + P |
| Ayuda | F1 |

## Preguntas frecuentes

### ¿Cómo convierto un archivo TXT a Markdown?

Abre el archivo de texto, pulsa **Texto sin formato** en la barra inferior y selecciona **Markdown**. Usa **Guardar como** para crear el archivo `.md` y conservar el original. Cambiar la vista por sí solo conserva la extensión.

### ¿Dónde se guardan las notas y los archivos recientes?

Los documentos permanecen en las rutas que eliges. Notir funciona sin cuenta y sin conexión. Conserva las preferencias y las últimas diez rutas en el perfil local. Usa **Archivo → Recientes → Borrar lista** para eliminar ese historial. Guarda los cambios antes de cerrar la aplicación.

### ¿Qué codificaciones admite?

UTF-8 con y sin BOM, UTF-16 LE y BE con BOM, y Windows-1252. Puedes elegir CRLF, LF o CR. Si el documento mezcla varios estilos de fin de línea, al guardar se unifican según el valor de la barra inferior.

### ¿Cómo se muestran las imágenes de Markdown?

Usa rutas relativas como `![Laguna](fotos/laguna.jpg)`. La vista de lectura admite PNG, JPEG, GIF y WebP de hasta 12 MiB dentro de la carpeta del documento o sus subcarpetas. Las imágenes remotas conservan su texto alternativo. El HTML incrustado se muestra como texto.

## Compilar y probar

La aplicación utiliza Rust, Tauri 2, CodeMirror 6 y markdown-it. Rust gestiona archivos, diálogos nativos y la instancia única. Las pestañas comparten una vista del editor y mantienen sus propios historiales. Al perder el foco, Notir solicita a WebView2 el modo de memoria reducida.

En Windows x64, instala Rust estable con MSVC, las herramientas de compilación de C++ de Visual Studio, el SDK de Windows, WebView2 y Node.js con npm.

```powershell
git clone https://github.com/Javiervalenciam/Notir.git
cd Notir
npm ci
npm run release
.\target\release\notir.exe
```

Cierra Notir antes de ejecutar `npm test`. Las pruebas de Rust verifican las conversiones de texto, los conflictos de guardado y las rutas de imágenes. Playwright abre el ejecutable compilado con un perfil temporal de WebView2 y comprueba la edición, la lectura y los temas. Los archivos de prueba se crean en `target`.

## Autoría y procedencia

**Javier Valencia** creó Notir. El [aviso de autoría](NOTICE.txt) identifica el [primer commit](https://github.com/Javiervalenciam/Notir/commit/26cc8cfb0307e190eeb525c337e9eea55540a753) y la huella SHA-256 del [primer ejecutable](https://github.com/Javiervalenciam/Notir/releases/tag/v1.0.0). Desde la versión 1.0.1 también puedes consultar estos datos en **Ayuda → Créditos de software**.

Si compartes una adaptación, conserva el crédito al creador original e identifica tus cambios por separado. Para citar el proyecto, consulta [CITATION.cff](CITATION.cff).

---

<table>
  <tr>
    <td width="112" align="center"><img src="assets/javier.png" width="96" height="96" alt="Javier Valencia"></td>
    <td>
      <strong>Javier Valencia</strong><br>
      <sub>CREADOR DE NOTIR</sub><br><br>
      <a href="https://javiervalencia.pro/"><img src="assets/web.svg" width="32" height="32" alt="Sitio web de Javier Valencia"></a>&nbsp;&nbsp;
      <a href="https://github.com/Javiervalenciam"><img src="assets/github.svg" width="32" height="32" alt="GitHub de Javier Valencia"></a>&nbsp;&nbsp;
      <a href="https://www.linkedin.com/in/javier-andres-valencia-moreno"><img src="assets/linkedin.svg" width="32" height="32" alt="LinkedIn de Javier Valencia"></a>
    </td>
  </tr>
</table>
