<!-- coderabbit-ai-generated:v1 -->

# Servidor propio para Trámites

Esta configuración prepara un VPS Linux para ejecutar la aplicación en Docker.
El servidor se debe contratar o proporcionar por separado. La app se reinicia
si el proceso o el servidor se reinicia; esto no garantiza disponibilidad si
fallan la red, el proveedor o el disco.

## Antes de empezar

- Un VPS Linux con Docker Engine y Docker Compose instalados, acceso SSH y disco suficiente.
- Un dominio dirigido a la IP pública del VPS, con los puertos TCP 80 y 443 abiertos. Caddy obtiene y renueva el certificado HTTPS cuando el dominio es accesible desde internet.
- Credenciales de la aplicación y, si se van a conservar los datos existentes, la configuración y los respaldos de Supabase y Storage. Nunca pongas claves en Git.

## Configuración

1. Clona el repositorio en el VPS y entra a su carpeta. Los archivos de esta guía deben estar presentes en la rama que se instala.
2. Copia `vps.env.example` a `.env.vps` y limita su lectura:

   ```sh
   cp vps.env.example .env.vps
   chmod 600 .env.vps
   ```

3. Edita `.env.vps`: escribe el dominio sin `https://`, el correo y la clave inicial del administrador y un `SECRET` largo y aleatorio. Por ejemplo, genera valores aleatorios con `openssl rand -hex 32`. Mantén el mismo `SECRET` para conservar las sesiones. Usa valores sin `$` para evitar interpolación de Compose.
4. Si ya usas Supabase, configura `SUPABASE_URL` y `SUPABASE_KEY` con los valores actuales. También puedes configurar el proveedor de correo y otras variables de la aplicación en ese archivo.
5. Inicia la aplicación:

   ```sh
   docker compose --env-file .env.vps -f compose.vps.yml up -d --build
   ```

6. Comprueba el estado y los registros:

   ```sh
   docker compose --env-file .env.vps -f compose.vps.yml ps
   docker compose --env-file .env.vps -f compose.vps.yml logs --tail=100 app proxy
   curl -fsS https://TU-DOMINIO/api/health
   ```

El puerto 8080 queda dentro de la red de Docker; Caddy publica 80 y 443 y pasa el tráfico a la app, incluido el WebSocket. El volumen `app_data` conserva el respaldo local y los archivos locales al recrear el contenedor. Los volúmenes de Caddy conservan sus certificados. Sin Supabase, el estado depende del disco del VPS. Con Supabase configurado, `/api/health` indica la configuración, pero no demuestra que la base y los archivos se hayan leído correctamente: revisa los registros y comprueba los datos y archivos desde la app.

## Migración y respaldos

Antes de cambiar desde Hyperlift, realiza y verifica copias de la base de datos, Storage y los archivos locales que no estén en la nube. Coordina una ventana de migración y detén la instancia anterior antes de permitir escrituras en la nueva: la aplicación mantiene estado en memoria y dos instancias compartiendo datos pueden sobrescribir cambios. Comprueba cuentas, chats y documentos antes de cambiar el DNS y conserva la instalación anterior hasta verificar la migración. No hay migración automática en estos archivos.

Guarda copias cifradas fuera del VPS y prueba su restauración. Para copiar el volumen local de forma coherente, detén primero la aplicación y respalda el volumen `app_data`; respalda también Supabase y Storage si se usan. Un volumen en el mismo VPS no protege ante la pérdida del disco. Evita `docker compose down -v`, que elimina los volúmenes de la instalación.

## Actualización

Tras respaldar los datos y obtener en el VPS la revisión deseada del repositorio, ejecuta de nuevo `docker compose --env-file .env.vps -f compose.vps.yml up -d --build` y comprueba la aplicación y los registros. Este procedimiento es manual; subir cambios a GitHub no actualiza automáticamente el VPS.
