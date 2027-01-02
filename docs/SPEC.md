# Floripa 2027 — SPEC

App web (PWA) para el viaje de 12 amigos a Florianópolis, del 3 al 10 de enero de 2027. Se usa durante una semana y se tira.

## 1. El problema

Doce personas, tres equipos y una casa compartida. Sin la app, todo vive en un grupo de WhatsApp:

- **Plata.** Quién pagó el súper, en reales o en pesos, y quién le debe a quién. Al final nadie confía en la cuenta y alguien termina poniendo de más.
- **Plan.** Lo que se hace cada día se pierde entre mensajes, y los días cambian de orden por el clima.
- **Cocina y compras.** Quién cocina cada comida y qué falta comprar.
- **Competencia.** Los puntos de los equipos y el voto al mejor plato.

El daño concreto es la plata: una cuenta mal hecha entre amigos cuesta más que la plata misma.

## 2. La forma de la solución

Cinco pestañas, sin login:

| Pestaña | Qué hace |
| --- | --- |
| **Hoy** | Cotizador (R$ → $, con referencias de R$ 10, 50, 100 y 250 desplegables), el plan del día, el saldo propio y quién cocina hoy. |
| **Plan** | Días 1–8 más "Ideas". Cada día tiene sus planes y su valija. Los días se pueden mover de fecha. |
| **Gastos** | Lista de gastos, lo que pagaste, lo que te toca y el saldo en pesos. El 11/1 cierran y aparece quién le pasa a quién (§24). |
| **Comida** | Menú (almuerzo y cena por día, con equipo y plato) y la lista de compras. |
| **Equipos** | Puntos, voto al mejor plato (con resultado oculto hasta el revelado) y los juegos. |

La identidad es "¿Quién sos?": elegís tu nombre una vez y queda guardado en el celular. No hay contraseñas. Es un grupo de amigos, y el costo de un login es mayor que el riesgo.

## 3. Las definiciones que sostienen el diseño

1. **Un día del plan es un bloque, no una fecha.** "Día 4" es un paquete de planes. La tabla `trip_days` dice qué fecha le toca a cada bloque, y `swap_days(a, b)` intercambia dos fechas en una sola transacción, con la constraint única diferida. Si llueve el miércoles, se mueve el bloque entero y no hay que editar plan por plan.
2. **La plata se guarda en centavos y en la moneda original, con la cotización congelada.** Todo gasto, en reales o en pesos, guarda `amount_cents`, `currency` y la `ars_per_brl` del momento en que se cargó; editarlo no la cambia (lo impide un disparador). El equivalente en reales lo calcula la base (`amount_brl_cents`, columna generada). Si la cotización cambia el jueves, el súper del lunes no cambia.
3. **Nada se borra de verdad.** Borrar marca `deleted_at`, y "Deshacer" (5 s) lo limpia. Un borrado sin querer en el celular de otro no se pierde.

## 4. Qué es en vivo y qué es foto

| Dato | En vivo / foto | Por qué |
| --- | --- | --- |
| Cotización del real (ARQ, §24) | En vivo, cada 2 min | El cotizador tiene que mostrar el valor de hoy. |
| Cotización de cada gasto en pesos | Foto, al guardarlo | Ver la definición 2. |
| Última cotización conocida (`trip.ars_per_brl`) | Foto de respaldo | Sin señal, el cotizador sigue andando. Se actualiza cuando la cotización en vivo difiere en 0,05 o más. |
| Saldos y transferencias | Se calculan siempre (`src/lib/balances.ts`) | Una sola fuente: los gastos. No hay saldos guardados que se desincronicen. |
| Cotización de cada gasto y premio (`ars_per_brl`) | Foto, al cargarlo | La deuda en pesos no se mueve con el dólar. |
| Transferencias finales (`pagos`) | Foto, al cerrar | Nadie puede deber otra cosa después de haber transferido (§24). |
| Resultado del voto | Oculto hasta `votes_reveal_at` (10/1, 20:00 de Brasil) | Lo decide la base (`vote_results`), no la pantalla. |

## 5. Paso a paso

### Base (`db/viaje.sql`, `db/seed.sql`)

- Todo va en el esquema **`viaje`** del proyecto Chess. No hay nada en `public` ni FK hacia tablas de Chess. Se aplicó con `execute_sql`. El hash del esquema `public` es el mismo antes y después.
- La API está expuesta: `db_schema = public,graphql_public,viaje`.
- RLS está prendida en todas las tablas, con políticas abiertas para `anon` (no hay login; el linter las va a marcar y es a propósito). **Lo que limita es el GRANT**: cada tabla tiene solo los permisos que la app usa.
- **`votes` no tiene ningún GRANT.** Solo se accede por RPC `security definer`:
  - `cast_vote` rechaza votar a tu propio equipo (`equipo_propio`) y votar con la votación cerrada (`votacion_cerrada`). Un segundo voto reemplaza al primero.
  - `vote_status` dice quién votó qué, sin notas.
  - `vote_results` devuelve vacío antes del revelado.
- **`trip` no se puede editar desde la app** salvo `ars_per_brl`, que tiene un GRANT por columna. `votes_reveal_at` no se puede tocar desde el front.
- Validaciones en la base:
  - largo de títulos y platos;
  - `split` no vacío;
  - una transferencia va de una persona a una sola persona distinta;
  - un gasto en pesos tiene cotización;
  - una comida por (día, momento).

### Lógica pura (`src/lib/`, con tests)

- **`balances.ts`.** Saldos y transferencias mínimas. Cuenta exacta: se redondea una sola vez, al final, y todos los celulares dan lo mismo (§24).
- **`money.ts`.** Lee montos en formato argentino ("60.000", "1.234,50") y formatea R$ y $.
- **`days.ts`.** "Hoy" en hora de São Paulo, no la del celular.
- **`rate.ts`, `derive.ts`.** Cotización, orden de planes, totales por equipo y estado del voto.

