const FILLER = new Set(
  `a acabo actual al alcance algo alguien algun alguna alguno altura ano anos asiento aunque bien
  buena buenas bueno busca busco cada carnet chica chico como comprar comprarme compro con
  conducir consuma cual cualquier cuesta cueste da de del desde dia diario diarios dias domingos
  dos duda dudo e el ella en entre es esta este estilo esto estoy euros favor forma gasta gastar gaste
  gracias gran grande gusta gustaria hace hacer haga hago hasta hay hija hijo hola hombre kilometros
  la las le llegue llevar lo los marca marido mas matriculada maxima maximo mayor me mejor menos
  mi mide mido minima minimo mis moto motor motos mucha mucho mujer muy necesito ni no novia novio
  o otra pa para parezca pequena pero persona pese peso poco por porque potencia prefiero
  presupuesto pueda puede puedo que quiere quiero quisiera recomiendas sacar saque se sea sean ser
  si sin sobre solo soy su sus tambien tan tener tenga tengo tia tiene tio tipo toda todas todo
  todos trabajar tu u un una unas uno unos usar uso vale valga velocidad ver versus vs wena y ya
  yo`.split(/\s+/),
);

export const isFiller = (text: string) =>
  (text.match(/[a-z\d]+/g) ?? []).every((word) => FILLER.has(word));
