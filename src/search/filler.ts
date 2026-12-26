const FILLER = new Set(
  `a acabo actual ahora al alcance algo alguien algun alguna alguno altura ano anos antes asiento
  aunque bien buena buenas bueno busca buscamos buscando busco cada cambiar carnet chica chico
  como comprar comprarme compro con conducir consuma consume consumo corra cosa cual cualquier
  cualquiera cuesta cueste cumple da de del desde dia diario diarios dias dime dispongo domingos
  dos duda dudo e el ella en entre es esta estatura este estilo esto estoy euros excepto falta
  favor forma gasta gastar gaste gracias gran grande gusta gustan gustaria hace hacer haga hago
  hasta hay hija hijo hola hombre kiero kilometros la las le llegue llevar lo los marca marido mas
  matriculada maxima maximo mayor me mejor mejores menos mi mide mido minima minimo mis moto motor
  motos mucha mucho mujer mundo muy necesito ni no novia novio nunca o otra pa para parezca pase
  pequena pero persona pesa pese peso poco por porque potencia prefiero presupuesto pueda puede
  puedo qiero que quiere quiero quisiera recomendais recomiendas sacar salvo saque se sea sean ser
  si sin sobre solo soy su supere sus tambien tan tener tenga tengo tia tiene tio tipo toda todas
  todo todos trabajar tu u un una unas uno unos usar uso vale valga velocidad ver versus vez
  volver vs wena y ya yo`.split(/\s+/),
);

export const isFiller = (text: string) =>
  (text.match(/[a-z\d]+/g) ?? []).every((word) => FILLER.has(word));
