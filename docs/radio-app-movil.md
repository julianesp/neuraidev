# Radio en vivo en la app Neurai (Android)

El backend ya está en neurai.dev (ver `lib/radio.js`). La app solo tiene que
**leer la lista de emisoras y reproducir un enlace https**. No aloja audio ni
necesita permisos de tráfico http: `reproducir_url` siempre es https (si la
emisora transmite por http, neurai.dev la retransmite por https).

## Endpoints

| Método | Ruta | Uso en la app |
| --- | --- | --- |
| GET | `https://neurai.dev/api/radio` | Lista de emisoras al aire (público, sin token). Opcional `?pueblo=sibundoy`. |
| GET | `https://neurai.dev/api/radio/emisoras/<id>` | Una emisora (para un enlace directo `neurai://radio/<id>`). |
| GET | `https://neurai.dev/api/radio/mis-emisoras` | Con `Authorization: Bearer <token de Clerk>`: emisoras que administra el usuario (para mostrar «Mi emisora»). |

Respuesta de `GET /api/radio`:

```json
{
  "emisoras": [
    {
      "id": "selecta-fm-sibundoy",
      "nombre": "Selecta FM",
      "pueblo": "sibundoy",
      "pueblo_nombre": "Sibundoy",
      "frecuencia": "88.5 FM",
      "descripcion": "Música y noticias del Valle",
      "logo_url": "https://…",
      "sitio_web": "https://…",
      "stream_url": "http://…/stream",
      "stream_tipo": "directo",
      "reproducir_url": "https://neurai.dev/api/radio/emisoras/selecta-fm-sibundoy/stream",
      "updated_at": "2026-12-20T…"
    }
  ]
}
```

- Reproduce siempre `reproducir_url`, nunca `stream_url`.
- `stream_tipo` es `"directo"` (MP3/AAC/Ogg continuo) o `"hls"` (.m3u8). ExoPlayer
  (debajo de expo-audio / react-native-track-player) reproduce los dos.

## Qué falta en la app (neuraidev-mobile, Expo)

1. **Pestaña o pantalla «Radio»** que llame a `GET /api/radio` y muestre cada
   emisora con logo, nombre, frecuencia y municipio. Si la lista viene vacía,
   mostrar «Aún no hay emisoras al aire».
2. **Reproductor en segundo plano** con controles en la notificación y la
   pantalla de bloqueo (es radio: la gente bloquea el teléfono).
   - Expo SDK 54 o más nuevo: `expo-audio` con el plugin en `app.json`
     `["expo-audio", { "enableBackgroundPlayback": true }]`,
     `setAudioModeAsync({ shouldPlayInBackground: true, playsInSilentMode: true, interruptionMode: "doNotMix" })`
     y `player.setActiveForLockScreen(true, { title, artist, artworkUrl })`.
   - SDK anterior: `react-native-track-player` (requiere build de desarrollo con
     EAS, no funciona en Expo Go).
   - Android necesita `FOREGROUND_SERVICE` y `FOREGROUND_SERVICE_MEDIA_PLAYBACK`
     (los añade el plugin; revisar el `AndroidManifest` generado).
3. **Mini reproductor fijo** abajo (encima de las pestañas) con la emisora que
   suena, botón de detener y estado «Conectando… / En vivo / No está transmitiendo».
   Al detener, liberar el stream (no solo pausar), porque es en vivo.
4. **Errores**: si el audio falla, mostrar «La emisora no está transmitiendo
   ahora» y permitir reintentar.
5. **«Registrar mi emisora»**: un botón al final de la lista que abra
   `https://neurai.dev/radio/mi-emisora` en el navegador
   (`WebBrowser.openBrowserAsync`). El registro y la edición se hacen en la web.
6. **Enlace directo** opcional: `neurai://radio/<id>` abre la pantalla y empieza
   esa emisora (usa `GET /api/radio/emisoras/<id>`).
7. Subir `versionCode` en `app.json`, generar el AAB con
   `eas build -p android --profile production` y enviarlo a Play Console.

## Prompt listo para Claude Code (en la carpeta neuraidev-mobile)

> Agrega una sección «Radio» a la app. Lee la lista con `GET https://neurai.dev/api/radio`
> (sin token; cada emisora trae `id, nombre, pueblo_nombre, frecuencia, descripcion,
> logo_url, reproducir_url, stream_tipo`). Muestra las emisoras en tarjetas con su logo y
> al tocar una reproduce `reproducir_url` (siempre https; puede ser MP3/AAC continuo o HLS).
> La reproducción debe seguir con la pantalla apagada y en segundo plano, con controles en
> la notificación y la pantalla de bloqueo (usa expo-audio con enableBackgroundPlayback si
> el SDK es 54 o más; si no, react-native-track-player). Agrega un mini reproductor fijo
> abajo con la emisora que suena, detener y los estados Conectando / En vivo / No está
> transmitiendo. Al final de la lista pon un botón «Registrar mi emisora» que abra
> https://neurai.dev/radio/mi-emisora en el navegador. Sigue el estilo de las demás
> pantallas. No cambies la versión ni publiques; muéstrame el cambio primero.
