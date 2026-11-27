# Cota Alta

Demo local de una tostaduría ficticia de café boliviano. Abre `index.html` desde el explorador de archivos. Incluye los tres lotes, la vista previa del QR y el temporizador de preparación. Las imágenes y los lotes son ilustrativos.

Los enlaces `#lote-caranavi`, `#lote-samaipata` y `#lote-apolo` abren directamente cada ficha. En una publicación, el código QR se genera con la URL de la página y ese fragmento. En la vista local, **Probar lectura** permite abrir el destino en el mismo navegador.

La guía ofrece V60, prensa francesa y AeroPress. Cada método cambia las cantidades, los pasos y el tiempo. El temporizador permite iniciar, pausar, reanudar y reiniciar.

El diseño y el código de la demo son propios. [BrewMe](https://github.com/quincarter/brew-me-app-lit) sirvió de referencia para el flujo de preparación. El generador de QR `assets/qr-encoder.js` es [QR Code Generator for JavaScript 1.4.4](https://www.npmjs.com/package/qrcode-generator/v/1.4.4), de Kazuhiko Arase, distribuido con licencia MIT.

## Imágenes

Las fotografías ilustrativas se crearon con ImageGen y se guardaron en `assets/`.

- `hero.webp` muestra bolsas COTA ALTA sobre una piedra oscura, con luz ámbar, cerezas y granos de café.
- `lot-1.webp`, `lot-2.webp` y `lot-3.webp` salen de una plancha editorial de tres empaques con una ilustración de montañas y variantes crema, terracota y oliva.
- `origin.webp` muestra un cafetal entre laderas de los Yungas, con cerezas maduras en primer plano y neblina en las montañas.
