// Palabras y temáticas de Código secreto. Hasta 9 letras: en una grilla de 5 columnas de celular no entra más.
// Las temáticas cambian pocas cartas, con palabras que sirven aunque no se conozca la película.

export type Tema = "clasica" | "floripa" | "marvel" | "potter";
export const TEMAS: { id: Tema; name: string; dibujo: string }[] = [
  { id: "clasica", name: "Clásica", dibujo: "beach-with-umbrella" },
  { id: "marvel", name: "Marvel", dibujo: "shield" },
  { id: "potter", name: "Harry Potter", dibujo: "owl" },
  { id: "floripa", name: "Floripa", dibujo: "palm-tree" },
];
/** Cuántas cartas cambian con una temática. */
export const DE_TEMA = 6;

export const PALABRAS = (
  "agua aguja ala alambre álbum almohada ancla anillo ángel antena araña arena arco armario aro asado avión azúcar balcón ballena banco bandera barco barra barril bate batería bebé bigote billete bolsa bomba borde bosque bota botella botón brazo brújula burbuja burro caballo cable cabra cadena café caja calle cama cámara camión campana campo canal canasta cara carne carpa carta casco castillo cebolla celda cerebro cerdo cerveza chicle chispa cielo cinta circo clavo clase cobre coche cocina cofre cola collar cometa copa corazón corona correo corte cruz cuadro cuchara cuello cuento cuerda cuerno cueva cuna dado dedo diamante diente disco doctor dragón ducha duende dulce eco enchufe escalera escoba escudo espejo espina espuma estrella estufa faro fideo fiesta flecha flor fondo foto freno fruta fuego fuente gallo gancho gato gigante globo gol goma gorra gota grano grillo guante guitarra gusano hacha hada helado hielo hilo hoja hongo horno hotel hueso huevo humo imán isla jabón jardín jaula jirafa joya jugo juez ladrillo ladrón lágrima lámpara lana lápiz lata lava leche lechuga lengua lente león libro limón línea llave lluvia lobo loro lupa luna luz madera maestro maíz mancha manga mano manta manzana mapa mar marca marco martillo máscara masa médico mesa metal miel mina moneda mono montaña mosca motor muela mueble muñeca muralla museo música nariz nave nido niebla nieve novia nube nudo nuez oficina ojo olla onda oreja oro oso pala palma pan pantalla papel parque pasto pata pato payaso peine pelota perla perro pez piano pico pie piedra pila piloto pincel pino pintura pirata piso pista pizarra planta plata playa plaza plomo pluma polo polvo pozo premio prensa puente puerta puerto pulga pulpo punta queso radio raíz rama rana rayo red regla reina reloj remo resorte rey río robot roca rosa rueda ruta sal salsa salto sangre sapo sartén seda selva semana serpiente siesta silla sirena sobre sol soldado sombra sombrero sopa sótano suelo sueño tabla taladro tambor tanque tapa tarjeta taza té techo tela templo tenedor tesoro tiburón tienda tierra tigre tijera timbre tinta títere tiza toalla torre torta tractor trampa trébol tren trompeta tronco trono trueno tubo turco uña uva vaca valija vampiro vaso vela veneno ventana verano vestido viento villano vino volcán yoga yogur zapato zorro"
).split(" ").filter((p) => p.length <= 9);

/** Palabra → dibujo que la acompaña (opcional). */
export const TEMATICAS: Record<Exclude<Tema, "clasica">, Record<string, string | null>> = {
  marvel: { escudo: "shield", martillo: "hammer", araña: "spider", trueno: "high-voltage", capa: "man-superhero", guante: "gloves", armadura: null, héroe: "man-superhero", villano: null, máscara: null, hormiga: null, pantera: null, viuda: null, gema: "ring", arquero: null, hielo: "snowflake", planeta: "ringed-planet", nave: "rocket", gigante: null, magia: "magic-wand" },
  potter: { varita: "magic-wand", búho: "owl", escoba: "broom", poción: "alembic", castillo: "castle", ciervo: "deer", capa: null, copa: "trophy", tren: "locomotive", serpiente: "snake", león: null, dragón: null, piedra: null, espejo: null, cicatriz: null, bosque: null, araña: "spider", vela: "candle", libro: null, fantasma: "ghost", mago: null, gigante: null },
  floripa: { ola: "water-wave", samba: "maracas", coco: "coconut", playa: "beach-with-umbrella", surf: "person-surfing", barco: "sailboat", caipi: "cocktail-glass", palmera: "palm-tree", loro: "parrot", cangrejo: "crab", duna: null, coxinha: null, ojota: null, bikini: null, fútbol: "soccer-ball", puente: null, isla: null, resaca: null, avión: "airplane", mojito: null, arena: null, laguna: null },
};
export const DIBUJOS_TEMA: Record<Exclude<Tema, "clasica">, string[]> = {
  marvel: ["shield", "hammer", "spider", "high-voltage", "ringed-planet", "rocket", "ring"],
  potter: ["magic-wand", "owl", "broom", "alembic", "castle", "deer", "locomotive", "snake", "candle", "ghost"],
  floripa: ["water-wave", "coconut", "sailboat", "palm-tree", "parrot", "crab", "cocktail-glass", "airplane", "soccer-ball"],
};
