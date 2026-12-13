# Crear el instalador de VANTYX en Windows

1. Instala Node.js LTS en Windows (incluye npm).
2. Extrae el ZIP completo en una carpeta, por ejemplo `C:\VANTYX`.
3. Abre esa carpeta en el Explorador de archivos.
4. Haz doble clic en `CREAR-INSTALADOR.bat` o abre una terminal en la carpeta y ejecuta:

   ```powershell
   npm ci
   npm run build:win
   ```

5. Espera a que termine sin errores. El instalador debería aparecer en la carpeta `release` con un nombre parecido a `VANTYX-Setup-0.4.1.exe`.
6. Ejecuta ese `.exe` para instalar VANTYX.

Si `npm ci` falla, comprueba tu conexión a Internet y vuelve a intentarlo. No ejecutes el instalador si `npm run build:win` terminó con errores.

## Importante

Este ZIP contiene el código fuente actualizado. No contiene un instalador `.exe` ya generado. El instalador se crea en tu PC al ejecutar los pasos anteriores.

Los datos de Pointercrate se importan mediante el botón ACTUALIZAR al iniciar/usar la aplicación. Tus cambios administrativos de VANTYX se guardan en su propia capa de datos y no se sustituyen al sincronizar Pointercrate.


## Configurar actualizaciones automáticas

Antes de compilar una versión distribuible, abre `package.json` y cambia `build.publish.owner` de `CONFIGURAR_USUARIO_GITHUB` al usuario u organización real de GitHub. Verifica también `build.publish.repo`. Después publica los artefactos de electron-builder en GitHub Releases. Debes subir el instalador `.exe`, `latest.yml` y el `.blockmap`. Sin un repositorio real y sus Releases publicados, la función de actualización no podrá encontrar nuevas versiones.