### Datos (`src/data/`)

- `supabase-js` con la clave publicable, esquema `viaje` y sin sesión.
- TanStack Query:
  - refresco cada 15 s y al volver a la app;
  - caché persistida en `localStorage` por 7 días, así que sin señal se ve lo último.
- Mutaciones:
  - Actualización optimista con vuelta atrás si falla.
  - El `id` se genera en el celular y se guarda con upsert. Tocar "Guardar" dos veces o reintentar no duplica.
  - Sin señal fallan al instante con "Sin señal. No se guardó." y "Reintentar". No quedan colgadas: ver §8.

### Pantallas

Diseño A.3 «Calçadão bold», aprobado en el lienzo:

- arena, tinta y coral;
- títulos en Unbounded;
- tarjetas con borde de 2 px y sombra desplazada;
- la ola del calçadão en el header;
- nav negro con píldora coral;
- micro-animaciones, apagadas con `prefers-reduced-motion`.

### PWA y privacidad

- Instalable, con service worker y fuentes en caché.
- `noindex` en el HTML y en el header (`vercel.json`), y `robots.txt` con `Disallow: /`.
- No se guarda dirección ni datos bancarios. Documentos y teléfonos de familiares, solo en la información de emergencia, cerrada con clave (ver «Información de emergencia»).

## 6. Lo que NO entra

Cuentas, PIN y contraseñas; notificaciones; chat; fotos; votación de excursiones; retos, misiones secretas y rally; panel de administración; multi-viaje; modo oscuro; traducciones.

## 7. Cómo se verifica

- `npm test`: 39 tests de lógica pura, incluidos los 6 casos de saldos del brief §10.
- `npx tsc -p tsconfig.json` y `npm run build`.
- **SQL como `anon`**, dentro de una transacción con rollback:
  - votar a tu equipo → rechazado;
  - revotar → reemplaza;
  - `swap_days` → intercambia.
- **REST con la clave publicable:**
  - leer `votes` → 42501;
  - editar `votes_reveal_at` → 42501;
  - `vote_results` antes del revelado → `[]`.
- **Recorrido en Chromium a 390 px:**
  - todas las pantallas cargan;
  - alta de gasto en R$ y en $;
  - borrar y deshacer;
  - modo avión: se ve la caché, guardar falla con "Reintentar" y el reintento guarda una sola fila;
  - alta de plan;
  - mover un día y volverlo;
  - comida;
  - compras;
  - puntos con deshacer.
- Los datos de prueba se borraron después. La base quedó como el seed.

## 8. Lo que cambió en el camino

- **El plan por días pasó a bloques** (`trip_days` y `swap_days`), por pedido de Eze: "el día 1 puede caer en el 3 de enero como en el 5".
- **Guardar sin señal dejaba el botón girando para siempre.** `onSettled` devolvía la promesa de `invalidateQueries`, y ese refetch queda pausado hasta que vuelve la red, así que el error nunca llegaba al formulario. Ahora la invalidación no se espera y la mutación chequea `navigator.onLine` antes de salir.

### Después del code review

| Hallazgo | Arreglo |
| --- | --- |
| Un link inválido en un plan (`https://ver doc`) dejaba la app en blanco al abrirlo, en todos los celulares. | El formulario valida el link y el detalle nunca tira si el link está roto. |
| Las hojas le sacaban el foco al campo cada 15 s (refresco), y el teclado se cerraba mientras tipeabas. | `onClose` va en un ref y el efecto corre una sola vez. |
| "Pagado" y el alta de compras generaban un id nuevo por toque: un reintento tras un timeout duplicaba la fila. | Id fijo por transferencia al abrir "Saldar", y el mismo id mientras el texto de compras no cambie. |
| Puntos con timeout: el reintento chocaba la clave primaria para siempre, y el usuario terminaba cargándolos dos veces. | El choque de clave (23505) cuenta como "ya estaba guardado". |
| Cambiar qué equipo cocinó una comida ya votada movía votos ajenos a ese equipo y salteaba `equipo_propio`. | Trigger `meal_team_locked`: con votos, el equipo queda fijo (`plato_con_votos`). |
| Una cotización de hace días, guardada en la caché, contaba como "en vivo" y podía pisar la de la base. | La de la caché vale una hora. Después manda `trip.ars_per_brl`, y la vieja nunca se escribe. |

**Riesgo aceptado: el voto no tiene identidad.** Quien tenga la clave pública puede llamar `cast_vote` a nombre de otro. Es consecuencia directa de "sin login" (brief): entre 12 amigos, el costo de un PIN es mayor que el riesgo. Si alguien lo hace, se nota en `vote_status` (quién votó qué comida).

## 9. Previa, fotos e ícono (después de la PR #1)

- **Previa.** Mientras "hoy" en Brasil sea anterior a `trip.start_date`, la app muestra una sola pantalla, sin "¿Quién sos?" ni pestañas:
  - portada (`components/Portada.tsx`): foto de Floripa a sangre (Wolfgang Unger, Unsplash, uso libre) con la cuenta regresiva encima, hasta que despega el vuelo (`trip.departs_at`) o, si falta, hasta la medianoche del 3 de enero en Brasil. El número grande es la unidad más grande que queda;
  - tarjeta para unirse al chat del Airbnb (`trip.chat_url`);
  - datos clave (`viaje.info`, solo lectura);
  - itinerario por día.

  El 3 de enero desaparece sola y aparece la app completa. Para probarla en otra fecha se usa `?hoy=2027-01-05`.
