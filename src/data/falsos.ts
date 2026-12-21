// Falsos amigos: se escriben parecido y significan otra cosa. Los que más se cruzan en un viaje.
export const FALSOS: { pt: string; es: string; ojo: string }[] = [
  { pt: "esquisito", es: "raro, extraño", ojo: "No es «exquisito» (eso es gostoso, delicioso)." },
  { pt: "rato", es: "ratón", ojo: "«Un rato» se dice um pouco, um tempo." },
  { pt: "polvo", es: "pulpo", ojo: "«Polvo» es pó." },
  { pt: "exquisito", es: "—", ojo: "No existe: decí gostoso o delicioso." },
  { pt: "embaraçada", es: "avergonzada", ojo: "«Embarazada» es grávida." },
  { pt: "cena", es: "escena", ojo: "«Cena» (comida) es jantar." },
  { pt: "borracha", es: "goma de borrar", ojo: "«Borracho» es bêbado." },
  { pt: "apelido", es: "apodo", ojo: "«Apellido» es sobrenome." },
  { pt: "largo", es: "ancho", ojo: "«Largo» es comprido." },
  { pt: "cadeira", es: "silla", ojo: "«Cadera» es quadril." },
  { pt: "oficina", es: "taller mecánico", ojo: "«Oficina» es escritório." },
  { pt: "pegar", es: "agarrar, tomar", ojo: "«Pegar» (golpear) es bater." },
  { pt: "ninho", es: "nido", ojo: "«Niño» es menino, criança." },
  { pt: "assinatura", es: "firma", ojo: "«Asignatura» es matéria." },
  { pt: "talher", es: "cubierto", ojo: "«Taller» es oficina." },
  { pt: "presunto", es: "jamón", ojo: "«Presunto» (supuesto) es suposto." },
  { pt: "salsa", es: "perejil", ojo: "«Salsa» es molho." },
  { pt: "sobremesa", es: "postre", ojo: "La sobremesa nuestra no tiene palabra: ficar conversando na mesa." },
  { pt: "copo", es: "vaso", ojo: "«Copo» de nieve es floco." },
  { pt: "vaso", es: "inodoro, maceta", ojo: "«Vaso» para tomar es copo." },
  { pt: "brincar", es: "jugar, bromear", ojo: "«Brincar» (saltar) es pular." },
  { pt: "propina", es: "coima", ojo: "«Propina» (al mozo) es gorjeta." },
  { pt: "fechar", es: "cerrar", ojo: "No tiene que ver con fechas (datas)." },
  { pt: "acordar", es: "despertarse", ojo: "«Acordar» un plan es combinar." },
];

/** El falso amigo que coincide con la búsqueda, si hay. */
export const falsoDe = (n: string, norm: (s: string) => string) => FALSOS.find((f) => norm(f.pt) === n || norm(f.es.split(",")[0]) === n);
