-- Carga inicial (sección 8 del brief). Se corre una vez, después de viaje.sql.
begin;
set local search_path = viaje;

insert into teams values ('azul','Azul'),('verde','Verde'),('amarillo','Amarillo');
insert into members values
  ('luli','Luli','azul'),('mica','Mica','azul'),('moli','Moli','azul'),('juan','Juan','azul'),
  ('benito','Benito','verde'),('fausti','Fausti','verde'),('sofi','Sofi','verde'),('eze','Eze','verde'),
  ('cande','Cande','amarillo'),('tade','Tade','amarillo'),('asconita','Asconita','amarillo'),('luan','Luana','amarillo');

-- Cotización inicial: dólar cripto venta 1.748,64 (21/12/2026) ÷ 5,7.
insert into trip values (1, 'Floripa 2027', '2027-01-03', '2027-01-10',
  '2027-01-10 20:00 America/Sao_Paulo', 306.78);

insert into trip_days select b, date '2027-01-02' + b from generate_series(1, 8) b;

-- Datos sacados de la web en diciembre de 2026: todo sin confirmar.
insert into itinerary (block, period, kind, title, place, duration_min, difficulty, how_to_get, notes, source_url) values
  (4, 'dia', 'playa', 'Barra da Lagoa + piletas naturales', 'Piscinas naturais Barra da Lagoa', 15, 'facil',
   'Caminata de 15'' hasta las piletas.', 'No hay arena: se entra desde las piedras, con cuidado.',
   'https://www.grupodicas.com/passeios-em-florianopolis');
insert into itinerary (block, period, kind, title) values (4, 'noche', 'salida', 'Salida de noche');
insert into itinerary (kind, title, place, notes, source_url) values
  ('barco', 'Isla Campeche', 'Ilha do Campeche',
   'Reservar ya. Tope de 800 personas por día. Autorización municipal R$ 35 por persona. Barco aparte: desde R$ 190 (Armação) o R$ 250 (Barra da Lagoa), precio de referencia de mitad de 2026.',
   'https://guia.melhoresdestinos.com.br/praia-do-campeche-florianopolis.html');
insert into itinerary (kind, title, place, duration_min, duration_max, difficulty, how_to_get, bring, notes, source_url) values
  ('trilha', 'Lagoinha do Leste', 'Praia da Lagoinha do Leste', 60, 90, 'dificil',
   'Desde Pântano do Sul: 2,2 km de ida, empinada.', 'Agua, repelente y comida.',
   'La playa que dijo Juan. El doc dice «Lagoinha do Loeste».', 'https://www.komoot.com/highlight/524262');
insert into itinerary (kind, title, place, duration_min, difficulty, how_to_get, source_url) values
  ('trilha', 'Santinho + Morro das Aranhas', 'Trilha Morro das Aranhas', 90, 'media',
   'Subida de 1,4 km, con sombra.', 'https://www.nsctotal.com.br/?p=7812232'),
  ('trilha', 'Lagoinha do Norte + Morro do Rapa', 'Trilha Morro do Rapa', 90, null,
   '2,8 km de ida, termina en Praia Brava.', 'https://quantocustaviajar.com/blog/trilha-do-morro-do-rapa-em-florianopolis');
insert into itinerary (kind, title, place, notes) values
  ('playa', 'Praia do Moçambique', 'Praia do Moçambique', 'Cerca de la casa, según el doc.'),
  ('playa', 'Praia dos Ingleses', 'Praia dos Ingleses', null),
  ('barco', 'Barco pirata + centrinho de Ingleses', 'Ingleses Florianópolis', 'Falta precio y horario.'),
  ('otro', 'Trillas desde la casa / día chill', null, 'Intercalar.'),
  ('salida', 'Boliche', null, 'Un día, sin definir.');

insert into shopping (category, name)
select 'comidas', x from unnest(array['Fideos','Salsa','Queso','Crema','Arroz','Atún','Verduras','Huevos','Mayonesa','Aceite','Sal','Azúcar','Pizza','Cervezas','Cachaça','Pechuga de pollo / carne','Patys','Pan de hamburguesa','Jamón','Tapioca para rapiditas','Choclo en lata','Lentejas','Medallones de merluza','Papas fritas']) x
union all
select 'desayuno', x from unnest(array['Manteca','Pan lactal','Jamón (pack)','Queso (pack)','Café','Leche','Yogurt','Té','Nesquik','Cereales','Frutas','Clight','Queso untable','Yerba','Galles','Premezclas de bizcochuelo']) x
union all
select 'higiene', x from unnest(array['Shampoo','Acondicionador','Protector solar','Off','Pasta de dientes']) x;
commit;