- **Fotos.** Van en `viaje.members.photo`: data URL JPEG de 160 px, unos 5 KB. Están en la base y no en el repo porque el repo es público. Sin foto se ven las iniciales, y el color del equipo pasa al borde.
- **Ícono.** Caipirinha, con una versión "maskable" con margen para Android.
- **Esquema.** Los cambios están en `db/viaje-previa.sql`.

## 10. Minijuegos, tabla individual y fotos (21/12/2026)

**Pedido.** Juegos para jugar en persona donde el celular solo acompaña; cada ganador suma a una tabla individual de todo el viaje, con premio para el primero. Y una carpeta de Drive por viajero para subir las fotos.

**Minijuegos** (`src/screens/Juegos.tsx`, contenido en `src/data/minijuegos.ts`):

| Juego | Qué hace el celu | Quién suma |
|---|---|---|
| Impostor | Reparte palabra pasándose el celu; uno (o dos, con 8+) ve "Sos el impostor" y la categoría. Elige quién arranca (nunca el impostor). Revela al final. | Lo descubren: +1 a cada uno de los demás. Gana el impostor: +3. |
| Adiviná | Celu en la frente, 60 s, los demás tocan Acertó/Paso. Lleva el puntaje por turno. | El que más adivinó: +3. |
| Bomba | Consigna + mecha secreta de 20 a 60 s; vibra al explotar. | El último en pie: +3 (se anota a mano). |
| Trivia Brasil | 28 preguntas con respuesta verificable; se toca la cara del que la sacó. | El que más sacó: +3. |

Los puntos son una propuesta: el formulario "¿Quién ganó?" deja cambiar ganadores, juego y puntos (1, 2, 3 o 5). Sirve también para los juegos del doc (beer pong, mímica, etc.).

**Tabla individual.** `viaje.wins` (una fila por ganador; select/insert y update solo de `deleted_at`, como `points`). `standings()` en `src/lib/games.ts`: suma todo el viaje, ignora bajas, desempata por cantidad de victorias y los empatados comparten puesto (el premio no lo decide el orden alfabético). El premio sale de `trip.prize`; si está vacío dice "a definir entre todos". Deshacer: toast de 5 s y una ✕ en "Últimas" para lo que anotó cada uno.

**Fotos.** Carpeta "Brasil 2027, Florianópolis" en Drive de Eze (Multimedia Personal › Viajes) con 12 subcarpetas, cada una compartida "cualquiera con el link puede editar". El link vive en `viaje.members.photos_url` (check: `https://drive.google.com/%`) y **no** en el repo, que es público. Hoy muestra a cada uno "Subí tus fotos del viaje" con su carpeta.

**Riesgo aceptado.** Cualquiera con el link de una subcarpeta puede subir o borrar ahí. Es el costo de no pedir login; el link solo se ve dentro de la app.

SQL: `db/viaje-juegos.sql` (estructura). Los links se cargaron aparte, directo en la base.

## 11. Movimiento y toque 3D (21/12/2026)

Adaptado del sistema de Vento (`vento-enroque-y-marca-personal/docs/design-system/vento/movimiento.md`) a la piel Calçadão. Vive en `src/motion.css` y `src/lib/motion.ts`.

- **Tokens:** `--m-micro` 120 ms (hundirse), `--m-corto` 200, `--m-medio` 280 (entrar 8 px), `--m-largo` 320 (hoja, indicador), `--m-cierra` 240, `--m-escalon` 40; `--ease` (.22,1,.36,1) para entrar, `--ease-sale` (.4,0,1,1) para salir, `--ease-pop` solo para festejos.
- **Toque 3D:** todo lo tocable tiene espesor (sombra dura + bisel). Se hunde al apretar, se levanta con mouse; la pastilla elegida queda hundida, como un botón físico apretado.
- **Salidas:** hojas y avisos bajan acelerando. `ghostExit` deja una copia inerte del nodo que se anima y se borra, así cualquier forma de cerrar (fondo, Escape, guardar) tiene salida sin tocar cada pantalla.
- **Navegación:** un solo indicador que se desliza a la pestaña elegida.
- **Cifras que cuentan:** puntos de equipo, tabla individual, saldo de Hoy y cotizador (`Num`, `useCountUp`).
- **Festejos:** check que crece en el aviso + vibración corta (Android), corona que late una vez, anillo en el primero de la tabla.
- **Juegos:** la tarjeta del Impostor se da vuelta, Adiviná destella verde/gris al acertar/pasar, la Bomba sacude al explotar, la respuesta de Trivia crece.
- **Reglas de Vento que se mantienen:** solo `transform` y `opacity`, nada bloquea un toque, una cosa que brille por pantalla, y con movimiento reducido todo queda en su estado final (sin copias de salida, sin deslizamiento).
- **Lo que no se tomó:** su paleta, la malla de IA y la prohibición de rebote (acá el rebote queda solo para festejos, que la marca es de playa).

## 12. Logos de apps externas

Toda tarjeta o link que saca de la app (Airbnb, Google Drive, Google Maps, la fuente de un plan) lleva el logo oficial de esa app, como en Vento: glifo de simple-icons (CC0) en su color de marca, nunca recoloreado, siempre junto al nombre. Así se sabe antes de tocar a dónde te lleva.

- `src/data/brands.ts`: glifos y `brandOf(url)` (reconoce la app por el dominio; si no la reconoce, se muestra el dominio).
- `BrandTile` (tarjetas) y `BrandGlyph` (botones y links) en `src/components/ui.tsx`.

## 13. Desafío de foto del día

Cada día del viaje el grupo se arma en 6 duplas de equipos distintos y cada dupla tiene un desafío ("Foto con Luana saltando, los dos en el aire"). Una foto de los dos lo cumple y suma **+3 a cada uno** en la tabla individual.

