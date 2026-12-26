const FILLER = new Set(
  `a abuela abuelo acabo actual ahora al alcance algo alguien algun alguna alguno altura ano anos
  antes aqui asiento aunque bastante bien buen buena buenas bueno busca buscamos buscando busco burra cada cambiar
  carnet chica chico como comprar comprarme compro casi con contra conducir consuma consume consumo corra cosa
  cual cualquier cualquiera cuesta cueste cumple cumplir da de del desde dia diario despues diarios dias dime
  dispongo domingos donde dos duda dudo e el ella en entre equivalente es espana esta estatura este estilo esto estoy euros
  excepto falta favor forma gasta gastar gastarme gaste gasto gracias gran grande gusta gustan
  gustaria hace hacer haga ha hago haya hasta he hay hermano hija hijo hola hombre interesa ir kiero kilometros la las le
  llegue llevar llevo lo los madre marca marido mas matriculada maxima maximo mayor me mejor
  mejores menos mi mide mido minima minimo mis modelo modelos moto motor motos mucha mucho mujer mientras
  mundo muy nada mercado necesito ni ninguna no novia novio nunca o otra otro padre para parezca pase pequena pero
  persona pesa pese peso poco por porque potencia prefiero presupuesto punta q quedo pueda puede puedo qiero que
  queremos quiere quiero quisiera recomendais recomiendas saca sacando sacar sacarme saco salvo saque se sea sean ser si sin sirva
  sobre solo subir somos soy su supere sus tambien tal tan tardes tener tenga tengo tia tiene tio tipo toda todas
  todo todos trabajar trabajo tu u un una unas uno unos usar uso va vale valga xd xp velocidad ver versus vez vuelvo
  viene volver voy vs wena y ya yo`.split(/\s+/),
);

export const isFiller = (text: string) =>
  (text.match(/[a-z\d]+/g) ?? []).every((word) => FILLER.has(word));
