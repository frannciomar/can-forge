// Campanha. Dona Celeste, funileira aposentada, devolve a oficina à vida através de quem joga.
// need: quantos moldes do capítulo precisam estar prontos para abrir o próximo.
export const CHAPTERS = [
  {
    n: 1, need: 2,
    title: { pt: 'Mesa da cozinha', es: 'La mesa de la cocina', en: 'The kitchen table' },
    letter: {
      pt: 'Você me perguntou o que fica dentro daquele galpão fechado. Eu poderia contar, mas prefiro ensinar.\n\nSente aqui. Uma lata vazia, uma tesoura velha e a mesa da cozinha: foi assim que eu comecei, e olha que a mesa era menor.\n\nNão tenha pressa. O metal percebe.',
      es: 'Me preguntaste qué hay dentro de aquel galpón cerrado. Podría contártelo, pero prefiero enseñarte.\n\nSiéntate aquí. Una lata vacía, unas tijeras viejas y la mesa de la cocina: así empecé yo, y la mesa era más pequeña.\n\nSin prisa. El metal se da cuenta.',
      en: 'You asked me what is inside that locked shed. I could tell you, but I would rather teach you.\n\nSit down. One empty can, one pair of old snips and the kitchen table: that is how I started, and my table was smaller.\n\nNo rush. Metal can tell.',
    },
    done: {
      pt: 'Um cata-vento e um carrinho. Deixei os dois na janela e a rua inteira parou para olhar. Amanhã, traga a chave que está atrás do relógio.',
      es: 'Un molinillo y un cochecito. Los dejé en la ventana y toda la calle se detuvo a mirar. Mañana trae la llave que está detrás del reloj.',
      en: 'A pinwheel and a little car. I put them both in the window and the whole street stopped to look. Tomorrow, bring the key from behind the clock.',
    },
  },
  {
    n: 2, need: 2,
    title: { pt: 'Fundo do quintal', es: 'El fondo del patio', en: 'The back yard' },
    letter: {
      pt: 'A chave não é do galpão, ainda não. É do baú debaixo da mangueira: estilete, arame, tampinhas, tudo o que a vizinhança jogava fora e eu guardava.\n\nCada lata tem um jeito. A fina canta, a de conserva resmunga. Escute antes de cortar.\n\nO cachorro da vizinha voltou a dormir no portão. Bom sinal.',
      es: 'La llave no es del galpón, todavía no. Es del baúl bajo el mango: cúter, alambre, tapitas, todo lo que el barrio tiraba y yo guardaba.\n\nCada lata tiene su carácter. La fina canta, la de conserva gruñe. Escucha antes de cortar.\n\nEl perro de la vecina volvió a dormir en el portón. Buena señal.',
      en: 'The key is not for the shed, not yet. It opens the trunk under the mango tree: knife, wire, bottle caps, everything the neighbourhood threw away and I kept.\n\nEvery can has a temper. The slim one sings, the food tin grumbles. Listen before you cut.\n\nThe neighbour’s dog is sleeping by our gate again. Good sign.',
    },
    done: {
      pt: 'Você fez um cachorro que não late e um barco que nunca viu água, e mesmo assim os dois parecem vivos. Está na hora de abrir o galpão.',
      es: 'Hiciste un perro que no ladra y un barco que nunca vio el agua, y aun así los dos parecen vivos. Es hora de abrir el galpón.',
      en: 'You made a dog that cannot bark and a boat that has never seen water, and still they both look alive. Time to open the shed.',
    },
  },
  {
    n: 3, need: 2,
    title: { pt: 'Oficina', es: 'El taller', en: 'The workshop' },
    letter: {
      pt: 'A porta emperrou, claro. Vinte anos fechada, eu também emperraria.\n\nLimpe a bancada, acenda a lâmpada do meio. As marcas na madeira são minhas; as próximas são suas. Meus alicates estão na gaveta da direita, e a solda fria também.\n\nAgora vamos fazer painéis curvos. Chapa curva é chapa forte: vale para carro, para avião e para gente.',
      es: 'La puerta se atascó, claro. Veinte años cerrada, yo también me atascaría.\n\nLimpia el banco, enciende la lámpara del medio. Las marcas en la madera son mías; las próximas son tuyas. Mis alicates están en el cajón derecho, y la soldadura fría también.\n\nAhora haremos paneles curvos. Chapa curva es chapa fuerte: vale para autos, aviones y personas.',
      en: 'The door jammed, of course. Shut for twenty years, I would jam too.\n\nClear the bench, switch on the middle lamp. The marks in the wood are mine; the next ones are yours. My pliers are in the right-hand drawer, and so is the cold solder.\n\nNow we make curved panels. A curved sheet is a strong sheet: true for cars, for planes and for people.',
    },
    done: {
      pt: 'Hoje um menino bateu à porta e perguntou se a oficina estava aberta. Antes que eu respondesse, você disse que sim.',
      es: 'Hoy un niño tocó la puerta y preguntó si el taller estaba abierto. Antes de que yo contestara, tú dijiste que sí.',
      en: 'A boy knocked today and asked whether the workshop was open. Before I could answer, you said yes.',
    },
  },
  {
    n: 4, need: 3,
    title: { pt: 'Precisão', es: 'Precisión', en: 'Precision' },
    letter: {
      pt: 'Chegou uma encomenda. A primeira em vinte anos. A escola quer uma vitrine inteira.\n\nMinhas mãos tremem, as suas não. Então eu olho e você corta. Meio milímetro é a diferença entre uma porta que fecha e uma porta que range.\n\nE quando a cola estiver secando, não fique olhando. Faça outra coisa. Metade do ofício é saber esperar trabalhando.',
      es: 'Llegó un encargo. El primero en veinte años. La escuela quiere una vitrina entera.\n\nMis manos tiemblan, las tuyas no. Así que yo miro y tú cortas. Medio milímetro separa una puerta que cierra de una puerta que rechina.\n\nY cuando el pegamento esté secando, no te quedes mirando. Haz otra cosa. La mitad del oficio es saber esperar trabajando.',
      en: 'An order came in. The first in twenty years. The school wants a whole display case.\n\nMy hands shake and yours do not. So I look and you cut. Half a millimetre is the difference between a door that shuts and a door that creaks.\n\nAnd while the glue dries, do not stand there staring. Make something else. Half the trade is knowing how to wait while working.',
    },
    done: {
      pt: 'A vitrine está cheia. Fui ver sozinha, bem cedo, e fiquei mais tempo do que pretendia.',
      es: 'La vitrina está llena. Fui a verla sola, muy temprano, y me quedé más de lo que pensaba.',
      en: 'The display case is full. I went to see it alone, very early, and stayed longer than I meant to.',
    },
  },
  {
    n: 5, need: 4,
    title: { pt: 'Bancada mestre', es: 'El banco maestro', en: 'The master bench' },
    letter: {
      pt: 'Ficou uma gaveta que eu nunca te mostrei. São os moldes que desenhei e não tive coragem de cortar: o caça, a locomotiva, o dragão, o robô.\n\nEu achava que faltava ferramenta. Faltava companhia.\n\nA bancada mestre é sua. Eu fico com a cadeira perto da janela e com o café.',
      es: 'Queda un cajón que nunca te mostré. Son los planos que dibujé y no me atreví a cortar: el caza, la locomotora, el dragón, el robot.\n\nCreía que me faltaban herramientas. Me faltaba compañía.\n\nEl banco maestro es tuyo. Yo me quedo con la silla junto a la ventana y con el café.',
      en: 'There is one drawer I never showed you. It holds the plans I drew and never dared to cut: the jet, the locomotive, the dragon, the robot.\n\nI thought I was missing tools. I was missing company.\n\nThe master bench is yours. I will take the chair by the window, and the coffee.',
    },
    done: {
      pt: 'Mandei fazer uma placa nova para a porta. Tem espaço para dois nomes. Corte o seu você mesmo: ninguém aqui corta melhor.',
      es: 'Encargué una placa nueva para la puerta. Tiene lugar para dos nombres. Corta el tuyo tú: aquí nadie corta mejor.',
      en: 'I ordered a new plate for the door. There is room for two names. Cut yours yourself: nobody here cuts better.',
    },
  },
];

