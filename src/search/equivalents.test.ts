import { afterEach, describe, expect, it, vi } from 'vitest';
import { like, recommend } from './testSearch';

const criteriaFor = (query: string) => [...recommend(query).criteria].sort();

/** La primera frase de cada grupo es la forma más sencilla de pedirlo. Las demás piden lo mismo. */
const GROUPS = [
  // Estatura.
  [
    'mido 1,65',
    'mido 165 centímetros',
    'mi estatura es de 165 centimetros',
    'soy un chico de 165 centímetros',
    'mido 1 metro 65 cm',
    'mido 1m 65cm',
    'mido un metro y 65 centímetros',
    'mido 1,65 y pico',
    'mido 165 y pico',
  ],
  ['naked de 600 cc', 'naked de 600 centímetros', 'naked cilindrada 600'],
  // Cifras sin unidad que solo pueden indicar kilos.
  [
    'trail de 90 cv y menos de 210 kg',
    'trail de 90 cv y menos de 210',
    'trail de 90 caballos, menos de 210 en orden de marcha',
  ],
  ['trail de 800 cc y menos de 220 kg', 'trail de 800, menos de 220'],
  ['naked de menos de 250 cc', 'naked de menos de 250'],
  // Se pide «más de lo mismo» respecto a la moto actual.
  [
    'tengo una cb500f y quiero mas potencia con el mismo peso',
    'tengo una cb500f y quiero mas potencia pero que pese parecido',
    'tengo una cb500f y quiero mas potencia con un peso similar',
  ],
  [
    'tengo una mt07 y quiero algo con la misma velocidad',
    'tengo una mt07 y quiero algo igual de rapido',
  ],
  [
    'una con el mismo precio que la z900 pero mas ligera',
    'una que cueste lo mismo que la z900 pero mas ligera',
  ],
  // Circular a 120 indica una velocidad y no una cilindrada.
  ['para ir por autopista', 'que pueda ir por autopista a 120'],
  ['electrica', 'que no tenga que echarle gasolina'],
  // La palabra que acompaña a la cifra determina la unidad.
  [
    'trail de 100 cv y 220 kg',
    'trail de 100 cv y 220 de peso',
    'trail, potencia 100, peso 220',
  ],
  ['trail con asiento de menos de 830 mm', 'trail con menos de 830 de asiento'],
  [
    'naked que corra mas de 200 km/h y pese menos de 200 kg',
    'naked con velocidad punta de mas de 200 y menos de 200 kilos',
  ],
  ['electrica con 150 km de autonomia', 'electrica que haga 150'],
  ['naked de mas de 100 cv', 'naked de mas de 100'],
  [
    'custom que no sea harley ni bmw',
    'custom de cualquier marca menos harley y bmw',
    'custom aparte de harley y bmw',
  ],
  ['scooter de 350', 'scooter de tres cientos cincuenta'],
  [
    'algo parecido a la tmax pero mas ligero',
    'de mi tmax me gusta todo menos el peso',
  ],
  // La moto actual y sus características no se piden.
  [
    'tengo una mt07 y quiero mas potencia',
    'mi actual moto es una mt07 y quiero mas potencia',
    'conduzco una mt07 y quiero mas potencia',
    'ahora mismo tengo una mt07, quiero mas potencia',
  ],
  [
    'tengo una z900 y quiero una trail',
    'la z900 me vibra mucho, quiero una trail',
  ],
  [
    'tengo una z900 y quiero una trail con cardan',
    'mi z900 tiene cadena, quiero una trail con cardan',
    'mi z900 es una naked de 4 cilindros, quiero una trail con cardan',
    'de la z900 quiero pasar a una trail con cardan',
    'llevo cinco años con una z900 y quiero una trail con cardan',
    'estoy cansado de mi z900, quiero una trail con cardan',
  ],
  [
    'mi mt07 se queda corta, quiero mas potencia',
    'la mt07 me sabe a poco, quiero mas potencia',
    'a mi mt07 le falta potencia, quiero mas potencia',
  ],
  // Una característica indiferente no se pide.
  [
    'scooter barato',
    'scooter barato, electrico o de gasolina, me da igual',
    'scooter barato, me da igual que sea electrico o de gasolina',
    'scooter barato, tanto electrico como de gasolina',
  ],
  [
    'naked, si puede ser yamaha',
    'naked, prefiero yamaha pero si no hay me vale cualquiera',
    'naked, prefiero yamaha aunque me vale otra',
  ],
  [
    'naked ligera',
    'naked, mejor ligera que potente',
    'naked, prefiero que sea ligera a que sea potente',
    'naked, me importa mas que sea ligera que que sea potente',
  ],
  // Un límite rechazado se aplica a todo lo que se rechaza junto con él.
  [
    'ni custom ni scooter, hasta 200 kg',
    'no quiero scooter ni custom de mas de 200 kg',
    'no quiero una custom ni una scooter de mas de 200 kg',
    'no quiero custom, scooter ni nada de mas de 200 kg',
    'todo menos scooter y custom de mas de 200 kg',
  ],
  [
    'que no sea honda ni yamaha, hasta 10000 euros',
    'no quiero una honda ni una yamaha de mas de 10000 euros',
  ],
  ['ni trail ni naked, desde 70 cv', 'ni trail ni naked de menos de 70 cv'],
  [
    'no quiero trail de mas de 200 kg',
    'no me interesan las trail de mas de 200 kg',
    'no me convence una trail de mas de 200 kg',
  ],
  ['que no tenga mas de 10 años', 'que no sea mas vieja de 10 años'],
  // Quien va de pasajero no necesita llegar al suelo.
  [
    'llevar pasajero',
    'mi mujer mide 1,60 y va detras',
    'mi pareja mide 1.58 y viene detras',
    'mi novia se monta detras',
  ],
  ['viajar con mi mujer detras', 'viajar y mi mujer detras'],
  [
    'campo y carretera',
    '80 carretera 20 campo',
    '90 asfalto 10 campo',
    '50 50 campo y carretera',
  ],
  ['trail 650', 'trai 650'],
  // Con el carnet de coche, una 125 exige tres años de antigüedad.
  [
    'carnet de coche de hace 2 años',
    'carnet de coche con menos de 3 años',
    'llevo 2 años con el b',
    'tengo carnet de coche desde 2025',
    'saque el b el año pasado',
    'tengo 18 años y el b',
    'con el b recién sacado',
    'carnet b reciente',
    'tengo el b, me lo saqué hace un año',
    'con el b de menos de tres años',
    'llevo 8 meses con el b',
    'llevo 30 meses con el b',
    'llevo 35 meses con el b',
    'llevo unos 32 meses con el b',
    'aún no hace tres años que tengo el b',
    'tengo carnet de coche desde marzo',
    'tengo carnet de coche desde marzo, hace 8 meses',
    'saqué el carnet de coche este verano',
  ],
  [
    'scooter, carnet de coche',
    'scooter, llevo 20 años con el b',
    'scooter, carnet de coche desde 2015',
    'scooter, carnet de coche desde marzo de 2015',
    'scooter, llevo 36 meses con el b',
    'scooter, carnet de coche desde marzo de hace 3 años',
    'scooter, carnet de coche desde marzo, hace 10 años',
  ],
  ['scooter, carnet am', 'scooter para mi hija con el am'],
  // La edad corresponde a la moto y no a quien conduce.
  [
    'z900 de 2011',
    'z900 de 15 años',
    'una z900 de 15 años',
    'busco una z900 de 15 años',
  ],
  ['r1 de 2006', 'r1 de 20 años'],
  [
    'tengo una z900 y quiero una trail',
    'tengo una hornet de 16 años y quiero una trail',
    'tengo una vespa de 12 años y quiero una trail',
  ],
  ['una z900', 'una z900 con 3 años de permiso'],
  [
    'para mi hijo de 9 años, de cross',
    'para mi hijo de 9, de cross',
    'mi hijo tiene 9 y quiere una de cross',
  ],
  ['llevar pasajero, naked', 'naked para llevar a mi hijo de 8 años detras'],
  ['naked, llevar pasajero', 'naked para dos'],
  // Los dos cascos se guardan y no indican que vayan dos personas.
  ['naked', 'naked con sitio para dos cascos'],
  ['naked', 'tengo una hija de 9 que quiere venir detras, naked'],
  // El carnet.
  ['moto de carretera, carnet a2', 'moto de carretera a2'],
  ['naked, carretera, carnet a2', 'naked carretera a2'],
  ['trail para carretera, carnet a2', 'trail para carretera a2'],
  ['moto turismo, carretera, carnet a2', 'moto turismo carretera a2'],
  // Con el artículo, la A-2 es la autovía.
  ['voy por la carretera', 'voy por la carretera a2'],
  ['voy por carretera', 'voy por carretera a2'],
  ['naked, hago mucha carretera', 'naked, hago mucha carretera a2'],
  ['naked, carretera madrid burgos', 'naked, carretera a1 madrid burgos'],
  ['naked para autovia', 'naked autovia a2'],
  // Quien trabaja en el campo no circula entre el tráfico.
  ['trail, campo', 'trail para trabajar en el campo'],
  ['trail', 'trail para trabajar en la finca'],
  ['potencia tranquila, asfalto', 'asfalto pero sin mucha potencia'],
  // Quien ya llega al suelo no pide un asiento bajo.
  ['trail', 'trail, pongo los pies en el suelo sin problema'],
  ['trail', 'trail, no me importa no llegar con los dos pies al suelo'],
  // Solo la primera moto propia es de principiante.
  ['naked 125', 'la primera 125 que tuve me gusto, naked'],
  ['quiero una honda', 'mi primera eleccion seria una honda'],
  // Con guion también. El carnet no se escribe así.
  ['naked, mucha carretera y ciudad', 'naked, mucha carretera A-1 y ciudad'],
  ['carretera madrid zaragoza naked', 'carretera a-2 madrid zaragoza naked'],
  [
    'naked, tengo el carnet a2',
    'naked, llevo un año con el a2',
    'naked, me saco el a2',
  ],
  [
    'naked, tengo el carnet a',
    'naked, tiene el a de toda la vida',
    'naked, me saco el a el mes que viene',
    'naked, con el a recien sacado',
  ],
  ['trail, tengo el carnet a', 'trail y a'],
  // Rechazos.
  [
    'trail que no sea bmw',
    'trail excluyendo bmw',
    'trail, huyo de bmw',
    'trail, bmw ni verla',
    'trail, bmw no que son caras',
  ],
  [
    'touring con cardan, no quiero cadena',
    'touring con cardan, estoy harto de engrasar la cadena',
  ],
  ['4 cilindros en linea y que no sea motor en v', '4 en linea, ni una v4'],
  // Características que se quieren conservar.
  [
    'algo de mas de 500 cc que sea deportiva',
    'algo de mas de 500 cc sin dejar de ser deportiva',
  ],
  ['quiero una yamaha', 'quiero seguir en yamaha'],
  [
    'naked, si puede ser bicilindrica',
    'naked, mejor bicilindrica, pero si es de tres tampoco pasa nada',
  ],
  ['scooter que corra mas de 140 km/h', 'scooter que ande mas de 140'],
  ['moto grande', 'con las motos pequeñas parezco un oso'],
  // Año y precio en la misma frase.
  [
    'naked desde 2010 hasta 6000 euros',
    'naked desde 2010, hasta 6000 euros',
    'naked de 2010 en adelante, hasta 6000 euros',
    'naked del dos mil diez en adelante, hasta seis mil euros',
  ],
  // Rechazos sin una coma detrás.
  [
    'no quiero custom, que gaste poco',
    'las custom no me gustan y que gaste poco',
    'las custom no y que gaste poco',
  ],
  ['v4, naked', 'naked v4'],
  ['naked de seiscientos', 'de seiscientos. naked'],
  ['trail que no sea bmw', 'sin contar las bmw, trail'],
  [
    'naked, si puede ser de dos cilindros',
    'naked, prefiero dos cilindros pero no me cierro',
  ],
  // Superlativos.
  ['la naked menos potente', 'la menos potente de las naked'],
  ['la trail menos alta', 'la menos alta de las trail'],
  [
    'la deportiva menos rapida',
    'la menos rapida de las deportivas',
    'la que menos corra de las deportivas',
  ],
  [
    'la naked mas barata',
    'la naked de menor precio',
    'la naked con el precio mas bajo',
  ],
  [
    'la naked que menos gasta',
    'la naked que gasta menos',
    'la naked con el consumo mas bajo',
    'la naked mas ahorradora',
    'la naked menos gastona',
  ],
  [
    'la trail mas ligera',
    'la trail que pesa menos',
    'que trail pesa menos',
    'la trail con el peso mas bajo',
  ],
  ['la deportiva mas rapida', 'la deportiva con mayor velocidad maxima'],
  ['la naked mas vendida', 'la naked que mas se vende'],
  // Rechazos.
  [
    'que no sea scooter',
    'los scooters no me van',
    'los scooters los descarto',
    'scooter descartado',
    'de scooters nada',
    'a excepcion de scooters',
    'scooter, no',
  ],
  ['no quiero honda ni bmw', 'honda y bmw no', 'honda no, bmw no'],
  ['no quiero cadena', 'que no sea por cadena', 'moto sin cadenas'],
  ['naked', 'de scooter a naked', 'quiero dejar el scooter y pasarme a naked'],
  // Límites.
  [
    'trail hasta 2005',
    'trail del 2005 o mas vieja',
    'trail que no sea posterior al 2005',
  ],
  ['trail hasta 2004', 'trail previa a 2005', 'trail anterior al 2005'],
  ['trail desde 2015', 'trail que no sea anterior al 2015'],
  ['clasica de los 90', 'clasica de los 90s', 'clasica de la decada de 1990'],
  ['trail desde 2016', 'trail que no pase de 10 años', 'trail maximo 10 años'],
  ['clasica hasta 1996', 'clasica de mas de 30 años'],
  [
    'naked de 6000 a 8000 euros',
    'naked minimo 6000 maximo 8000 euros',
    'naked minimo 6000, maximo 8000 euros',
  ],
  [
    'un cilindro o dos cilindros o tres cilindros',
    'menos de 4 cilindros',
    'tres cilindros o menos',
    'que no tenga mas de 3 cilindros',
  ],
  [
    'tres cilindros o cuatro cilindros o seis cilindros',
    'mas de 2 cilindros',
    'al menos 3 cilindros',
    'que no tenga menos de 3 cilindros',
  ],
  ['naked de menos de 190 kg', 'naked que pesa menos de 190'],
  [
    'naked de menos de 200 kg',
    'naked que pesara menos de 200 kg',
    'naked que pesase menos de 200 kg',
  ],
  ['consumo de hasta 4 litros', 'que haga 25 km con un litro'],
  ['deposito de mas de 15 litros', 'mas de 15 de deposito'],
  ['scooter hasta 125', 'scooter 125 max'],
  ['mas de 125 cc', 'tengo una 125 y quiero subir de cilindrada'],
  ['naked de 70 a 100 cv', 'naked con potencia entre 70 y 100 cv'],
  // Peticiones sin cifras.
  [
    'naked barata',
    'naked poco cara',
    'naked que cueste poco',
    'naked bien de precio',
    'naked con poco presupuesto',
    'naked, no me quiero gastar mucho',
  ],
  [
    'naked ligera',
    'naked poco pesada',
    'naked de bajo peso',
    'no quiero una naked que pese mucho',
  ],
  [
    'naked de bajo consumo',
    'naked ahorradora',
    'naked poco gastona',
    'no quiero una naked que gaste mucho',
  ],
  [
    'naked poco potente',
    'naked que corra poco',
    'naked nada potente',
    'naked con pocos caballos',
  ],
  [
    'naked potente',
    'naked que ande mucho',
    'naked que no sea lenta',
    'querria una naked potente',
  ],
  ['trail con asiento bajo', 'trail con poca altura', 'trail que sea baja'],
  ['trail alta', 'trail con asiento alto', 'trail que sea alta'],
  ['naked actual', 'naked a la venta', 'naked de ultima generacion'],
  ['naked no muy antigua', 'naked relativamente nueva'],
  ['naked anterior a 2005', 'naked vieja'],
  ['primera moto', 'tengo poca experiencia', 'me acabo de sacar el carnet'],
  // Quien empieza dice «mi primera scooter» y no «principiante». El tipo se sigue pidiendo.
  ['scooter, principiante', 'mi primera scooter', 'primer scooter'],
  ['125, principiante', 'primera 125', 'mi primera moto de 125'],
  ['naked, principiante, a2', 'primera naked con el a2'],
  ['custom, principiante', 'primera custom'],
  ['vespa, principiante', 'mi primera vespa'],
  [
    'ir al trabajo',
    'moto pa currar',
    'moto para trabajar',
    'moto para ir de compras',
  ],
  ['ligera', 'facil de aparcar'],
  ['llevar a mi hijo al cole', 'llevar a los niños al cole'],
  [
    'asiento bajo',
    'que llegue al suelo',
    'apoyar bien los pies en el suelo',
    'con los pies planos en el suelo',
    'llegar con los pies planos al suelo',
    'llegar con los pies bien apoyados al suelo',
    'que llegue con los dos pies al suelo',
    'con los dos pies al suelo',
    'no llego con los dos pies al suelo',
  ],
  ['naked', 'mi primera scooter fue una vespa y ahora quiero una naked'],
  ['ir con pasajero', 'ir acompañado', 'para mi pareja y para mi'],
  ['para circuito', 'para un track day'],
  ['bicilindrica', 'moto twin', 'moto con un par de cilindros'],
  ['cuatro cilindros', 'moto 4cil', 'moto cuatrocilindrica'],
  ['monocilindrica', 'moto mono', 'moto mono cilindrica'],
  ['electrica', 'moto a bateria', 'moto sin gasolina'],
  ['que no sea electrica', 'moto de gasolina'],
  ['honda o yamaha', 'honda si puede ser, y si no yamaha'],
  ['media cilindrada', 'que no sea ni grande ni pequeña'],
  [
    'naked que no sea honda ni yamaha',
    'naked, paso de honda y de yamaha',
    'naked, de honda y de yamaha no quiero saber nada',
    'naked, honda y yamaha fuera',
    'naked, de honda o yamaha nada',
  ],
  [
    'naked que no sea honda',
    'naked, honda ni de coña',
    'naked, no quiero saber nada de honda',
    'naked, la honda no la quiero ni regalada',
    'naked, y honda que ni aparezca',
    'naked, honda es la unica marca que no quiero',
    'naked, honda excluida',
    'naked, la honda no me dice nada',
  ],
  [
    'trail sin cadena',
    'trail, de cadena no quiero saber nada',
    'trail, paso de la cadena',
    'trail que no vaya con cadena',
  ],
  [
    'clasica, triumph si puede ser',
    'clasica, si es triumph mejor',
    'clasica, mejor triumph',
    'clasica de triumph, pero no es imprescindible',
  ],
  [
    'touring, si puede ser con cardan',
    'touring, preferiria cardan aunque no es imprescindible',
    'touring, por cardan mejor que por cadena',
  ],
  [
    'naked de 80 a 110 cv',
    'naked, no bajo de 80 cv ni subo de 110',
    'naked, mas de 110 cv no quiero, menos de 80 tampoco',
  ],
  ['naked hasta 100 cv', 'naked, el tope son 100 cv'],
  ['naked de 1995 a 1999', 'naked de antes del 2000 pero no anterior al 95'],
  ['naked facil de llevar', 'busco naked facil'],
  ['naked de 500 cc', 'nunca he cogido moto grande, naked de 500 cc'],
  ['4 cilindros o 6 cilindros', 'de 6 cilindros o 4'],
  [
    'tengo una mt07, busco mas potencia',
    'la que tengo es una mt07, busco mas potencia',
  ],
  ['trail', 'trail, no es necesario que lleve cardan'],
  ['la mas potente monocilindrica', 'monocilindrica mas potente'],
  ['la naked de 1000 mas potente', 'naked de 1000 mas potente'],
  ['scooter de 125 que menos gasta', 'que scooter de 125 gasta menos?'],
  ['autonomia minima de 400 km', 'moto con 400 km autonomia'],
  ['carnet a, naked', 'paso del a2 al a, naked'],
  ['carnet a2, naked', 'a2 desde 2024, naked'],
  ['moto de cross', 'moto de cross para mi hijo de 15 años'],
  ['como la mt07', 'rivales de la mt07', 'que se parezca a la mt07'],
  // Quien va de pasajero no conduce.
  ['viajar con mi hijo, trail', 'viajar con mi hijo de 9, trail'],
  // Si se tienen varios carnets, se aplica el que más motos permite.
  [
    'naked, carnet a2',
    'tengo 19 años y el b y el a2, naked',
    'llevo 2 años con el b y tengo el a2, naked',
    'tengo el a2 y en un año me saco el a, naked',
    'carnet a2 desde mayo de 2022, naked',
  ],
  ['naked, carnet a', 'tengo el b y el a, naked'],
  ['naked, carnet a1', 'tengo el a1 y en dos años el a2, naked'],
  ['naked', 'hace 2 años que tengo coche y me aburre, quiero una naked'],
  [
    'scooter 125, llevo 2 años con el carnet de coche',
    'acabo de sacarme el b, scooter 125',
    'me he sacado el carnet de coche este mes, scooter 125',
    'mi hija de 19 años tiene el b, scooter 125',
  ],
  ['scooter 125, carnet de coche', 'el b de hace 4 años, scooter 125'],
  [
    'scooter 125, carnet de coche',
    'llevo más de 20 años con el carnet de coche, scooter 125',
    'mi mujer lleva 19 años con el b, scooter 125',
    'mi carnet de coche es de 2008, scooter 125',
  ],
  [
    'scooter 125, llevo 2 años con el carnet de coche',
    'aun no tengo 3 años de carnet b, scooter 125',
  ],
  [
    'naked, carnet a2',
    'tuve el a1 y luego me saque el a2, naked',
    'no tengo el a1 pero en un año tendre el a2, naked',
  ],
  // Límites escritos como rechazo.
  [
    'que no sea scooter, hasta 200 kg',
    'no quiero ninguna scooter de mas de 200 kg',
    'fuera scooters y todo lo que pese mas de 200 kg',
  ],
  [
    'que no sea scooter, hasta 200 kg',
    'no quiero ni las scooter ni las de mas de 200 kg',
    'no quiero scooter o moto de mas de 200 kg',
  ],
  [
    'que no sea custom ni scooter, hasta 200 kg',
    'no quiero custom ni scooter que pesen mas de 200',
  ],
  // El «no» se refiere a otra cosa.
  [
    'naked de menos de 250 kg, no soy alto',
    'no soy alto y una naked de menos de 250 kg la manejo',
  ],
  [
    'que no sea custom, menos de 9000 euros',
    'nada de custom y lo que cueste menos de 9000 me vale',
  ],
  ['naked, hasta 100 cv', 'nada con mas de 100cv, naked'],
  ['naked, desde 60 cv', 'nada con menos de 60cv, naked'],
  [
    'naked de menos de 10 años',
    'nada de mas de 10 años, naked',
    'nada con mas de 10 años, naked',
  ],
  ['hasta 5000 euros, naked', 'mi mujer no me deja gastar mas de 5000, naked'],
  // El límite no pertenece al «no» anterior.
  [
    'naked de más de 100 cv, que no sea honda ni yamaha',
    'naked que no sea honda ni yamaha con más de 100 cv',
    'naked que no sea honda ni yamaha de más de 100 cv',
    'naked, no quiero honda ni yamaha con más de 100 cv',
  ],
  ['más de 70 cv', 'no llevo pasajero ni maletas con más de 70 cv'],
  [
    'naked o trail de más de 70 cv',
    'no soy experto, naked o trail de más de 70 cv',
  ],
  // Nadie rechaza una moto porque gaste o pese poco.
  [
    'que gaste menos de 5 litros, que no sea scooter ni custom',
    'que no sea scooter ni custom que gaste menos de 5 litros',
    'no quiero scooter ni custom de menos de 5 litros',
  ],
  [
    'menos de 200 kg, que no sea scooter ni custom',
    'no quiero scooter ni custom que pese menos de 200',
  ],
  [
    'más de 100 cv, que no sea scooter ni custom',
    'que no sea scooter ni custom de más de 100 cv',
    'no me gustan las scooter ni las custom más de 100 cv',
  ],
  [
    'que no sea honda, naked o trail de más de 70 cv',
    'no quiero honda, naked o trail de más de 70 cv',
  ],
  ['más de 500 cc', 'no hago autopista ni viajes de más de 500 cc'],
  ['trail por campo', 'trail para fuera del asfalto'],
  [
    'scooter 125, llevo 2 años con el carnet de coche',
    'scooter 125, tengo desde hace 2 años el carnet b',
    'scooter 125, tengo 20 años y el b',
    'scooter 125, tengo 19 años y el b',
  ],
  // Rechazar una moto por antigua, pesada o cara indica un máximo, con independencia de cómo se
  // exprese.
  [
    'naked de menos de 10 años',
    'naked, no quiero nada con más de 10 años',
    'naked, no quiero nada de más de 10 años',
  ],
  [
    'naked de hasta 200 kg',
    'naked, no quiero ninguna que pese más de 200 kg',
    'naked y todo lo que pese más de 200 kg me asusta',
  ],
  // Nadie rechaza una moto por barata: ese es el precio que se busca.
  [
    'que no sea scooter ni custom, de menos de 5000 euros',
    'que no sea scooter ni custom de menos de 5000 euros',
  ],
  [
    'tengo el a2, no quiero custom, hasta 200 kg',
    'tengo el a2, no quiero custom ni ninguna de más de 200 kg',
  ],
  // Se aplica el último carnet que se menciona.
  [
    'naked, tengo el carnet a',
    'llevo dos años con el a2 y me acabo de sacar el a, naked',
    'me saqué el a2 en 2020 y ahora tengo el a, naked',
  ],
  // También se tienen en cuenta los datos que aparecen entre la moto actual y la que se busca.
  [
    'naked, tengo el a2',
    'mi moto es de 2012 y tengo el a2, quiero una naked',
    'tengo una moto de 125 cc y me he sacado el a2 y quiero una naked',
  ],
  [
    'naked, soy bajita',
    'tengo una moto de 125 cc y soy bajita, quiero una naked',
  ],
  ['maxitrail para viajar', 'big trail para viajar'],
  [
    'naked de hasta 6000 euros',
    'naked, lo que pase de 6000 euros descartado',
    'naked y lo que cueste más de 6000 euros ni mirarlo',
  ],
  [
    'no quiero ninguna que pese más de 200 kg ni que cueste más de 6000 euros',
    'no quiero ninguna que pese más de 200 kg o cueste más de 6000 euros',
  ],
  // La edad de una moto usada no es la de quien la conduce.
  [
    `vespa 125 de ${new Date().getFullYear() - 19}, tengo el b`,
    'vespa 125 de 19 años, tengo el b',
  ],
  ['moto de más de 600 cc', 'mi moto es de 600 y quiero algo más grande'],
  ['naked que vibre poco', 'naked que no me vibre a 120'],
  [
    'yo mido 1,80 y mi novia 1,60, naked',
    'yo 180 y mi novia 160, naked',
    'yo mido 1,80 y ella 1,60, naked',
  ],
  [
    'que no sea scooter, de hasta 9000 euros',
    'no quiero scooter y lo que pase de 9000 euros tampoco',
  ],
  [
    'no quiero una moto pesada ni de más de 8000 euros',
    'no quiero una moto pesada o de más de 8000 euros',
  ],
  ['tengo el a1', 'el am no me sirve, tengo el a1'],
  ['naked de hasta 3000 euros', '3000 max, naked'],
  ['naked de más de 200 km/h', 'naked de más de 200 de punta'],
  ['naked, tengo el a2', 'naked, tengo el a dos'],
  ['naked de hasta 6500 euros', 'naked, hasta 6 mil 500'],
  // Con un carnet B de menos de tres años no se puede llevar una 125.
  [
    'scooter 125, llevo 2 años con el carnet de coche',
    'scooter 125, llevo el b 2 años',
    `scooter 125, el b desde mayo de ${new Date().getFullYear() - 1}`,
    'tengo una moto de 50 cc y tengo el b desde hace 2 años, quiero una scooter 125',
  ],
  // La moto actual no es la que se busca.
  ['naked', 'mi moto es de 2012, quiero una naked'],
  ['de 1000 cc', 'mi moto es de 600cc y quiero una de 1000 cc'],
  [
    'más de 40 cv',
    'tengo una moto de 125 cc con 15 cv y quiero una con más de 40 cv',
  ],
  [
    'menos de 170 kg',
    'tengo una moto de 300 cc que pesa 200 kg y quiero una de menos de 170 kg',
  ],
  [
    'trail',
    'tengo una moto de 125 cc tipo scooter y quiero una trail',
    'tengo una moto de 500 cc de 2010 con 50 cv y quiero una trail',
    'tengo una moto de 125 cc honda y quiero una trail',
    'tengo una moto de 125 cc que compré en 2015 y quiero una trail',
    'tengo una moto de 125 cc desde 2020, quiero una trail',
  ],
  [
    'naked, tengo el a2',
    'tengo una moto de 125 cc con 15 cv y tengo el a2 y quiero una naked',
  ],
  // Los datos de otra persona no describen la moto actual.
  [
    'scooter, para mi hija de 16 años',
    'tengo una moto de 125 cc y mi hija tiene 16 años y necesito una scooter',
  ],
  // El año no siempre corresponde al carnet, ni la edad a quien conduce.
  [
    'scooter 125, tengo el b',
    'scooter 125 con el carnet b en 2026',
    'scooter 125, 20 años con el carnet de coche',
  ],
  ['z900, tengo el b', 'z900 con 20 años y tengo el b'],
  [
    'scooter, llevo 1 año con el carnet de coche',
    `carnet b de ${new Date().getFullYear() - 1}, scooter`,
  ],
  // El carnet que todavía no se tiene no se aplica, salvo que la moto sea para entonces.
  [
    'naked, tengo el a1',
    'tengo el a1 pero me voy a sacar el a2, naked',
    'tengo el a1, el año que viene me saco el a2, naked',
    'tengo el a1 hasta que me saque el a2, naked',
    'con el a1 ahora y el a2 en un año, naked',
  ],
  [
    'scooter, tengo el b',
    'tengo el b y me saco el a2 en verano, scooter',
    'me voy a sacar el a2, ahora tengo el b, scooter',
  ],
  [
    'naked, tengo el a2',
    'tengo el a1 y ya me saqué el a2, naked',
    'tengo el b y me voy a sacar el a2, una naked para cuando lo tenga',
    'acabo de sacarme el b y me voy a sacar el a2, naked',
  ],
  [
    'naked de 500, tengo el a2',
    'tengo el b y me voy a sacar el a2, naked de 500',
  ],
  [
    'trail',
    'hago 7 mil 500 kms al año, trail',
    'corta a 11 mil 500 vueltas, trail',
    'corta a 11 mil revoluciones, trail',
  ],
  ['naked de 2020 y 15000 km', 'naked de 2020 y 15000 kilometros'],
  ['custom de 1800 cc', 'custom de 1 mil 800'],
  ['trail', 'trail para salir de asfalto'],
  [
    'trail con asiento bajo, de menos de 10 años',
    'trail de asiento bajo, que no tenga más de 10 años',
  ],
  [
    'hasta 6 litros a los 100, que gaste poco',
    'mi moto gasta 6 litros y quiero una que gaste menos',
  ],
  ['ligera', 'mi moto pesa 250 kg y quiero una mas ligera'],
  ['trail hasta 7500 euros', "7'5k trail"],
  ['naked, mido 1,70', "1'70 de altura, naked"],
  ['naked hasta 6500 euros', 'naked de 6mil quinientos'],
  ['scooter hasta 3500 euros', '3 mil 500 como mucho, scooter'],
  ['scooter entre 2000 y 3000 euros', 'scooter de 2000 a 3000'],
  ['naked de los años 2000 a 2010', 'naked de 2000 a 2010'],
  ['trail de entre 2 y 3 años', 'trail de 2 o 3 años'],
  // La estatura de quien va de pasajero no se tiene en cuenta para el asiento.
  [
    'trail con mi mujer detras',
    'mi mujer, que mide 1,60, va detras, trail',
    'llevo detras a mi mujer que mide 1,60, trail',
  ],
  ['que no sea harley, custom', 'custom que no sea harley porque son caras'],
];

