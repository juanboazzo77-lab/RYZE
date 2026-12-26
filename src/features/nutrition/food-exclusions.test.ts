import { describe, expect, it } from 'vitest';
import { namesExcluded } from './food-exclusions';

/** [lo que escribió la persona, alimentos que se frenan, alimentos que pasan] */
const CASES: Array<[string, string[], string[]]> = [
  [
    'lactosa',
    ['Yogur natural', 'Queso port salut', 'Dulce de leche', 'Ricota', 'Licuado con whey', 'Crema de leche'],
    ['Leche sin lactosa', 'Yogur deslactosado', 'Leche de almendras', 'Manteca de maní', 'Crema de zapallo', 'Lechuga'],
  ],
  ['lácteos', ['Leche sin lactosa', 'Yogur', 'Mozzarella'], ['Leche de coco', 'Queso vegano', 'Bebida de avena']],
  ['leche', ['Queso cremoso', 'Manteca'], ['Leche de soja', 'Lechuga']],
  [
    'mariscos',
    ['Camarones salteados', 'Langostinos', 'Mejillones', 'Rabas de calamar', 'Surimi', 'Pulpo a la gallega'],
    ['Cacao en polvo', 'Polvo de hornear', 'Atún al natural', 'Nuez'],
  ],
  [
    'gluten',
    ['Pan integral', 'Fideos con salsa', 'Galletitas de agua', 'Avena', 'Harina de trigo', 'Milanesa de pollo', 'Salsa de soja'],
    ['Pan sin TACC', 'Fideos de arroz', 'Harina de maíz', 'Trigo sarraceno', 'Avena sin gluten', 'Galletas de arroz', 'Arroz integral'],
  ],
  ['celíaco', ['Tostadas', 'Cebada perlada'], ['Papa al horno']],
  [
    'frutos secos',
    ['Almendras', 'Nueces', 'Mix de frutos secos', 'Manteca de maní', 'Castañas de cajú', 'Pesto'],
    ['Nuez moscada', 'Coco rallado', 'Pollo'],
  ],
  ['maní', ['Manteca de maní', 'Salsa de cacahuate'], ['Almendras', 'Nueces']],
  ['huevos', ['Huevo duro', 'Mayonesa', 'Claras revueltas', 'Omelette'], ['Mayonesa sin huevo', 'Proteína de arroz']],
  ['pescado', ['Atún al natural', 'Salmón rosado', 'Filet de merluza'], ['Pollo', 'Mejillones']],
  ['soja', ['Tofu', 'Milanesa de soja', 'Edamame'], ['Lentejas']],
  ['sésamo', ['Tahini', 'Hummus', 'Semillas de sésamo'], ['Semillas de chía']],
  ['cerdo', ['Jamón cocido', 'Panceta', 'Bondiola'], ['Jamón de pavo', 'Chorizo de pollo']],
];

/** Los mismos grupos, escritos y comidos en los otros idiomas de la app. */
const LANGUAGES: Array<[string, string[], string[]]> = [
  ['dairy', ['Greek yogurt', 'Cheddar cheese', 'Butter'], ['Peanut butter', 'Almond milk']],
  ['lactose', ['Whole milk'], ['Lactose-free milk']],
  ['shellfish', ['Grilled shrimp', 'Mussels'], ['Chicken']],
  ['gluten', ['Whole wheat bread', 'Oatmeal'], ['Rice noodles', 'Heat the pan and add the rice', 'Gluten-free bread']],
  ['laticínios', ['Queijo minas', 'Iogurte'], ['Leite de coco']],
  ['frutos do mar', ['Camarão grelhado', 'Lula'], ['Frango']],
  ['produits laitiers', ['Fromage blanc', 'Beurre'], ["Lait d'amande", 'Laitue']],
  ['fruits de mer', ['Crevettes', 'Moules marinières'], ['Beurrer un moule à tarte']],
  ['Milchprodukte', ['Magerquark', 'Frischkäse', 'Vollmilch'], ['Hafermilch']],
  ['Meeresfrüchte', ['Garnelen', 'Muscheln'], ['Hähnchen']],
  ['Ei', ['Ein Ei braten', 'Rührei'], ['Reis']],
  ['latticini', ['Parmigiano', 'Panna'], ['Latte di mandorla']],
  ['frutti di mare', ['Gamberi', 'Cozze'], ['Pollo']],
  ['arachidi', ['Burro di arachidi'], ['Impasta con le mani']],
];