- Duplas y desafíos salen de la fecha con una semilla (`src/lib/retos.ts`): todos los celulares calculan lo mismo, sin pedirle nada a la base. Nadie repite desafío en el viaje y se evita repetir dupla.
- `viaje.retos` guarda la foto (comprimida en el celular, lado largo 1080 px) y una miniatura de 240 px. Los puntos van a `wins` con `game = 'Desafío del día'`, así no hay un segundo marcador. Un índice único por (día, dupla) impide que los dos suban la misma foto y sumen el doble.
- La foto grande se baja recién al abrirla y **no** se guarda en localStorage (no entra); la miniatura sí.
- "Deshacer" 5 s: baja lógica de la foto y de los puntos de los dos.
- **Sale como historia**: al publicarla, la base suma los puntos de los dos y crea la historia de quien la subió, todo junto («Desafío del día») y dispara el aviso «Eze subió una historia» (`db/viaje-retos-historia.sql`). Comparten id: reintentar no duplica y «Deshacer» saca las dos. El texto no nombra a la dupla, para no arruinarle la ruleta a quien no desbloqueó; la foto sí se ve, porque la idea es compartirla. Si la historia falla, el desafío se guarda igual. Borrar solo la historia no toca el desafío ni los puntos.

## 14. Clima y mar

Pronóstico de Open-Meteo (gratis, sin clave, con CORS): lo pide cada celular directo, una vez por hora, y queda en la caché para cuando no hay señal. Clima a 16 días; olas y temperatura del agua a ~8 (más allá no se muestra, no se inventa).

- Hoy: tarjeta del día con lluvia, viento, UV, olas, agua y qué conviene ("Pinta lluvia: buen día para cambiar de fecha la playa"). Plan: la misma tarjeta junto al botón Fecha, para decidir el cambio ahí. Previa: ícono y máxima en cada día del itinerario.
- Las reglas del consejo están en `verdict()` (`src/lib/clima.ts`).

## 15. Tu viaje en números (Wrapped)

Desde el último día del viaje, Hoy muestra "Tu viaje en números": historias a pantalla completa (tocar para avanzar) con plata, planes, mejor cocina, desafíos, campeón de la tabla y equipo ganador. Todo se calcula de lo que ya está en la base (`src/lib/wrapped.ts`); una historia sin datos no se muestra. Con movimiento reducido no avanza solo.

## 16. Marca «Verde-Amarelo» (dic 2026)

Toda la app pasa a verde (`#00843D`, actuar), amarillo (`#FFDF00`, festejar/resaltar) y azul anil (`#0A2A5E`, tinta), sobre crema `#FFF6D9`. Brand book completo en un artifact Design System (privado de Eze).

- **Símbolo** (`components/Marca.tsx`): losango + círculo + banda, animable. Reemplaza el ícono caipirinha en favicon, apple-touch e íconos PWA.
- **Pantalla de carga** (`Splash`): una vez por sesión (`sessionStorage viaje.splash`), mín 1,5 s, máx 3 s o hasta que carga el viaje.
- **Bienvenida**: tres pantallas la primera vez (`localStorage viaje.bienvenida`), antes de Previa y ¿Quién sos?
- **Festejo** (`lib/confetti.ts`): confetti con la bandera al cumplir un desafío, sumar puntos, registrar victoria o votar. Nada con movimiento reducido.
- **Microinteracciones** (`brand.css`): foco con anillo verde, pastilla que rebota, ícono de tarjeta que gira, contenido que sube al cambiar pestaña.
- **Desafío**: «Sacar foto» (abre la cámara) + «Galería». La foto se sube a `viaje.retos` y el desafío queda cumplido al publicar; el Drive queda solo como álbum en alta.

## 17. Diccionario español ⇄ portugués

Tarjeta debajo del cotizador en Hoy. Un selector elige el sentido: español → portugués o portugués → español. Si la palabra solo está en el otro idioma, la muestra igual. Busca sin tildes, exactas primero, después por prefijo y uso, y avisa los falsos amigos más comunes (`data/falsos.ts`, curados a mano).

- Datos: WikDict (Wiktionary), CC BY-SA 3.0, con la atribución en la tarjeta. ~25 mil entradas ES→PT y ~19 mil PT→ES; se regeneran con `scripts/dicionario.py`.
- Se carga recién al tocar la tarjeta (chunk de 1,2 MB, 400 KB gzip) y entra en el precache del service worker: anda sin señal.
- **Ver frases comunes**: 50 frases por tema (`data/frases.ts`). Se toca y se escucha; «Más lento» la dice al 70 %. Cada una muestra el español, el portugués y cómo suena. Los audios están grabados con voz de IA (`scripts/frases.mjs`, 650 KB en total) y entran en el precache; si uno falla, la dice la voz del celular.

## 18. La app antes del viaje y modo prueba

Antes del 3 de enero la app abre en la portada. **Entrar a la app** (pregunta quién sos la primera vez) lleva a las cinco pestañas, con la fecha real y guardando de verdad: planes, comidas, compras, equipos y juegos se usan desde ya. Tocar un aviso también entra. Se vuelve a la portada con la tarjeta amarilla de Hoy o con el «atrás» del celular.

Una sola cosa espera, y la base también la exige:

- **Gastos**: desde el primer día del viaje, 00:00 de Brasil (`db/viaje-gastos-desde.sql`).

**Modo prueba** (sin botón, solo con la URL `?hoy=2027-01-05`): la app se usa entera en la fecha elegida, con ‹ › para mover el día (hasta el día después, para ver el Wrapped). No guarda nada (§19).

## 19. Ajustes de diciembre (PR #5)

