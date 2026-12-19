# Actualización de la configuración

## Archivos

- `config.json`: archivo local con la configuración real. Está incluido en `.gitignore` y no debe subirse al repositorio.
- `config-cript.json`: archivo cifrado publicado en GitHub Pages.
- `scripts/build-config.js`: script que convierte `config.json` en `config-cript.json`.

La cifrado de `config-cript.json` es una medida de ofuscación frente a una lectura casual. No proporciona secreto frente a usuarios que puedan inspeccionar la página: el navegador necesita la clave derivada y todo el archivo cifrado para presentar los resultados.

## Formato de `config.json`

Utiliza el formato de objeto siguiente:

```json
{
  "eventMessage": "Os esperamos en la fiesta de regalos el día 1 de enero.",
  "entries": [
    {
      "code": "CODIGO1",
      "name": "Nombre participante",
      "recipient": "Nombre destinatario"
    }
  ]
}
```

- `eventMessage` es el mensaje mostrado en el banner después de resolver un código.
- `entries` contiene todos los registros.
- Los campos `code`, `name` y `recipient` son obligatorios.
- Los códigos se comparan sin distinguir mayúsculas y minúsculas.

## Actualización y publicación

Desde la raíz del proyecto:

1. Edita `config.json` localmente.
2. Comprueba que el JSON es válido:

   ```bash
   python3 -m json.tool config.json
   ```

3. Genera el archivo cifrado:

   ```bash
   node scripts/build-config.js
   ```

4. Confirma que se ha creado o actualizado `config-cript.json`.
5. Cambia a la rama publicada:

   ```bash
   git switch gh-pages
   ```

   Si `config.json` sigue presente en el directorio al cambiar de rama, estará protegido por `.gitignore` y no se añadirá al repositorio.

6. Ejecuta otra vez el generador en `gh-pages` y confirma el payload:

   ```bash
   node scripts/build-config.js
   git add config-cript.json
   git diff --cached
   git commit -m "Actualizar configuración publicada"
   git push origin gh-pages
   ```

GitHub Pages puede tardar unos minutos en publicar el cambio. Si se muestra contenido anterior, prueba una recarga forzada o el modo privado del navegador.

## Comprobación

Después del despliegue:

1. Abre la dirección de Pages.
2. El contador de participantes debe coincidir con el número de entradas.
3. Introduce uno de los códigos y comprueba el nombre, destinatario y banner.
4. Comprueba el payload cifrado directamente en:

   `https://USUARIO.github.io/REPOSITORIO/config-cript.json`

No debe existir ni aparecer `config.json` en esa dirección ni en el repositorio remoto.

## Si aparece «No se pudo cargar la configuración»

Comprueba, en este orden:

1. Que `config-cript.json` existe en `gh-pages` y se ha subido.
2. Que la página se abre por HTTPS en GitHub Pages o por `localhost`/`127.0.0.1` durante una prueba local. `crypto.subtle` no está disponible en contextos HTTP inseguros distintos de localhost.
3. Que `config-cript.json` contiene JSON válido y los campos `algorithm`, `iv` y `ciphertext`.
4. Que `app.js` y `scripts/build-config.js` usan exactamente la misma clave derivada.
5. Que no hay una caché antigua. Recarga con caché desactivada desde las herramientas de desarrollo.
6. Revisa la consola del navegador. Los errores de red, cifrado o JSON aparecen allí.

Para una prueba local:

```bash
python3 -m http.server 8765
```

Después abre `http://127.0.0.1:8765/`. No abras `index.html` mediante `file://`, porque el navegador puede bloquear `fetch()` y el Web Crypto según el contexto.
