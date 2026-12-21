// Contenido de los minijuegos. Escrito para este viaje; se puede editar sin tocar la lógica.

export const IMPOSTOR_CATS: { id: string; name: string; words: string[] }[] = [
  { id: "floripa", name: "Floripa y Brasil", words: ["Lagoa da Conceição", "Barco pirata", "Campeche", "Dunas", "Ponte Hercílio Luz", "Canasvieiras", "Cristo Redentor", "Carnaval", "Havaianas", "Real", "Aduana", "Ilha da Magia"] },
  { id: "comida", name: "Comida y tragos", words: ["Caipirinha", "Feijoada", "Picanha", "Pão de queijo", "Açaí", "Brigadeiro", "Guaraná", "Coco", "Camarón", "Asado", "Fernet", "Mate"] },
  { id: "playa", name: "Playa", words: ["Sombrilla", "Protector solar", "Ola", "Medusa", "Surf", "Castillo de arena", "Reposera", "Heladera portátil", "Cangrejo", "Atardecer", "Lona", "Gorro"] },
  { id: "futbol", name: "Fútbol", words: ["Pelé", "Messi", "Ronaldinho", "Neymar", "Maradona", "Mundial", "Penal", "Offside", "Maracaná", "VAR", "Camiseta", "Hinchada"] },
  { id: "fiesta", name: "Noche y fiesta", words: ["Boliche", "Resaca", "Karaoke", "DJ", "Pista", "Shot", "Barra", "Fila", "Pulsera VIP", "Afterparty", "Previa", "Taxi"] },
  { id: "animales", name: "Animales", words: ["Tucán", "Mono", "Delfín", "Tiburón", "Tortuga", "Loro", "Pingüino", "Mosquito", "Ballena", "Yacaré", "Pulpo", "Gaviota"] },
];

export const ADIVINA_WORDS = [
  "Caipirinha", "Barco pirata", "Feijoada", "Samba", "Cristo Redentor", "Ronaldinho", "Pelé", "Carnaval", "Havaianas", "Protector solar",
  "Mosquito", "Surf", "Sandboard", "Tucán", "Mono", "Coco", "Açaí", "Pão de queijo", "Garota de Ipanema", "Fútbol-tenis",
  "Beer pong", "Asado", "Fernet", "Mate", "Medusa", "Sombrilla", "Aduana", "Avión", "Valija", "Pasaporte",
  "Bronceado", "Quemadura de sol", "Resaca", "Boliche", "Trilha", "Dunas", "Capoeira", "Bossa nova", "Anitta", "Brigadeiro",
  "Picanha", "Guaraná", "Delfín", "Faro", "Hamaca", "Fogata", "Selfie", "Karaoke", "Castillo de arena", "Ola gigante",
  "Tiburón", "Cangrejo", "Atardecer", "Reposera", "Shot", "Taxi", "Camarón", "Sirena", "Bikini", "Snorkel",
];

export const BOMBA_PROMPTS = [
  "Algo que llevás a la playa", "Una playa de Floripa o de Brasil", "Un jugador de la Selección", "Una marca de cerveza", "Un trago",
  "Una palabra en portugués", "Un animal del mar", "Algo que hay en una heladera", "Un país de América", "Una canción para gritar en el boliche",
  "Una comida brasileña", "Algo que se olvida en un viaje", "Un famoso brasileño", "Algo amarillo", "Una fruta",
  "Un deporte de playa", "Algo que da vergüenza en la aduana", "Una app del celular", "Un equipo de fútbol argentino", "Una excusa para no pagar",
];

/** Preguntas con respuesta única y verificable. */
export const TRIVIA: { q: string; a: string }[] = [
  { q: "¿Cuál es la capital de Brasil?", a: "Brasilia" },
  { q: "¿En qué estado de Brasil está Florianópolis?", a: "Santa Catarina" },
  { q: "¿Cómo le dicen a Florianópolis?", a: "Ilha da Magia" },
  { q: "¿Cómo se llama el puente colgante histórico de Floripa?", a: "Ponte Hercílio Luz" },
  { q: "¿Cómo se llama la laguna famosa de Floripa?", a: "Lagoa da Conceição" },
  { q: "¿Qué lleva una caipirinha clásica?", a: "Cachaça, lima, azúcar y hielo" },
  { q: "¿Cuántos Mundiales ganó Brasil?", a: "5" },
  { q: "¿Cuántas estrellas tiene la bandera de Brasil?", a: "27" },
  { q: "¿Qué frase dice la bandera de Brasil?", a: "Ordem e Progresso" },
  { q: "¿Cuál es el nombre completo de Pelé?", a: "Edson Arantes do Nascimento" },
  { q: "¿En qué ciudad está el Cristo Redentor?", a: "Río de Janeiro" },
  { q: "¿En qué año fueron los Juegos Olímpicos de Río?", a: "2016" },
  { q: "¿En qué año fue el Mundial en Brasil donde perdieron 7 a 1?", a: "2014" },
  { q: "¿Qué deporte corría Ayrton Senna?", a: "Fórmula 1" },
  { q: "¿Quiénes compusieron «Garota de Ipanema»?", a: "Tom Jobim y Vinicius de Moraes" },
  { q: "¿De qué estado es típico el pão de queijo?", a: "Minas Gerais" },
  { q: "¿Cuál es el plato típico hecho con porotos negros y cerdo?", a: "Feijoada" },
  { q: "¿Cómo se dice «gracias» en portugués?", a: "Obrigado / Obrigada" },
  { q: "¿Qué significa «saudade», más o menos?", a: "Extrañar algo o a alguien, nostalgia" },
  { q: "¿Cuál es la moneda de Brasil?", a: "El real" },
  { q: "¿Qué arte marcial brasileña mezcla lucha y baile?", a: "Capoeira" },
  { q: "¿Cuántos estados tiene Brasil (sin contar el Distrito Federal)?", a: "26" },
  { q: "¿Qué río es el más caudaloso del mundo?", a: "Amazonas" },
  { q: "¿Cómo se dice «playa» en portugués?", a: "Praia" },
  { q: "¿A qué hora sale el vuelo de ida del grupo?", a: "5:29, de Ezeiza" },
  { q: "¿Qué noche es la Festa Candela?", a: "El 7 de enero" },
  { q: "¿Desde qué playa sale el barco pirata?", a: "Canasvieiras" },
  { q: "¿Quién cumple años el día que viajamos?", a: "Juan" },
];
