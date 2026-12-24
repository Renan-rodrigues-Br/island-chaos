import { lang } from '../data/strings';
const T = {
  pt: {
    title: 'Construir', cats: { struct: 'Estruturas', defense: 'Defesa', deco: 'Decoração' },
    names: { floor1: 'Piso de bambu', wall1: 'Parede de palha', roof1: 'Telhado de palha', fence1: 'Cerca', torch: 'Tocha', bed1: 'Cama de folhas', floor2: 'Piso de madeira', wall2: 'Parede de madeira', window2: 'Janela', door2: 'Porta', stairs2: 'Escada', roof2: 'Telhado de madeira' } as Record<string, string>,
    why: { water: 'Na água não dá', slope: 'Chão muito torto', taken: 'Já tem peça aqui', support: 'Precisa de apoio embaixo', blocked: 'Muito perto de algo', limit: 'Limite de peças', far: 'Longe demais', '': '' } as Record<string, string>,
    rot: 'Girar', up: 'Subir', down: 'Descer', place: 'Colocar', del: 'Remover', undo: 'Desfazer', redo: 'Refazer', exit: 'Sair', lvl: (n: number) => `Nível ${n}`, bench: (n: number) => `Bancada ${n}`,
    need: 'Falta material', placed: 'Peça colocada', removed: 'Peça removida', refund: (n: number) => `Devolvido: ${n}`, open: 'Abrir porta', close: 'Fechar porta', delMode: 'Toque 🗑️ de novo na peça para remover', nothing: 'Nenhuma peça aqui',
    isle: 'Ilha Própria', play: 'Jogar', playSub: 'Explore, construa e sobreviva. Fica salvo!', isleSub: 'Construa à vontade, fica salvo', isleHud: '🏝️ Ilha', isleGoal: 'Siga o guia 👈 e ache os 4 baús! Tudo fica salvo', saved: 'Ilha salva', fromChest: 'usa o baú perto',
  },
  en: {
    title: 'Build', cats: { struct: 'Structures', defense: 'Defense', deco: 'Decor' },
    names: { floor1: 'Bamboo floor', wall1: 'Thatch wall', roof1: 'Thatch roof', fence1: 'Fence', torch: 'Torch', bed1: 'Leaf bed', floor2: 'Wooden floor', wall2: 'Wooden wall', window2: 'Window', door2: 'Door', stairs2: 'Stairs', roof2: 'Wooden roof' } as Record<string, string>,
    why: { water: 'Not on water', slope: 'Ground too steep', taken: 'Something is already here', support: 'Needs support below', blocked: 'Too close to something', limit: 'Piece limit reached', far: 'Too far', '': '' } as Record<string, string>,
    rot: 'Rotate', up: 'Up', down: 'Down', place: 'Place', del: 'Remove', undo: 'Undo', redo: 'Redo', exit: 'Exit', lvl: (n: number) => `Level ${n}`, bench: (n: number) => `Bench ${n}`,
    need: 'Missing materials', placed: 'Piece placed', removed: 'Piece removed', refund: (n: number) => `Refunded: ${n}`, open: 'Open door', close: 'Close door', delMode: 'Tap 🗑️ again on a piece to remove it', nothing: 'No piece here',
    isle: 'My Island', play: 'Play', playSub: 'Explore, build and survive. It stays saved!', isleSub: 'Build freely, it stays saved', isleHud: '🏝️ Island', isleGoal: 'Follow the guide 👈 and find the 4 chests! Everything is saved', saved: 'Island saved', fromChest: 'uses the nearby chest',
  },
  es: {
    title: 'Construir', cats: { struct: 'Estructuras', defense: 'Defensa', deco: 'Decoración' },
    names: { floor1: 'Piso de bambú', wall1: 'Pared de paja', roof1: 'Techo de paja', fence1: 'Cerca', torch: 'Antorcha', bed1: 'Cama de hojas', floor2: 'Piso de madera', wall2: 'Pared de madera', window2: 'Ventana', door2: 'Puerta', stairs2: 'Escalera', roof2: 'Techo de madera' } as Record<string, string>,
    why: { water: 'En el agua no', slope: 'Suelo muy inclinado', taken: 'Ya hay una pieza aquí', support: 'Necesita apoyo abajo', blocked: 'Muy cerca de algo', limit: 'Límite de piezas', far: 'Muy lejos', '': '' } as Record<string, string>,
    rot: 'Girar', up: 'Subir', down: 'Bajar', place: 'Colocar', del: 'Quitar', undo: 'Deshacer', redo: 'Rehacer', exit: 'Salir', lvl: (n: number) => `Nivel ${n}`, bench: (n: number) => `Mesa ${n}`,
    need: 'Falta material', placed: 'Pieza colocada', removed: 'Pieza quitada', refund: (n: number) => `Devuelto: ${n}`, open: 'Abrir puerta', close: 'Cerrar puerta', delMode: 'Toca 🗑️ otra vez en la pieza para quitarla', nothing: 'No hay pieza aquí',
    isle: 'Mi Isla', play: 'Jugar', playSub: 'Explora, construye y sobrevive. ¡Queda guardado!', isleSub: 'Construye libre, queda guardado', isleHud: '🏝️ Isla', isleGoal: '¡Sigue la guía 👈 y encuentra los 4 cofres! Todo queda guardado', saved: 'Isla guardada', fromChest: 'usa el cofre cercano',
  },
};
export const B = T[lang];