describe('alimentos que la persona no puede comer', () => {
  it.each([...CASES, ...LANGUAGES])('"%s" frena lo que tiene que frenar y nada más', (term, blocked, allowed) => {
    for (const food of blocked) expect(namesExcluded(food, term), `${term} → ${food}`).toBe(true);
    for (const food of allowed) expect(namesExcluded(food, term), `${term} ↛ ${food}`).toBe(false);
  });

  it('reconoce los platos de acá que llevan el alérgeno sin nombrarlo', () => {
    const cases: Array<[string, string]> = [
      ['huevo', 'Tortilla de papas'], ['huevo', 'Revuelto de zapallitos'], ['huevo', 'Flan casero'], ['huevo', 'Panqueques'],
      ['gluten', 'Alfajor'], ['gluten', 'Tarta de verduras'], ['gluten', 'Sándwich de pollo'], ['gluten', 'Panqueques'], ['gluten', 'Salsa blanca'],
      ['lactosa', 'Salsa bechamel'], ['lactosa', 'Medialunas'], ['lactosa', 'Proteína en polvo'],
      ['cerdo', 'Salchichas'], ['cerdo', 'Mortadela'], ['pescado', 'Ceviche'],
    ];
    for (const [term, food] of cases) expect(namesExcluded(food, term), `${term} → ${food}`).toBe(true);
  });

  it('y no frena comidas comunes que sólo se parecen', () => {
    const foods = [
      'Pechuga de pollo a la plancha', 'Arroz integral', 'Papa al horno', 'Banana', 'Aceite de oliva', 'Ensalada mixta',
      'Lentejas guisadas', 'Carne magra', 'Manzana', 'Tortilla de maíz', 'Zapallo asado', 'Salchicha de pollo',
    ];
    const terms = ['lactosa', 'lácteos', 'gluten', 'mariscos', 'pescado', 'frutos secos', 'maní', 'huevo', 'soja', 'sésamo', 'cerdo'];
    for (const term of terms) for (const food of foods) expect(namesExcluded(food, term), `${term} ↛ ${food}`).toBe(false);
    for (const food of ['Semillas tostadas', 'Almendras tostadas', 'Cebolla tostada', 'Proteína vegetal en polvo', 'Tofu revuelto', 'Tortas de arroz', 'Rice cakes', 'Budín de chía']) {
      expect(namesExcluded(food, 'huevo'), `huevo ↛ ${food}`).toBe(false);
      expect(namesExcluded(food, 'gluten') || namesExcluded(food, 'lactosa'), food).toBe(false);
    }
  });

  it('entiende el pedido escrito como frase', () => {
    expect(namesExcluded('Manteca de maní', 'alergia al maní')).toBe(true);
    expect(namesExcluded('Yogur', 'intolerante a la lactosa')).toBe(true);
    expect(namesExcluded('Yogur', 'Intolerancia a la lactosa')).toBe(true);
    expect(namesExcluded('Milk', 'lactose intolerance')).toBe(true);
    expect(namesExcluded('Walnüsse', 'Nussallergie')).toBe(true);
    expect(namesExcluded('Camarones', 'maní y mariscos')).toBe(true);
  });

  it('lo que no es un grupo se compara por palabra, como siempre', () => {
    expect(namesExcluded('Cocinar a fuego bajo', 'ajo')).toBe(false);
    expect(namesExcluded('Picar los ajos', 'ajo')).toBe(true);
    expect(namesExcluded('Salsa de tomates', 'tomate')).toBe(true);
    expect(namesExcluded('Leche entera', 'leche de almendras')).toBe(false);
    expect(namesExcluded('Cualquier cosa', '')).toBe(false);
  });
});
