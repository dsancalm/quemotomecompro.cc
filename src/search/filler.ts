const FILLER = new Set(
  `a abuela abuelo acabo actual ahora al alcance algo alguien algun alguna alguno altura ano anos
  antes asiento aunque bien buena buenas bueno busca buscamos buscando busco burra cada cambiar
  carnet chica chico como comprar comprarme compro con contra conducir consuma consume consumo corra cosa
  cual cualquier cualquiera cuesta cueste cumple da de del desde dia diario diarios dias dime
  dispongo domingos dos duda dudo e el ella en entre equivalente es esta estatura este estilo esto estoy euros
  excepto falta favor forma gasta gastar gastarme gaste gasto gracias gran grande gusta gustan
  gustaria hace hacer haga hago hasta hay hermano hija hijo hola hombre kiero kilometros la las le
  llegue llevar llevo lo los madre marca marido mas matriculada maxima maximo mayor me mejor
  mejores menos mi mide mido minima minimo mis modelo modelos moto motor motos mucha mucho mujer
  mundo muy nada necesito ni no novia novio nunca o otra padre para parezca pase pequena pero
  persona pesa pese peso poco por porque potencia prefiero presupuesto pueda puede puedo qiero que
  queremos quiere quiero quisiera recomendais recomiendas sacar salvo saque se sea sean ser si sin
  sobre solo somos soy su supere sus tambien tal tan tardes tener tenga tengo tia tiene tio tipo toda todas
  todo todos trabajar trabajo tu u un una unas uno unos usar uso vale valga velocidad ver versus vez
  volver voy vs wena y ya yo`.split(/\s+/),
);

export const isFiller = (text: string) =>
  (text.match(/[a-z\d]+/g) ?? []).every((word) => FILLER.has(word));