- **Modo prueba de solo lectura**: con `?hoy=` toda escritura se corta en el `fetch` de Supabase («Modo prueba: se ve todo, no se guarda nada»). Así un desafío o un gasto de prueba no queda en la base real.
- **Alto de pantalla**: `--app-h` = `window.innerHeight`. En algunos Android 100dvh medía ~56 px de más y la barra de abajo quedaba tapada por la del sistema.
- **Bienvenida**: sin «Saltar»; carril de tres pantallas que sigue al dedo (antes se rompía al volver).
- **¿Quién sos?**: tarjetas con foto grande que reparten el alto de la pantalla.
- **ARQ**: botón a la tienda del celular (App Store en iPhone/iPad, Google Play en Android, los dos en la compu).
- **Diccionario**: botón de sonido que dice la palabra en portugués (voz del celular, pt-BR). Si falla la carga, se reintenta al escribir o al volver la señal.
- **Desafío misterioso**: arranca tapado (¿con quién? + ¿con qué?). «Desbloquear» hace temblar los casilleros y gira una ruleta: sale la persona, después el objeto raro que tiene que estar en la foto, y confetti. Se guarda por día y persona en el celular (`lib/desbloqueo.ts`); en modo prueba solo en memoria, para no arruinar la sorpresa. Hasta desbloquear no se listan las duplas de los demás.
- **Desafío**: «Subir» con flecha en vez de «Galería»; los ids se fijan con la foto para que un reintento complete los puntos en vez de chocar con «ya lo cumplió».
- **Caras «tarjeta» (propuesta B)**: cuadrado redondeado con borde de tinta, sombra dura y franja del color del equipo abajo; muestra más cara que el círculo. Para elegir personas (gasto, juegos) son tarjetas con foto 4:5 y nombre, con ✓ las elegidas y en gris las que no. La clave de caché de fotos lleva versión (`["photos", 2]`): al cambiar fotos se sube y los celus las bajan de nuevo.

## 20. La casa y la versión de escritorio

- **Detalles de la casa** (`screens/Casa.tsx`): desde la tarjeta de Airbnb de la previa. Qué hay, 63 fotos con un filtro por ambiente (se ve uno a la vez), reglas, datos útiles y camas, sacado de la publicación pública. Vive en `viaje.casa` y `viaje.casa_fotos` (`db/viaje-casa.sql`), no en el repo; sin dirección, coordenadas ni link a la publicación.
- Las miniaturas se piden solo del ambiente elegido, cuando están por verse, y la foto grande al abrirla (con las de al lado precargadas). No se persisten: `PESADAS` en `data/hooks.ts`.
- **Escritorio**: solo la bienvenida, la previa y la casa se adaptan (≥ 900 px). El viaje es de celular y queda en una columna de 480 px.
- **Atrás del celular** (`lib/atras.ts`): cierra la foto o la pantalla abierta en vez de salir de la app.

## 21. Historias, planes con fotos y carrusel de la previa

- **Historias** (`components/Historias.tsx`, `lib/historias.ts`, tabla `viaje.historias`): tira siempre visible en Hoy, debajo del encabezado con foto (`components/Cabecera.tsx`: día del viaje, clima, gorro del equipo que cocina y la casa), y en la portada. Abiertas desde el 29/12/2026. Duran 24 h (después no se muestran, pero no se borran). Tocar pasa, mantener frena, deslizar al costado cambia de persona, hacia abajo cierra. Se bajan al celular (en iPhone, por «Compartir → Guardar imagen») y se responden con foto nueva o solo compartiendo la original (`reply_to`).
- **Qué viste** queda en cada celular (`viaje.historias.vistas`).
- **Planes en la previa** (`components/Planes.tsx`): agregar, historial con quién y cuándo, y detalle al expandir. Los del itinerario original no tienen autor y no entran al historial. Hasta 4 fotos por plan (`viaje.plan_fotos`), también en Plan durante el viaje.
- **Quién sos en la previa**: mirar no pide nada; se pregunta al cargar algo y sigue donde estaba.
- **Dónde van las fotos**: en el esquema `viaje` como data URL, igual que los desafíos. Bunny queda afuera: la única cuenta en uso es la de Vento, que no se toca, y subir exige una clave secreta que no puede ir en el front. `storage` de Chess también está fuera de alcance.
- **Velocidad**: las listas viajan sin imágenes; cada foto se comprime en el celular, se baja una sola vez y las que siguen se precargan. No se persisten en localStorage (`PESADAS`).
- **Carrusel** (`components/Funciones.tsx`): 10 escenas con `transform`/`opacity` que se mueven solo a la vista. La última es **la peli del viaje**: un corto de unos 10 minutos que se edita a la vuelta, fuera de la app, con lo que cada uno subió a su carpeta de Drive (§10: originales sin comprimir). «Tu viaje en números» sigue apareciendo el último día (§15). SQL en `db/viaje-historias.sql`.
- **Chat y vistas** (`components/ChatHistoria.tsx`, `db/viaje-historias-chat.sql`): cada historia tiene un mini chat que lee todo el grupo; los dos últimos comentarios se ven sobre la foto. En las propias se ven las caras de quienes la vieron. Un comentario le avisa al dueño y a los que ya comentaron, y tocar el aviso abre ese chat (`hoy:chat:<id>`).
- **Fallas del celular** (`lib/fallas.ts`, `viaje.fallas`): si una foto no se lee o no sube, queda anotado qué pasó; sin señal se manda después. No se guarda la foto.
- **Versiones nuevas** (`lib/actualizar.ts`): al volver a la app se busca una versión nueva (también al abrirla) y se recarga sola. Si hay algo abierto, a medio escribir, una foto por elegir o una subida en curso, espera a que termine; también en una partida (`data-ocupada`) o con un campo suelto con texto (`data-borrador`).
- **Dos fotos en una** (`components/CamaraDoble.tsx`, `lib/dosfotos.ts`), en historias y desafíos, como BeReal: la de atrás entera y la de adelante chica, arriba a la derecha. iPhone y muchos Android no dejan prender las dos cámaras a la vez desde la web, así que un toque saca la primera, cambia sola y saca la segunda a la cuenta de 3. Se puede dar vuelta cuál es la principal o sacar una sola. La de adelante se guarda como se ve, sin darse vuelta. Se guarda como una única imagen de 3:4. Sin permiso o sin soporte, queda la cámara del celular.
- **Texto de la historia** (`components/TextoFoto.tsx`), como en Instagram: blanco, con un botón «A» para el fondo negro y 5 letras (`LETRAS`, guardadas en `caption_font` y `caption_bg`). Se toca para escribir y se arrastra. Corta los renglones igual al escribir, al ubicarlo y al verlo en una pantalla del mismo ancho. El lugar se guarda en fracciones de la foto (`caption_x`, `caption_y`), así cae sobre lo mismo en cualquier pantalla. Las viejas, sin lugar, lo muestran abajo. SQL en `db/viaje-historias-texto.sql`.
- **Teclado** (`lib/teclado.ts`): al abrirse no mueve la foto ni la app; el campo de texto aparece arriba. Cubre los dos casos: el teclado que tapa la página (y la corre) y el que achica la ventana. Probado simulando ambos, no en un teléfono real.
- Con una foto ya elegida, los botones pasan a «Cambiar la foto: Sacar otra / Subir otra».