describe('lo mismo dicho de otra forma', () => {
  it.each(
    GROUPS.flatMap(([simplest = '', ...others]) =>
      others.map((other) => [other, simplest]),
    ),
  )('«%s» es «%s»', (other, simplest) => {
    expect(criteriaFor(simplest)).not.toEqual([]);
    expect(criteriaFor(other)).toEqual(criteriaFor(simplest));
  });
});

describe('lo que se pide no se lee al revés', () => {
  it.each([
    ['quiero cambiar a una z900', ['Modelo: «z900»']],
    ['cambiar a una mt-07', ['Modelo: «mt 07»']],
    ['tengo 18 años, naked limitable', ['Limitable a A2', 'Tipo: naked']],
    ['naked para un chico de menos de 25 años', ['Tipo: naked']],
    ['naked, carnet de moto de hace 3 años', ['Tipo: naked']],
    [
      'yamaha mt que no sea la 07',
      ['Marca: Yamaha', 'Modelo: «mt»', 'Que no sea «mt07»'],
    ],
    [
      'naked de menos de 8000 euros, si puede ser la mt07',
      [
        'Modelo: «mt07», si puede ser',
        'Precio de tarifa en Países Bajos: menos de 8000 €',
        'Tipo: naked',
      ],
    ],
    [
      'mi novio mide 1,85 y yo 1,60',
      ['Estatura de 1,60 m, la tuya: asiento hasta 780 mm', 'Peso contenido'],
    ],
    [
      'yo mido 1,80 y mi hijo 1,60, la vamos a llevar los dos',
      ['Estatura de 1,60 m, la menor: asiento hasta 780 mm', 'Peso contenido'],
    ],
    [
      'carnet de coche desde el año pasado',
      ['Carnet de coche con menos de 3 años: solo ciclomotores y triciclos'],
    ],
    [
      'trail a2, la honda 500 me queda pequeña',
      [
        'Carnet A2',
        'Cilindrada: más de 500 cc',
        'Potencia propia del A2',
        'Que no sea «honda de 500»',
        'Tipo: trail',
      ],
    ],
  ])('«%s»', (query, criteria) => {
    expect(criteriaFor(query)).toEqual(criteria);
  });

  it('preferir una enduro no las manda al final', () => {
    const specs = { displacementCc: 450 };
    const bikes = [
      like('Honda', 'CB450', { category: 'naked', specs }),
      like('Honda', 'CRF450', { category: 'enduro', specs }),
    ];
    expect(
      recommend('moto de 450 cc, si puede ser enduro', bikes).candidates[0]
        ?.bike.model,
    ).toBe('CRF450');
  });

  it('un rechazo que no entiende no deja pedida la marca', () => {
    const { criteria, summary } = recommend(
      'naked, honda que ni me la enseñen',
    );
    expect(criteria).toEqual(['Tipo: naked']);
    expect(summary.join(' ')).toContain('«honda que ni me la ensenen»');
  });

  it('una excepción a lo que se descarta no se lee como otro descarte', () => {
    const { criteria, summary } = recommend(
      'no quiero scooter, salvo que sea electrico',
    );
    expect(criteria).toEqual(['Que no sea scooter']);
    expect(summary.join(' ')).toContain('las excepciones a lo que descartas');
  });

  it('sin salirse del A2 es para el A2', () => {
    const { criteria } = recommend(
      'llevo una mt07 y quiero algo mas ligero sin salirme del a2',
    );
    expect(criteria).toContain('Carnet A2');
  });

  it('las de aire y aceite cuentan como de aire', () => {
    const bikes = (['air', 'oil', 'liquid'] as const).map((cooling) =>
      like('Honda', cooling, { specs: { displacementCc: 1100, cooling } }),
    );
    const fulfilling = (query: string) =>
      recommend(query, bikes)
        .candidates.filter(({ misses }) => !misses.length)
        .map(({ bike }) => bike.model)
        .sort();
    expect(fulfilling('refrigerada por aire')).toEqual(['air', 'oil']);
    expect(fulfilling('que no sea refrigerada por aire')).toEqual(['liquid']);
  });

  it('la cifra de una pregunta que se contesta que no no se pide', () => {
    expect(
      recommend('me caben 300 kilos? no, quiero una que pese menos de 180 kg')
        .criteria,
    ).toEqual(['Peso en orden de marcha: menos de 180 kg']);
  });

  it('Kawasaki llama VN a la Vulcan de 900', () => {
    const bikes = [like('Kawasaki', 'VN900', {}), like('Kawasaki', 'Z900', {})];
    expect(
      recommend('kawasaki vulcan 900', bikes).candidates[0]?.bike.model,
    ).toBe('VN900');
  });

  it.each([
    ['tengo el a2, naked que no canse', 'Tipo: naked'],
    ['paso calor, scooter que no caliente las piernas', 'Tipo: scooter'],
  ])('en «%s» solo duda de lo que no entiende', (query, type) => {
    const { criteria, summary } = recommend(query);
    expect(criteria).toContain(type);
    expect(summary.join()).toContain('No se ha entendido «no ca');
  });

  it('no dice que falten ciclomotores eléctricos: le falta su velocidad', () => {
    const catalog = [
      like('Honda', 'EM1', {
        fuel: 'electric',
        category: 'scooter',
        specs: { weightKg: 95 },
      }),
    ];
    const { candidates } = recommend('ciclomotor electrico', catalog);
    expect(candidates).toHaveLength(1);
  });

  it('una GS a cambio de otra no es la GS Adventure', () => {
    expect(
      recommend('cambio mi bmw gs a una mas ligera').criteria.join(),
    ).not.toContain('Adventure');
  });

  it('si se excluye la marca del modelo citado, dice las dos cosas', () => {
    expect(recommend('una mt07 que no sea yamaha').summary[0]).toBe(
      'Ninguna moto del catálogo cumple «Modelo: mt07» y «Que no sea Yamaha».',
    );
  });
});

describe('el año que viene', () => {
  afterEach(() => {
    vi.setSystemTime('2026-12-01');
    vi.resetModules();
  });

  it('una moto que sigue a la venta se mide por el año en que salió', async () => {
    vi.setSystemTime('2027-01-02');
    vi.resetModules();
    const { recommend: nextYear } = await import('./testSearch');
    const query = 'vengo de una z900 y quiero algo mas nuevo';
    expect(nextYear(query).criteria).toEqual(recommend(query).criteria);
  });
});
