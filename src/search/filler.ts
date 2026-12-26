const FILLER = new Set(
  `enero recien juntos grandote jaja jajaja jeje wenas hables dame importante compartir podamos llevarla llevarlo manta cunado cunada existe tantos pico febrero seria seran usaria podria metro chaval chavala chavales cambiarme rondando version irnos medir relativamente exista enorme enormes apta apto valida valido compatible legal permiso licencia sacado sacandome opiniones opinion informacion info datos caracteristicas pasarme pensando ofrecen ofrecido han hablame cuentame enfrenta sera tire lejos recorrer tramos disfrutar enlazar rodar eje secundaria accesible marcas mixto tanto valen unicamente exclusivamente vende venden sillin cilindrada cuyo cuya tope limite cuento llego ahorrado ahorrados midiendo fabricada fabricado ficha tecnica gasolina van salto demasiado devorar darme colegas parado divertida divertido pasar sencilla sencillo simple respaldo lleve divertirme domingos capricho gustaria findes finde fin semana festivos quedan quedarme conviene convendria marzo abril mayo julio agosto septiembre octubre noviembre diciembre gordo gorda transmision jubilarla meter regalarle regalar currar oficina jubilado jubilada jubilar jubile comida moverme encogido siga siendo final salir vuelve ayer hoy manana pille esa ese esos esas siempre domingo noche tarde turno profe casa jefe suegro suegra joven eh cara caras vivimos bajito senor senora relevo acaba llega cojo coger coja lleva ando an robado regalo curro facil a abuela abuelo acabo aconsejadme aconsejais aconsejas actual ademas ahi ahora al alcance algo alguien
  algun alguna alguno altura amiga amigo anda andar ano anos antes aqui asi asiento aunque ayuda ayudadme
  ayudarme bastante bien buen buena buenas bueno burra busca buscamos buscando busco cada cambiar cambio
  pillarme cogeriais cogerias pillariais fines cumplo aver nos
  carnet casi chica chico claro colega como comprar comprarme compro con conducir conducirla conduzca conozco
  consejo consuma consume consumo contra corra cosa creo cual cualquier cualquiera cuando cuesta cueste cumple
  cumplir da dar de debajo decidir decidirme del desde despues detras dia diario diarios dias dice dime
  dispongo domingos donde dos duda dudo e el elegir ella en encanta encantan encima engrasando engrasar entre
  equivalente es espana esta estatura este estilo esto estoy euros exacto exactos excepto falta favor finde
  findes forma gasta gastar gastarme gaste gasto gente gracias gran grande gusta gustan gustaria ha hace hacer
  hacia haga hago hasta hay haya he hermano hija hijo hola hombre idea ideas igual interesa ir irme jubilo
  junio justo justos kiero kilometros la lado largo las le llegue llevar llevo lo los luego madre marca marido
  mas matriculada maxima maximo mayor me mejor mejores menos mercado merece meterme mi mide mido mientras
  minima minimamente minimo mis modelo modelos moto motor motos mucha mucho mujer mundo muy nada necesito ni
  ninguna no novia novio nunca o opcion opciones otra otro padre para parece parecen parezca pase pena pequena
  pero persona pesa pese peso pillar pillo poco por porque posible potencia prefiero presupuesto pueblo pueda
  puede pueden puedo punta q qiero que quedar quede quedo queremos quien quiere quiero quisiera rato ratos
  real reales recomendais recomiendas saca sacando sacar sacarme saco salvo saque se sea sean ser si sin sirva
  sobre solo somos son soy su subir sugerencias sugieres supere sus tal tambien tan tardes tener tenga tengo
  tia tiene tio tipo toda todas todo todos trabajar trabajo tu u un una unas uno unos usar uso va vale valga
  vamos vaya velocidad vengo ver verdad versus vez viene vivo volver voy vs vuelta vuelvo wena xd xp y ya yo`.split(
    /\s+/,
  ),
);

export const isFiller = (text: string) =>
  (text.match(/[a-z\d]+/g) ?? []).every((word) => FILLER.has(word));
