// Frases para hablar con la gente de allá. El audio de cada una es src/assets/frases/<id>.mp3 (scripts/frases.mjs).
// `suena` está escrito para leerlo como lo leería alguien de Buenos Aires.
export type Frase = { id: string; es: string; pt: string; suena: string; nota?: string };

export const FRASES: { tema: string; frases: Frase[] }[] = [
  {
    tema: "Lo básico",
    frases: [
      { id: "oi-tudo-bem", es: "Hola, ¿todo bien?", pt: "Oi, tudo bem?", suena: "ói, túdu beñ" },
      { id: "bom-dia", es: "¡Buen día!", pt: "Bom dia!", suena: "bon dyía" },
      { id: "boa-noite", es: "¡Buenas noches!", pt: "Boa noite!", suena: "bóa nóichi" },
      { id: "obrigado", es: "Gracias", pt: "Obrigado. Obrigada.", suena: "obrigádu, obrigáda", nota: "Los varones dicen obrigado; las mujeres, obrigada." },
      { id: "com-licenca", es: "Permiso", pt: "Com licença.", suena: "kon lisénsa" },
      { id: "desculpa", es: "¡Perdón!", pt: "Desculpa!", suena: "dyiskúlpa" },
      { id: "nao-entendi", es: "No entendí. ¿Podés repetir?", pt: "Não entendi. Pode repetir?", suena: "naun entendyí, pódyi jepechír" },
      { id: "mais-devagar", es: "¿Podés hablar más despacio?", pt: "Pode falar mais devagar?", suena: "pódyi falár máis dyivagár" },
      { id: "nao-falo", es: "No hablo portugués", pt: "Eu não falo português.", suena: "éu naun fálu portugués" },
      { id: "somos-argentinos", es: "Somos de Argentina", pt: "A gente é da Argentina.", suena: "a yénchi é da aryenchína", nota: "«A gente» es la forma común de decir nosotros." },
      { id: "tchau", es: "¡Chau, hasta mañana!", pt: "Tchau, até amanhã!", suena: "cháu, até amañán" },
    ],
  },
  {
    tema: "Comer y tomar",
    frases: [
      { id: "mesa", es: "¿Hay mesa para doce?", pt: "Tem mesa pra doze?", suena: "teñ méza pra dózi" },
      { id: "cardapio", es: "¿Me traés la carta?", pt: "Pode trazer o cardápio?", suena: "pódyi trazér u kardápiu" },
      { id: "recomenda", es: "¿Qué me recomendás?", pt: "O que você recomenda?", suena: "u ki vosé jekoménda" },
      { id: "cerveja", es: "Una cerveza bien fría, por favor", pt: "Uma cerveja bem gelada, por favor.", suena: "úma servéya beñ yeláda, por favór" },
      { id: "caipirinha", es: "Dos caipiriñas de lima, por favor", pt: "Duas caipirinhas de limão, por favor.", suena: "dúas kaipiríñas dyi limáun, por favór", nota: "«Limão» es nuestra lima verde." },
      { id: "agua", es: "Un agua sin gas, por favor", pt: "Uma água sem gás, por favor.", suena: "úma água señ gas, por favór" },
      { id: "gelo", es: "Más hielo, por favor", pt: "Mais gelo, por favor.", suena: "máis yélu, por favór" },
      { id: "sem-carne", es: "¿Tenés algo sin carne?", pt: "Tem alguma coisa sem carne?", suena: "teñ algúma kóiza señ kárni" },
      { id: "camarao", es: "¿Esto tiene camarones?", pt: "Isso tem camarão?", suena: "ísu teñ kamaráun" },
      { id: "delicia", es: "¡Está riquísimo!", pt: "Tá uma delícia!", suena: "tá úma delísia" },
      { id: "conta", es: "La cuenta, por favor", pt: "A conta, por favor.", suena: "a kónta, por favór" },
      { id: "servico", es: "¿El servicio está incluido?", pt: "O serviço tá incluso?", suena: "u servísu tá inklúzu", nota: "Suele venir un 10 % sumado en la cuenta." },
    ],
  },
  {
    tema: "Comprar",
    frases: [
      { id: "quanto-custa", es: "¿Cuánto cuesta?", pt: "Quanto custa?", suena: "kuántu kústa" },
      { id: "caro", es: "Está caro. ¿Me hacés un descuento?", pt: "Tá caro. Faz um desconto?", suena: "tá káru, fáis un deskóntu" },
      { id: "cartao", es: "¿Aceptás tarjeta?", pt: "Aceita cartão?", suena: "aséita kartáun" },
      { id: "pix", es: "¿Aceptás Pix?", pt: "Aceita Pix?", suena: "aséita píks" },
      { id: "troco", es: "¿Tenés cambio de cien?", pt: "Tem troco pra cem?", suena: "teñ tróku pra señ" },
      { id: "so-olhando", es: "Solo estoy mirando", pt: "Só tô olhando.", suena: "só to oliándu" },
      { id: "vou-levar", es: "Me llevo este", pt: "Vou levar esse.", suena: "vou levár ési" },
      { id: "sacola", es: "¿Tenés una bolsa?", pt: "Tem uma sacola?", suena: "teñ úma sakóla" },
      { id: "carvao", es: "¿Dónde hay carbón para el asado?", pt: "Onde tem carvão pro churrasco?", suena: "óndyi teñ karváun pru shujásku" },
    ],
  },
  {
    tema: "Playa y calle",
    frases: [
      { id: "banheiro", es: "¿Dónde está el baño?", pt: "Onde fica o banheiro?", suena: "óndyi fíka u bañéiru" },
      { id: "como-chego", es: "¿Cómo llego a la playa?", pt: "Como eu chego na praia?", suena: "kómu éu shégu na práia" },
      { id: "longe", es: "¿Es lejos? ¿Se puede ir a pie?", pt: "É longe? Dá pra ir a pé?", suena: "é lónyi, dá pra ir a pé" },
      { id: "cadeira", es: "¿Cuánto sale alquilar silla y sombrilla?", pt: "Quanto é pra alugar cadeira e guarda-sol?", suena: "kuántu é pra alugár kadéira i guárda sóu" },
      { id: "nadar", es: "¿Es peligroso nadar acá?", pt: "É perigoso nadar aqui?", suena: "é perigózu nadár akí" },
      { id: "onibus", es: "¿Este colectivo va al centro?", pt: "Esse ônibus vai pro centro?", suena: "ési ónibus vai pru séntru" },
      { id: "parar-aqui", es: "¿Podés parar acá, por favor?", pt: "Pode parar aqui, por favor?", suena: "pódyi parár akí, por favór" },
      { id: "que-horas", es: "¿A qué hora cierra?", pt: "Que horas fecha?", suena: "ki óras fésha" },
      { id: "foto", es: "¿Nos sacás una foto?", pt: "Pode tirar uma foto da gente?", suena: "pódyi chirár úma fótu da yénchi" },
    ],
  },
  {
    tema: "Charlar",
    frases: [
      { id: "nome", es: "¿Cómo te llamás?", pt: "Qual é o seu nome?", suena: "kuáu é u séu nómi" },
      { id: "prazer", es: "¡Un gusto conocerte!", pt: "Prazer em te conhecer!", suena: "prazér eñ chi koñesér" },
      { id: "daqui", es: "¿Sos de acá?", pt: "Você é daqui?", suena: "vosé é dakí" },
      { id: "festa", es: "¿Dónde hay una buena fiesta hoy?", pt: "Onde tem uma festa boa hoje?", suena: "óndyi teñ úma fésta bóa óyi" },
      { id: "que-legal", es: "¡Qué copado!", pt: "Que legal!", suena: "ki legáu" },
      { id: "saude", es: "¡Salud! (al brindar)", pt: "Saúde!", suena: "saúdyi" },
    ],
  },
  {
    tema: "Ayuda",
    frases: [
      { id: "ajuda", es: "¿Me podés ayudar?", pt: "Pode me ajudar?", suena: "pódyi mi ayudár" },
      { id: "medico", es: "Necesito un médico", pt: "Preciso de um médico.", suena: "presízu dyi un médyiku" },
      { id: "celular", es: "Perdí mi celular", pt: "Perdi meu celular.", suena: "perdyí méu selulár" },
    ],
  },
];
