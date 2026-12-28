// stat + goal: contador em meta.stats. reward: {kind, id}. Textos em trios [pt, es, en].
const T = ([pt, es, en]) => ({ pt, es, en });
const a = (id, stat, goal, name, desc, reward) => ({ id, stat, goal, name: T(name), desc: T(desc), reward });

export const ACHIEVEMENTS = [
  a('first-cut', 'cuts', 1, ['Primeiro corte', 'Primer corte', 'First cut'], ['Corte uma peça.', 'Corta una pieza.', 'Cut one piece.']),
  a('first-fold', 'folds', 1, ['Primeira dobra', 'Primer pliegue', 'First fold'], ['Dobre um vinco.', 'Dobla un pliegue.', 'Fold one crease.']),
  a('first-model', 'models', 1, ['Da sucata à estante', 'De la chatarra al estante', 'Scrap to shelf'], ['Termine um modelo.', 'Termina un modelo.', 'Finish a model.']),
  a('cans-3', 'cansOpened', 3, ['Abridor de latas', 'Abrelatas', 'Can opener'], ['Prepare 3 latas.', 'Prepara 3 latas.', 'Prepare 3 cans.']),
  a('cans-15', 'cansOpened', 15, ['Coleta seletiva', 'Recogida selectiva', 'Kerbside hero'], ['Prepare 15 latas.', 'Prepara 15 latas.', 'Prepare 15 cans.'], { kind: 'can', id: 'marbella-sardine' }),
  a('cans-40', 'cansOpened', 40, ['Ferro-velho de luxo', 'Chatarrería de lujo', 'Deluxe scrapyard'], ['Prepare 40 latas.', 'Prepara 40 latas.', 'Prepare 40 cans.']),
  a('cans-all', 'canKinds', 10, ['Dez rótulos', 'Diez etiquetas', 'Ten labels'], ['Use 10 latas diferentes.', 'Usa 10 latas distintas.', 'Use 10 different cans.'], { kind: 'can', id: 'granny-cocoa' }),
  a('cuts-25', 'cuts', 25, ['Mão firme', 'Mano firme', 'Steady hand'], ['Corte 25 peças.', 'Corta 25 piezas.', 'Cut 25 pieces.']),
  a('cuts-100', 'cuts', 100, ['Cem recortes', 'Cien recortes', 'Hundred cuts'], ['Corte 100 peças.', 'Corta 100 piezas.', 'Cut 100 pieces.'], { kind: 'can', id: 'cobbler-xpa' }),
  a('clean-1', 'cleanCuts', 1, ['Corte limpo', 'Corte limpio', 'Clean cut'], ['Corte uma peça com 95% de precisão.', 'Corta una pieza con 95% de precisión.', 'Cut a piece at 95% precision.']),
  a('clean-20', 'cleanCuts', 20, ['Bisturi', 'Bisturí', 'Scalpel'], ['20 cortes com 95% de precisão.', '20 cortes con 95% de precisión.', '20 cuts at 95% precision.'], { kind: 'tool', id: 'fine-snips' }),
  a('folds-30', 'folds', 30, ['Origami de lata', 'Origami de lata', 'Tin origami'], ['Dobre 30 vincos.', 'Dobla 30 pliegues.', 'Fold 30 creases.']),
  a('folds-150', 'folds', 150, ['Vinco perfeito', 'Pliegue eterno', 'Crease keeper'], ['Dobre 150 vincos.', 'Dobla 150 pliegues.', 'Fold 150 creases.']),
  a('folds-clean', 'cleanFolds', 15, ['Ângulo exato', 'Ángulo exacto', 'True angle'], ['15 dobras com 95% de precisão.', '15 pliegues con 95% de precisión.', '15 folds at 95% precision.'], { kind: 'model', id: 'aero-monoplane' }),
  a('combo-10', 'bestCombo', 10, ['No ritmo', 'Con ritmo', 'In rhythm'], ['Combo de 10.', 'Combo de 10.', 'Combo of 10.']),
  a('combo-30', 'bestCombo', 30, ['Tesoura que canta', 'Tijeras que cantan', 'Singing snips'], ['Combo de 30.', 'Combo de 30.', 'Combo of 30.'], { kind: 'model', id: 'cafe-racer' }),
  a('combo-75', 'bestCombo', 75, ['Transe metálico', 'Trance metálico', 'Metal trance'], ['Combo de 75.', 'Combo de 75.', 'Combo of 75.'], { kind: 'can', id: 'aurea-pils' }),
  a('sand-10', 'sanded', 10, ['Sem rebarba', 'Sin rebabas', 'No burrs'], ['Lixe 10 bordas.', 'Lija 10 bordes.', 'Sand 10 edges.']),
  a('scrap-10', 'scraps', 10, ['Nada se perde', 'Nada se pierde', 'Waste nothing'], ['Recolha 10 sobras.', 'Recoge 10 sobras.', 'Collect 10 offcuts.'], { kind: 'tool', id: 'bin-magnet' }),
  a('scrap-60', 'scraps', 60, ['Cofre de sobras', 'Cofre de sobras', 'Offcut keeper'], ['Recolha 60 sobras.', 'Recoge 60 sobras.', 'Collect 60 offcuts.']),
  a('patience', 'dryWork', 6, ['Paciência de mestre', 'Paciencia de maestro', 'Patience of a master'], ['Corte ou dobre 6 peças enquanto algo seca.', 'Corta o dobla 6 piezas mientras algo se seca.', 'Cut or fold 6 pieces while something is drying.'], { kind: 'tool', id: 'time-skip' }),
  a('mix-3', 'maxMix', 3, ['Mistura fina', 'Buena mezcla', 'Fine blend'], ['Termine um modelo com 3 latas diferentes.', 'Termina un modelo con 3 latas distintas.', 'Finish a model using 3 different cans.'], { kind: 'model', id: 'speedboat' }),
  a('mix-6', 'maxMix', 6, ['Colcha de retalhos', 'Colcha de retazos', 'Patchwork'], ['Termine um modelo com 6 latas diferentes.', 'Termina un modelo con 6 latas distintas.', 'Finish a model using 6 different cans.'], { kind: 'can', id: 'bradwell-lager' }),
  a('stars-3', 'threeStars', 1, ['Três estrelas', 'Tres estrellas', 'Three stars'], ['Ganhe 3 estrelas em um molde.', 'Gana 3 estrellas en un plano.', 'Earn 3 stars on a blueprint.']),
  a('stars-24', 'stars', 24, ['Vitrine cheia', 'Vitrina llena', 'Full display case'], ['Some 24 estrelas.', 'Suma 24 estrellas.', 'Collect 24 stars.'], { kind: 'can', id: 'roadking-oil' }),
  a('stars-48', 'stars', 48, ['Mestre funileiro', 'Maestro hojalatero', 'Master tinsmith'], ['Ganhe todas as 48 estrelas.', 'Gana las 48 estrellas.', 'Earn all 48 stars.']),
  a('garage', 'vehicles', 5, ['Garagem de bolso', 'Garaje de bolsillo', 'Pocket garage'], ['Termine 5 veículos diferentes.', 'Termina 5 vehículos distintos.', 'Finish 5 different vehicles.']),
  a('zoo', 'creatures', 3, ['Bicho de lata', 'Fauna de lata', 'Tin menagerie'], ['Termine 3 criaturas diferentes.', 'Termina 3 criaturas distintas.', 'Finish 3 different creatures.']),
  a('creator-1', 'creations', 1, ['Ideia própria', 'Idea propia', 'Your own idea'], ['Guarde uma criação no modo Criador.', 'Guarda una creación en modo Creador.', 'Save a creation in Creator mode.']),
  a('creator-5', 'creations', 5, ['Inventor de quintal', 'Inventor de patio', 'Back-yard inventor'], ['Guarde 5 criações.', 'Guarda 5 creaciones.', 'Save 5 creations.']),
  a('challenges-3', 'challenges', 3, ['Três bilhetes', 'Tres notas', 'Three notes'], ['Cumpra 3 desafios.', 'Cumple 3 desafíos.', 'Complete 3 challenges.']),
  a('challenges-all', 'challenges', 10, ['Quadro limpo', 'Tablero limpio', 'Clear board'], ['Cumpra todos os desafios.', 'Cumple todos los desafíos.', 'Complete every challenge.']),
  a('finale', 'chaptersDone', 5, ['Dois nomes na placa', 'Dos nombres en la placa', 'Two names on the plate'], ['Conclua a história.', 'Completa la historia.', 'Finish the story.']),
];