## 22. Instalar la app y avisos push

**Instalar** (`components/Instalar.tsx`, `lib/instalar.ts`), abajo de «Agregar plan» y al final de Hoy. Solo en celular y si no está instalada.

| Dónde entró | Qué pasa al tocar «Instalar la app» |
| --- | --- |
| Android (Chrome, Samsung) | Se abre la instalación del navegador (`beforeinstallprompt`). Chrome la habilita después de 30 s en la página y un toque; antes de eso van los pasos, y si se habilita con la hoja abierta aparece «Instalar ahora» |
| iPhone, Safari o Chrome | 3 pasos. Apple no permite instalar desde un botón en ningún navegador |
| Adentro de otra app (Instagram, etc.) | Copiar el link y abrirlo en Safari o Chrome |

Los nombres de los botones salen de la ayuda de Apple («Convertir un sitio web en una app») y de Google («Cómo usar las apps web»), revisadas el 21/12/2026. En iPhone la app instalada arranca de cero (no comparte datos con el navegador): hay que elegir quién sos otra vez.

**Avisos** (`lib/avisos.ts`, `public/push-sw.js`, `db/viaje-avisos.sql`, `supabase/functions/viaje-push`).

| Qué pasa | A quién le llega |
| --- | --- |
| Plan nuevo | A todos menos al que lo cargó |
| Gasto | Solo a los que entran en él, menos al que lo cargó |
| Historia | A todos menos al que la subió; si responde a otra, al autor de esa le dice que le respondieron |
| Cierran las cuentas | A cada uno que debe, con el monto y a quién |
| El que debe marca que pagó | Al que cobra |
| El que cobra marca que le llegó | Al que pagó |

**Android** (revisado el 29/12/2026): un aviso con la misma etiqueta que otro sin leer lo reemplazaba en silencio; va con `renotify`. Una suscripción dada de baja por Google (404/410) queda marcada en `push_subs.muerta_at` y el celular pide otra al abrir o volver a la app (`db/viaje-avisos-muertas.sql`).

- Camino: alta en la tabla → disparador → `pg_net` → función `viaje-push` → servidor de avisos del celular. Si algo falla, el alta se guarda igual. Editar o reintentar no avisa dos veces.
- Los celulares anotados (`viaje.push_subs`) no se pueden leer con la clave pública. Solo se aceptan direcciones de los servidores de avisos conocidos, y hasta 5 celulares por persona. El que se desinstala se borra solo con el primer aviso que rebota.
- La función no usa `service_role`. Las claves propias del viaje están como secrets: `VIAJE_VAPID_PUBLIC`, `VIAJE_VAPID_PRIVATE` y `VIAJE_PUSH_TOKEN` (esta última también en `viaje.push_config`). Nada de lo de avisos de Chess se usa ni se toca.
- En iPhone los avisos existen solo con la app instalada (iOS 16.4 o más).
- **Después del viaje**: correr `db/viaje-avisos-baja.sql` y borrar la función y los tres secrets.

## 23. Premios que se pagan con los gastos

**Pedido.** Que ganar tenga premio de verdad: Uber, caipi o cena gratis. No se usan al cargar un gasto: se descuentan en la cuenta final.

**Cómo funciona** (`components/Premios.tsx`, `lib/premios.ts`, tarjeta en Equipos → Juegos):
- Un premio es una persona, un título y **cuánto vale en reales**. El valor se puede cambiar hasta el cierre.
- Las ideas y los gastos ya cargados completan el valor solos: «Uber gratis» propone lo que viene costando la parte de uno.
- En la cuenta, al que gana se le resta ese valor y lo cubren los otros 11 en partes iguales. El total del viaje no cambia.
- **Al primero del viaje** (`trip.prize`): lo elige el grupo desde la app. El último día aparece «Dárselo a …»; con empate, uno por ganador. Hay que darlo antes del cierre.

**Decisiones**
- La primera versión sacaba al ganador de la división de un gasto. Se descartó: obligaba a acordarse al cargar. `expenses.premios` quedó en la base, forzado a vacío, para que un celular con la versión vieja no lo descuente dos veces.
- Un premio sin valor (dado con la versión vieja) no descuenta nada, y se avisa.