// after: molde que precisa estar pronto antes (dentro do capítulo). bonus: também sai por conquista.
export const MODEL_RULES = {
  'pinwheel':       { ch: 1 },
  'starter-car':    { ch: 1, after: 'pinwheel' },
  'dog':            { ch: 2 },
  'sailboat':       { ch: 2 },
  'bug-classic':    { ch: 3 },
  'farm-tractor':   { ch: 3 },
  'aero-monoplane': { ch: 3, bonus: true },
  'roadster-1928':  { ch: 4 },
  'cargo-truck':    { ch: 4 },
  'horse':          { ch: 4 },
  'cafe-racer':     { ch: 4, bonus: true },
  'speedboat':      { ch: 4, bonus: true },
  'jet-fighter':    { ch: 5 },
  'steam-loco':     { ch: 5 },
  'dragon':         { ch: 5, after: 'jet-fighter' },
  'robot':          { ch: 5, after: 'steam-loco' },
};
export const MODEL_ORDER = Object.keys(MODEL_RULES);

// Latas: capítulo que libera; after = libera ao terminar esse molde; ach = só por conquista
// (o último capítulo concluído libera o que faltar).
export const CAN_RULES = {
  'ruby-cola':        { ch: 1 },
  'lima-splash':      { ch: 1, after: 'pinwheel' },
  'polar-cola':       { ch: 2 },
  'solaro-orange':    { ch: 2 },
  'sunleaf-tea':      { ch: 2, after: 'sailboat' },
  'nonna-tomato':     { ch: 2, after: 'dog' },
  'verdant-lager':    { ch: 3 },
  'ram-rush':         { ch: 3 },
  'marbella-sardine': { ach: true },
  'cobbler-xpa':      { ach: true },
  'mango-grove':      { ch: 4 },
  'voltrage':         { ch: 4 },
  'bradwell-lager':   { ach: true },
  'granny-cocoa':     { ach: true },
  'aurea-pils':       { ach: true },
  'roadking-oil':     { ach: true },
};