const c = (id, points, name, desc) => ({ id, points, name: T(name), desc: T(desc) });
// Sem prazo e sem relação com o dia: ficam no quadro até serem cumpridos.
export const CHALLENGES = [
  c('mix3', 300, ['Três sabores', 'Tres sabores', 'Three flavours'], ['Termine um modelo usando 3 latas diferentes.', 'Termina un modelo con 3 latas distintas.', 'Finish a model using 3 different cans.']),
  c('nomiss', 400, ['Sem errar o traço', 'Sin salirse', 'On the line'], ['Termine um modelo sem nenhum trecho de corte ruim.', 'Termina un modelo sin ningún tramo de corte malo.', 'Finish a model without a single bad cut.']),
  c('onecan', 250, ['Lata única', 'Una sola lata', 'Single can'], ['Termine um modelo de 8 peças ou mais com uma só lata.', 'Termina un modelo de 8 piezas o más con una sola lata.', 'Finish a model of 8 or more parts with one kind of can.']),
  c('combo20', 250, ['Vinte seguidos', 'Veinte seguidos', 'Twenty straight'], ['Faça um combo de 20.', 'Haz un combo de 20.', 'Reach a combo of 20.']),
  c('foldrow', 300, ['Dobradeira humana', 'Plegadora humana', 'Human brake'], ['Acerte 5 dobras seguidas com 95% de precisão.', 'Acierta 5 pliegues seguidos con 95% de precisión.', 'Land 5 folds in a row at 95% precision.']),
  c('silk', 200, ['Borda de seda', 'Borde de seda', 'Silk edge'], ['Lixe 4 bordas no mesmo modelo.', 'Lija 4 bordes en el mismo modelo.', 'Sand 4 edges on the same model.']),
  c('tidy', 200, ['Bancada limpa', 'Banco limpio', 'Tidy bench'], ['Recolha 5 sobras no mesmo modelo.', 'Recoge 5 sobras en el mismo modelo.', 'Collect 5 offcuts on the same model.']),
  c('busy', 250, ['Mãos ocupadas', 'Manos ocupadas', 'Busy hands'], ['Tenha 3 peças secando ao mesmo tempo.', 'Ten 3 piezas secando a la vez.', 'Have 3 parts drying at once.']),
  c('vintage', 300, ['Cheiro de antigamente', 'Olor a antaño', 'Smell of old times'], ['Termine um modelo com uma lata de aço: conserva ou antiga.', 'Termina un modelo con una lata de acero: conserva o antigua.', 'Finish a model with a steel can: food or vintage.']),
  c('redo', 350, ['De novo, melhor', 'Otra vez, mejor', 'Again, better'], ['Refaça um modelo e supere sua própria precisão.', 'Rehaz un modelo y supera tu propia precisión.', 'Rebuild a model and beat your own precision.']),
];
