# Portafolio de Luis Villegas

Portafolio de dirección creativa, diseño gráfico, diseño web, fotografía y video. Incluye un currículum web con impresión en A4.

## Vista local

```sh
python -m http.server 8001 --bind 127.0.0.1
```

Abre [la portada](http://127.0.0.1:8001/) o [el currículum](http://127.0.0.1:8001/cv/).

## Gestionar el contenido

En una segunda terminal, desde esta carpeta, inicia el editor local.

```sh
python editor_server.py
```

Abre [Gestionar contenido](http://127.0.0.1:8002/). La primera vez, crea tu usuario y contraseña. Desde el editor puedes agregar y editar trabajos por categoría, subir portadas o videos y ocultar los ejemplos ficticios.

En **CV web**, edita tus datos, perfil, experiencia, formación y competencias. Al guardar, el [CV online](http://127.0.0.1:8001/cv/) muestra los cambios y [Trayectoria](http://127.0.0.1:8001/#trayectoria) usa la misma experiencia. En **Currículums**, sube el PDF de Docencia o de Diseño y Producción para actualizar su descarga.

El editor escucha solo en esta computadora. Guarda los cambios en `content.local.json` y las cargas en `assets/editor-local/`. La vista previa local usa esos archivos y ambos quedan excluidos de Git.

Las versiones iniciales de los dos PDF están en `assets/cv/`. Sus modelos para impresión están en `cv/modelos/`.

## Publicar cambios en internet

El [portafolio público](https://luisvillegascoca1234.github.io/Portfolio2026/) se actualiza mediante GitHub Pages cuando hay un push a `main`.

1. Agrega tus trabajos en el editor y marca **Mostrar en el portafolio** en las entradas que quieras publicar.
2. Desde esta carpeta, genera la copia pública.

```sh
python -B publish.py snapshot
```

3. Revisa los cambios en `content.json` y los recursos públicos agregados en `assets/`. Haz commit y push a `main`.

La publicación incluye la ciudad, los trabajos visibles y los PDF vigentes. Los borradores, los ejemplos ficticios, el domicilio y los archivos del editor se mantienen en la vista local. Puedes inspeccionar el mismo resultado que generará GitHub Pages con `python -B publish.py build dist/revision` en una carpeta nueva.

## Imágenes

El retrato y la portada de fotografía se trabajaron con ImageGen. El retrato parte de la foto suministrada por Luis y usa un fondo grafito con luz cian y magenta. La portada ficticia representa un pasaje urbano de concreto sin identificar, con luz ámbar y sombras pronunciadas.
