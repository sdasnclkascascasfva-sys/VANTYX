# Configurar el actualizador automático de VANTYX

La integración de Electron Updater ya está incluida en el código, pero necesita un repositorio real de GitHub para distribuir las versiones.

## Configuración obligatoria (una sola vez)

1. Crea un repositorio en GitHub llamado `VANTYX` (puede ser público).
2. Abre `package.json`.
3. Busca `build` → `publish`.
4. Cambia `owner: "CONFIGURAR_USUARIO_GITHUB"` por tu nombre de usuario u organización real de GitHub.
5. Si el repositorio tiene otro nombre, cambia también `repo: "VANTYX"`.
6. Guarda el archivo y genera el instalador.

## Publicar cada actualización

1. Aumenta `version` en `package.json` (por ejemplo, `0.4.1` → `0.4.2`).
2. Ejecuta `CREAR-INSTALADOR.bat`.
3. En GitHub, crea un Release con una etiqueta igual a la versión, por ejemplo `v0.4.2`.
4. Sube a ese Release los archivos de la carpeta `release`: el instalador `.exe`, `latest.yml` y el `.blockmap` correspondiente.
5. Publica el Release.

Las instalaciones empaquetadas comprobarán versiones al abrir VANTYX y cada seis horas. Si hay una versión nueva, se descarga en segundo plano. Cuando termina, aparecerá `REINICIAR Y ACTUALIZAR`. La sincronización de Pointercrate sigue siendo independiente.

## Importante

- No funcionará la búsqueda de versiones hasta configurar `owner` y `repo` y publicar al menos un Release compatible.
- No uses un repositorio o Release que no controles.
- No cambies `appId` (`com.vantyx.desktop`): permite que el instalador reconozca la misma aplicación.
- El instalador no debe borrar los datos de usuario; el proyecto conserva `deleteAppDataOnUninstall: false`.
- La actualización automática descarga e instala al reiniciar, no sustituye el instalador por un ZIP de código fuente.
