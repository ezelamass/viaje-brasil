// Reglas copiadas del Google Doc "Brasil" (leído el 20/12/2026), sin inventar.
import type { ReactNode } from "react";

export type Juego = { title: string; body: ReactNode; vote?: boolean };

const P = ({ children }: { children: ReactNode }) => <p>{children}</p>;

export const JUEGOS: Juego[] = [
  {
    title: "Beer Pong / Flip Cup (4 vs 4)",
    body: (
      <>
        <P><b>¿Cómo es el juego?</b> Es un juego de puntería por equipos. El objetivo es embocar pelotas de ping-pong en los vasos del equipo rival para ir eliminándolos. Gana el primer equipo que deja al otro sin vasos.</P>
        <P><b>Qué se necesita:</b></P>
        <P>1 mesa larga despejada.</P>
        <P>12 o 20 vasos plásticos (6 o 10 por lado, armados en triángulo).</P>
        <P>2 pelotas de ping-pong (y 1 vaso aparte con agua para enjuagarlas).</P>
        <P>Bebida (cerveza, tragos o agua en los vasos para jugar y un vaso aparte para tomar).</P>
        <P><b>Reglas básicas:</b></P>
        <P><b>Turnos:</b> Por turno, cada equipo tira 2 pelotas (una por jugador). No vale apoyar el codo por delante del borde de la mesa.</P>
        <P><b>Embocar:</b> Si la pelota entra en un vaso rival, ese equipo toma el contenido y retira el vaso.</P>
        <P><b>Combos:</b> Si los dos jugadores embocan en vasos distintos, recuperan tiro. Si ambos embocan en el mismo vaso, se retiran 3 vasos.</P>
        <P><b>Rebote:</b> Si la pelota pica en la mesa antes de entrar, vale 2 vasos, pero el rival puede manotearla y sacarla una vez que tocó la mesa.</P>
        <P><b>Redención:</b> Cuando un equipo emboca el último vaso del rival, el otro equipo tiene un último turno para intentar empatar. Si limpia todos los vasos que le quedaban, van a muerte súbita (3 vasos por lado).</P>
        <P><b>Reacomodar:</b> Hasta 2 veces por partida, el equipo que ataca puede pedir que rearmen los vasos restantes del rival en una figura compacta (línea o diamante).</P>
      </>
    ),
  },
  {
    title: "Premio al mejor plato",
    vote: true,
    body: (
      <>
        <P><b>Cómo funciona:</b> Al final de cada comida, solo votan los integrantes de los otros 2 equipos (8 jurados en total); está prohibido votarse a sí mismos.</P>
        <P><b>Criterios de votación (del 1 al 5 cada uno):</b></P>
        <P><b>Sabor:</b> qué tan rico estaba el plato.</P>
        <P><b>Presentación / Onda:</b> cómo pusieron la mesa y sirvieron.</P>
        <P><b>Limpieza:</b> en qué estado dejaron la cocina después.</P>
        <P><b>Regla clave:</b> Cada jurado envía sus puntajes en secreto (por mensaje o papelito) a la APP. Los resultados no se revelan hasta el último día del viaje para evitar votos por estrategia o venganza. Gana el equipo con el promedio más alto.</P>
      </>
    ),
  },
  { title: "Dígalo con mímica «Modo Viaje»", body: <P>(o Tabú): Cada equipo escribe 10 papeles con cosas que pasaron en el viaje, apodos del grupo, canciones de la previa o lugares de Brasil. Tienen 1 minuto para adivinar la mayor cantidad posible.</P> },
  { title: "Bolsa de retos", body: <P>Para cualquier momento del viaje: escribimos retos, los repartimos (al que le toca, le toca) y uno lo puede hacer en cualquier momento del viaje.</P> },
  { title: "Cata de caipirinhas / tragos", body: <P>Cada grupo tiene que armar un trago y puntar cual es el más rico</P> },
  { title: "Carrera con vaso de agua (o cerveza)", body: <P>Los 4 de cada equipo en fila. El primero tiene que ir hasta una marca en la arena, llenar un vaso con agua de mar, volver y pasárselo al siguiente. Gana el equipo que llene primero un balde/botella o termine la posta.</P> },
  { title: "Esculturas de arena temáticas", body: <P>Tienen 15 minutos exactos para hacer la mejor escultura de arena sobre un tema que elijan entre todos. Después votan (sin poder votarse a sí mismos) cuál es la mejor.</P> },
  { title: "Vóley, fútbol-tenis o quemados", body: <P>Al ser 4 por equipo, el vóley de playa o el fútbol-tenis 4 vs 4 es un lujo. Pueden jugar un triangular rápido (todos contra todos) a 10 o 15 puntos.</P> },
  { title: "La «Misión Secreta»", body: <P>(Assassins / Palabra prohibida): Cada equipo recibe una palabra o misión secreta que tiene que lograr que alguien de otro equipo diga o haga sin darse cuenta, con testigos o video como prueba.</P> },
  { title: "Rally fotográfico", body: <P>Una lista de 10 fotos o videos divertidos/bizarros que tienen que sacar antes de volver para votar el último día.</P> },
  { title: "Cocinar con los sentidos", body: <P>Uno con los ojos tapados, otro con sin manos, otro sin escuchar, otro sin hablar.</P> },
];

/** Está en el doc sin reglas: se muestra solo el nombre. */
export const SIN_REGLAS = ["Strike"];