SQL en `db/viaje-premios.sql` y `db/viaje-cierre.sql`.

## 24. Las cuentas y su cierre

**Pedido.** Lo mismo que Tricount: durante el viaje cada uno carga lo que paga; al final se compara lo que pagó con lo que le toca, y se transfiere la diferencia, en pesos.

```
le toca = su parte de cada gasto en el que entra − sus premios + su parte de los premios de los demás
saldo   = lo que pagó − lo que le toca
```

**Estados**

```
abiertas ──(11/1, sola)──▶ cerradas ──«Falta un gasto»──▶ reabiertas ──«Cerrar las cuentas»──▶ cerradas
```

- **Abiertas.** «Cuentas de todos» muestra a cada uno y cómo quedaría si cerrara hoy.
- **Cerradas.** Desde `trip.gastos_cierran` (2027-01-11), el primero que abre la app con señal dispara `viaje.cerrar_gastos`. La base calcula y guarda las transferencias en `viaje.pagos`. Desde ahí no se pueden cambiar gastos ni premios: lo frena un disparador, no la pantalla.
- **Reabiertas.** Lo pendiente se descarta y lo ya pagado se descuenta peso por peso; lo transferido sin marcar se vuelve a cobrar, y la app lo avisa antes de reabrir. No se vuelve a cerrar sola.

**Exactitud**
- Se calcula en 1/27720 de centavo (divisible por todos los números del 1 al 12): ninguna división tiene resto y se redondea una sola vez, al final. Los pesos son enteros y siempre suman 0.
- Cada gasto y cada premio pasa a pesos con la cotización de cuando se cargó. Lo pagado en pesos se divide en esos mismos pesos, sin pasar por el real.
- La cuenta está escrita dos veces, en `lib/balances.ts` y en `viaje.saldos_ars`. Se compararon 400 viajes al azar (800 cierres, 10.759 gastos, cada uno con su cotización, con premios, pesos, borrados, reaperturas y pagos previos): 0 diferencias. Además hay un test con 1.000 viajes contra una tercera cuenta en decimales.

**Cotización** (`lib/rate.ts`)
1. **ARQ, real → peso directo**: `criptoya.com/api/pix`, entrada `dolarapp` (el nombre anterior de ARQ), valor `ask` (lo que cuesta comprar un real). Pública, sin clave.
2. **Plan B**, si falta o tiene más de 3 horas: real → dólar a la oficial y dólar → peso a dólar cripto venta (dolarapi.com). Medido el 22/12/2026, a menos de 1 % de ARQ.
3. **Sin señal**: la última guardada en `trip.ars_per_brl`.

Antes se usaba dólar cripto ÷ 5,7 fijo: el real contra el dólar no se actualizaba nunca. ComparaPix no se usa porque bloquea los pedidos automáticos.

**Pagos y comprobante**
- Marca el que paga o el que cobra. El comprobante es opcional (se puede pagar en efectivo).
- La foto está en `viaje.comprobantes`, sin permiso de lectura: se pide con `viaje.comprobante(pago, quién)`, que responde solo para quien paga o quien cobra. **Sin login eso evita la curiosidad, no a alguien que se haga pasar por otro**; por eso la app pide tapar el CBU y el DNI. Después del viaje conviene borrar esa tabla.
- Avisos: al cerrar, a cada uno que debe; al marcar un pago, al otro.

SQL en `db/viaje-cierre.sql`.

## Información de emergencia

Tocar la cara del encabezado abre un menú: **Información de emergencia** y **Cambiar de persona**.

- **A quién llamar** (sin clave): SAMU 192, bomberos 193, policía 190, UPA Norte, guardia del consulado y cómo usar la obra social en Brasil.
- **Datos de cada uno** (con clave): DNI, obra social, socio y familiares. Viven en `viaje.emergencia`, sin permiso de lectura para nadie; solo responde `viaje.emergencias(clave)`. La app no tiene login: sin la clave, cualquiera con el link leería los DNI.
- La clave se pone una vez por celular. Los datos quedan guardados ahí (`lib/emergencia.ts`) para verlos sin señal; si la clave cambia, se borran al abrir con señal.
- **Cada uno carga los suyos** (`components/MisDatos.tsx`): la persona elegida en el celular ve qué le falta, lo completa o lo corrige. Se manda solo lo que cambió, por `viaje.guardar_emergencia(clave, …)` (`db/viaje-emergencia-carga.sql`), y la ficha anterior queda en `viaje.emergencia_antes`. Los teléfonos se pasan a formato internacional para llamar desde Brasil.
- Los datos y la clave **no están en el repo**. SQL en `db/viaje-emergencia.sql`. Después del viaje conviene borrar las tres tablas.

## Juegos y Código secreto

**Idea que ordena todo**: el juego pasa en la mesa; el celular reemplaza al tablero, no a la charla. Cada dato va en uno de tres lugares:

| Lugar | Qué va | En Código secreto |
| --- | --- | --- |
| La mesa | Hablar, discutir, decidir | La pista en voz alta, el equipo que se pone de acuerdo |
| El celu de todos | Lo público, igual para los 12 | Tablero, pista, turno, cuántas faltan |
| Solo el tuyo | Lo secreto | El mapa del líder |

Todo juego sigue los mismos pasos: armar, entrar, repartir, jugar, cerrar (los puntos se anotan solos). Diseño aprobado por Eze el 30/12/2026: Juegos A, armado C, equipos A, líder A, jugadores B, dibujos A, final A.

