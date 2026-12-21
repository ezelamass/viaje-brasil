-- Datos de la previa sacados del chat "Brasil 2027" (export del 21/12/2026).
-- Sin dirección de la casa, CBU/alias, teléfonos ni documentos (brief).
begin;
update viaje.trip set chat_url = 'https://www.airbnb.com/l/ffh5Ep2e', departs_at = '2027-01-03 05:29:00-03' where id = 1;

insert into viaje.info (sort, icon, title, body) values
(10, 'plane', 'Ida · dom 3 de enero', 'Vuelo de las 5:29 desde Ezeiza (JetSMART). Llega a Floripa tipo 7:30. Salir de casa tipo 3 am.'),
(20, 'home', 'Check-in a las 15 h', 'Entre que llegamos y el check-in: desayuno, súper (agua incluida) y la playa más cerca. Los detalles de la casa están en el viaje de Airbnb.'),
(30, 'plane', 'Vuelta · dom 10 de enero', 'JA 3825, 15:10 → 17:27. Juan y Cande vuelven el 13; Eze, el 14.'),
(40, 'luggage', 'Equipaje', 'Solo mochila: nadie saca carry on. Líquidos de menos de 100 ml. Traer adaptadores (todos los que tengamos), pastillas para mosquitos y cada uno mínimo 1 bolsa de tela.'),
(50, 'food', 'Se compra allá', 'Shampoo, acondicionador, protector solar, Off y pasta de dientes.'),
(60, 'wallet', 'Plata', 'Bajarse ARQ para pagar en reales. Con 1 USD te dan unos 6 reales: está todo más barato.'),
(70, 'sun', 'Fiestas', 'Festa Candela: jueves 7 de enero. Wasabi Jacks: entrada free hasta las 23 h (algunos ya sacaron).');

insert into viaje.itinerary (block, period, kind, title, notes, confirmed) values
(1, 'dia', 'otro', 'Llegada: súper + playa cerca', 'Check-in a las 15 h. Antes: desayunar, súper y la playa más cerca.', true),
(5, 'noche', 'salida', 'Festa Candela', 'Jueves 7 de enero.', false);
insert into viaje.itinerary (block, period, kind, title, duration_min, place, notes, confirmed) values
(null, 'dia', 'playa', 'Dunas de Ingleses', null, 'Dunas dos Ingleses', null, false),
(null, 'dia', 'playa', 'Praia Brava', 30, 'Praia Brava Florianópolis', 'A 25–35 min.', false),
(null, 'dia', 'trilha', 'Trilha Costa do Moçambique', null, 'Praia do Moçambique', 'Se camina por la playa Moçambique hasta Santinho.', false);

update viaje.itinerary set cost_brl_cents = 14000, place = 'Canasvieiras Florianópolis',
  notes = 'Sale de Canasvieiras. 2 h: R$ 140; 4 h (experiencia completa): R$ 190. Hay que reservar.'
  where title = 'Barco pirata + centrinho de Ingleses' and deleted_at is null;
update viaje.itinerary set cost_brl_cents = 35000,
  notes = 'Saliendo de Armação: R$ 350 desde el 1/1 (R$ 300 del 25 al 31/12). Desde Barra da Lagoa: R$ 420. Seña de R$ 50 por persona, el resto el día del tour. Plazas limitadas: reservar ya.'
  where title = 'Isla Campeche' and deleted_at is null;
update viaje.itinerary set notes = 'Un día, sin definir. Wasabi Jacks: entrada free hasta las 23 h.'
  where title = 'Boliche' and deleted_at is null;
commit;