// Ferramentas: só entram na lista as que têm hora para chegar. Id desconhecido = liberado.
export const TOOL_RULES = {
  snips: { ch: 1 }, opener: { ch: 1 }, roller: { ch: 1 }, glue: { ch: 1 },
  sand: { ch: 2 }, knife: { ch: 2 },
  pliers: { ch: 1 }, punch: { ch: 1 },
  solder: { ch: 3 }, varnish: { ch: 3 },
  resin: { ch: 5 },
  'bin-magnet': { ach: true }, 'fine-snips': { ach: true }, 'time-skip': { ach: true },
};

export const FACTS = [
  { pt: 'A parede de uma lata de alumínio tem cerca de 0,1 mm: a espessura de um fio de cabelo.', es: 'La pared de una lata de aluminio mide cerca de 0,1 mm: el grosor de un cabello.', en: 'The wall of an aluminium can is about 0.1 mm thick: the width of a human hair.' },
  { pt: 'Reciclar alumínio gasta cerca de 95% menos energia do que produzi-lo a partir do minério.', es: 'Reciclar aluminio gasta cerca de un 95% menos energía que producirlo a partir del mineral.', en: 'Recycling aluminium takes about 95% less energy than making it from ore.' },
  { pt: 'O fundo da lata é côncavo para aguentar a pressão do gás, como um arco aguenta uma ponte.', es: 'El fondo de la lata es cóncavo para soportar la presión del gas, como un arco sostiene un puente.', en: 'A can’s base is domed inwards to hold the gas pressure, the way an arch holds a bridge.' },
  { pt: 'A "lata" de conserva é aço com uma camada finíssima de estanho contra a ferrugem. Um ímã revela.', es: 'La "lata" de conserva es acero con una capa finísima de estaño contra el óxido. Un imán lo revela.', en: 'A food "tin" is steel with a whisper-thin coat of tin against rust. A magnet gives it away.' },
  { pt: 'Dobrar o metal o endurece. Dobrar e desdobrar no mesmo lugar o quebra: chama-se encruamento.', es: 'Doblar el metal lo endurece. Doblar y desdoblar en el mismo sitio lo rompe: se llama acritud.', en: 'Bending metal hardens it. Bending back and forth in one spot breaks it: that is work hardening.' },
  { pt: 'Uma chapa plana entorta fácil. Com um vinco ou uma curva, a mesma chapa vira estrutura.', es: 'Una chapa plana se dobla fácil. Con un pliegue o una curva, la misma chapa se vuelve estructura.', en: 'A flat sheet flops. Give it a crease or a curve and the same sheet becomes structure.' },
  { pt: 'Na vida real, use luvas e óculos: a borda recém-cortada é fina como navalha. Lixar é cuidado, não enfeite.', es: 'En la vida real, usa guantes y gafas: el borde recién cortado es fino como navaja. Lijar es cuidado, no adorno.', en: 'In real life wear gloves and goggles: a fresh edge is razor thin. Sanding is safety, not decoration.' },
  { pt: 'O verso fosco da lata tem um verniz que separa a bebida do metal. Lixe onde for colar: a cola agarra melhor.', es: 'El reverso mate de la lata lleva un barniz que separa la bebida del metal. Lija donde vayas a pegar: agarra mejor.', en: 'The can’s dull inside carries a lacquer that keeps drink and metal apart. Sand where you glue: it grips better.' },
];