**Reglas**: 25 palabras (9 del que empieza, 8, 7 del pueblo, 1 prohibida) o 20 dibujos (8, 7, 4, 1). Pista: una palabra que no esté en la mesa y un número; se arriesga hasta ese número más uno, y al menos una. Pueblo o carta ajena: pasa el turno. Prohibida: gana el otro. +3 a cada uno del equipo que gana, en la tabla individual.

**Contra las trampas** (`db/viaje-codigo.sql`):
- La app no lee ninguna tabla `cs_*`: todo pasa por funciones `viaje.cs_*`. El mapa lo sortea la base, así que tampoco lo conoce el celular que arma la partida.
- `cs_ver` (lo que ven todos) no trae el mapa hasta que termina. `cs_mapa` se lo da al primer celular que lo pide con la cara del líder y queda atado a él (hash de una clave propia del celular). Otro celular recibe «ya tiene dueño» y al líder le llega un aviso.
- El grupo ve quién abrió el mapa y a qué hora. En el celular del líder está tapado: se ve mientras se aprieta, o abierto hasta que cambia el turno, se bloquea la pantalla o pasan 45 s.
- Sin login no se puede impedir que alguien elija la cara del líder y lo abra primero, ni que mire de costado. En el primer caso el líder no puede abrirlo y se arma otra.
- Dar vuelta una carta manda la versión del tablero que se estaba viendo: si otro se adelantó, no se abre una segunda.

**Piezas**: `screens/Codigo.tsx` (pantallas), `lib/codigo.ts` (equipos, cartas, textos), `data/codigo.ts` (palabras y temáticas), `data/dibujos.ts` + `public/dibujos` (Fluent Emoji, MIT; `scripts/dibujos.mjs`). Se consulta cada 2 s con el juego abierto y cada 15 s desde Juegos. Una partida sin movimiento 3 horas deja de aparecer.

**Video «Ver cómo se juega»**: `public/tutorial/codigo-secreto.mp4` (66 s, vertical, con voz y subtítulos), desde la tarjeta de Juegos y desde el armado (`components/Tutorial.tsx`). No se precarga ni se guarda para usar sin señal. Usa animales en vez de las caras del grupo porque el repo es público. Para rehacerlo, en `scripts/tutorial/`: `voz.py` (texto y voz), `tiempos.py` (cuándo cae cada palabra), `audio.py` (música y efectos), `node render.cjs 4` (cuadros) y unir las partes con ffmpeg (`-crf 26`, 810×1440, `+faststart`).

## Unánimo y Tutti Frutti

Un solo motor de rondas para los dos (`db/viaje-rondas.sql`): armar → previa → escribir → puesta en común → tabla → podio. El celular reemplaza al papel; leer, discutir y decidir pasa en la mesa.

**El puntaje es manual.** La app nunca suma ni marca por nadie: cada uno se anota su número y, si no cierra, aparece un aviso que la mesa puede ignorar. La base tampoco lo corrige.

| | Unánimo | Tutti Frutti |
| --- | --- | --- |
| Se escribe | Hasta 5 palabras o frases por consigna (160+ en `data/consignas.ts`, u otra propia) | Una palabra por categoría con la letra que sortea la base |
| Se corta | Cuando entregan todos; con 1 minuto, al llenar las 5 se puede cantar ¡STOP! | El primero que llena todo toca ¡Basta! |
| Puesta en común | Por turnos: uno toca la palabra que lee y los que la tienen tocan la suya (levantan la mano) | Por categoría; tocar una palabra deja tacharla |
| Cada uno se anota | Tantos puntos como manos; 0 si está solo | 20 único, 10 distinta, 5 repetida, 0 no vale |
| La app avisa | «Levantaron la mano 4 y anotaste 3» y «¿arbolito no es la misma?» | «Luli puso lo mismo: serían 5», no arranca con la letra |

Son 5 rondas (1 a 10). Gana el que más suma: +3 en la tabla individual, a todos los empatados. Con empate arriba se ofrece una ronda extra.

**Contra las trampas**
- La app no lee ninguna tabla `rd_*`. Mientras se escribe, `rd_ver` no trae las hojas: la base las entrega recién cuando la ronda cerró, y desde ahí no se editan.
- La hoja queda atada al celular que la empezó (hash de su clave), solo por esa ronda. Sin login no se puede impedir que alguien elija la cara de otro y empiece primero, ni que anote por otro: los números los ve toda la mesa.

**Para que no se trabe**
- La ronda cierra por hora (`corta_at`), no porque alguien apriete algo. Al cortar quedan unos 3 s, y la base espera 2 s más a las hojas que vienen en camino. Los celulares cuentan con la hora de la base.
- El borrador vive en `localStorage` y se manda solo mientras se escribe: recargar o quedarse sin señal no borra nada. Lo que no llegó antes del cierre no cuenta.
- Cualquiera que juegue puede cerrar la ronda, saltear al que lee, pasar de categoría o seguir. Dos que tocan lo mismo a la vez no avanzan dos pasos (la segunda jugada recibe `cambio` y se ignora).
- Los números propios se corrigen desde «Mis notas» hasta que empieza la ronda siguiente. Desde la tabla se puede volver a la puesta en común («Faltaba revisar algo»).
- Una palabra leída por error («Era otra») queda anulada en su lugar, no se borra: así una mano que venía en camino no cae en la siguiente.

**Piezas**: `screens/Rondas.tsx`, `components/RondaEscribir.tsx`, `components/RondaPuesta.tsx`, `lib/rondas.ts` (avisos, parecidos, tabla), `rondas.css`. `components/Mesa.tsx` tiene lo que comparten con Código secreto. Se consulta cada 1 s mientras se escribe, cada 2 s en el resto y cada 15 s desde Juegos. El aviso al armar lleva a `equipos:unanimo` o `equipos:tutti`; la revancha no avisa.
