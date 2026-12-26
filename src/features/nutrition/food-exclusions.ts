/**
 * Si un texto nombra algo que la persona no puede comer. Además de la palabra que escribió, se reconocen los grupos
 * de alérgenos ("lactosa" frena "yogur", "mariscos" frena "camarones") en los idiomas de la app. Ante la duda, frena:
 * perder un plato es mucho menos grave que mostrar uno que le hace mal.
 */

interface Group {
  /** Cómo lo escribe la persona. */
  aliases: string[];
  /** Qué lo nombra: palabras o frases enteras. */
  foods: string[];
  /** Frases que se le parecen pero no lo son ("leche de almendras" no es un lácteo). */
  safe?: string[];
  /** Si la frase dice esto, ese alimento viene sin el alérgeno ("pan sin TACC"). */
  freeOf?: string[];
}

/** Listas escritas como texto, separadas por coma, para que se puedan leer y ampliar. */
const list = (text: string) => text.split(',').map((t) => words(t).join(' ')).filter(Boolean);

/** Las palabras de un texto, en minúsculas, sin tildes ni signos. */
function words(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/ß/g, 'ss')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

const DAIRY_FOODS = list(
  'leche,lacteo,lacteos,yogur,yogurt,yoghurt,yogures,queso,quesos,manteca,mantequilla,crema,nata,ricota,ricotta,requeson,suero de leche,whey,caseina,caseinato,kefir,helado,flan,mozzarella,muzzarella,parmesano,provolone,provoleta,cheddar,gouda,feta,roquefort,mascarpone,' +
    'milk,cheese,butter,cream,whey,casein,buttermilk,ghee,yoghurts,ice cream,' +
    'leite,queijo,queijos,iogurte,manteiga,requeijao,' +
    'salsa blanca,bechamel,medialuna,medialunas,factura,facturas,alfajor,alfajores,chantilly,proteina en polvo,proteina de suero,protein powder,' +
    'lait,fromage,fromages,yaourt,yogourt,beurre,lactoserum,' +
    'milch,kase,joghurt,sahne,schlagsahne,quark,magerquark,speisequark,frischkase,huttenkase,magermilch,vollmilch,buttermilch,molke,skyr,' +
    'latte,formaggio,formaggi,burro,panna,parmigiano,grana,siero',
);

const DAIRY_SAFE = list(
  'leche de almendras,leche de almendra,leche de soja,leche de coco,leche de avena,leche de arroz,leche vegetal,bebida de almendras,bebida de soja,bebida de avena,bebida de arroz,' +
    'manteca de mani,manteca de cacahuate,manteca de almendras,manteca de cacao,mantequilla de mani,mantequilla de cacahuete,mantequilla de cacahuate,mantequilla de almendras,mantequilla de almendra,' +
    'proteina en polvo vegetal,vegan protein powder,' +
    'crema de mani,crema de cacahuate,crema de cacahuete,crema de almendras,crema de avellanas,crema de coco,crema vegetal,crema de zapallo,crema de calabaza,crema de verduras,crema de tomate,crema de arvejas,crema de choclo,crema de espinaca,crema de zanahoria,' +
    'yogur de soja,yogur de coco,queso vegano,queso de almendras,' +
    'almond milk,soy milk,oat milk,coconut milk,rice milk,peanut butter,almond butter,cocoa butter,coconut cream,cream of tartar,vegan cheese,vegan butter,vegan yogurt,' +
    'leite de coco,leite de amendoas,leite de soja,leite de aveia,leite de arroz,manteiga de amendoim,manteiga de cacau,queijo vegano,creme de coco,' +
    'lait de coco,lait d amande,lait de soja,lait d avoine,lait de riz,beurre de cacahuete,beurre de cacahuetes,beurre de cacao,beurre d amande,creme de coco,' +
    'latte di mandorla,latte di cocco,latte di soia,latte di avena,latte di riso,burro di arachidi,burro di cacao,burro di mandorle',
);

const DAIRY_FREE = list('sin lacteos,libre de lacteos,dairy free,sem lacticinios,sans produits laitiers,milchfrei,senza latticini');

const LACTOSE_FREE = list(
  'sin lactosa,libre de lactosa,cero lactosa,0 lactosa,deslactosado,deslactosada,lactose free,zero lactose,sem lactose,sans lactose,delactose,laktosefrei,laktosefreie,laktosefreier,laktosefreies,laktosefreien,senza lattosio,delattosato',
);

const PEANUT_FOODS = list(
  'mani,cacahuate,cacahuates,cacahuete,cacahuetes,peanut,peanuts,amendoim,arachide,arachides,arachidi,erdnuss,erdnusse,erdnussbutter,erdnussmus,pacoca,satay',
);
/** "Con le mani" es "con las manos" en italiano. */
const PEANUT_SAFE = list('le mani,le tue mani,con le mani,tra le mani');

const GROUPS: Group[] = [
  {
    aliases: list('lactosa,lactose,laktose,lattosio'),
    foods: DAIRY_FOODS,
    safe: DAIRY_SAFE,
    freeOf: [...LACTOSE_FREE, ...DAIRY_FREE],
  },
  {
    // Alergia a la leche: "sin lactosa" no alcanza.
    aliases: list(
      'lacteos,lacteo,leche,leche de vaca,proteina de leche,proteina de la leche,proteina de leche de vaca,aplv,caseina,productos lacteos,derivados lacteos,derivados de la leche,lacticinios,laticinios,leite,dairy,milk,milk protein,dairy products,lait,produits laitiers,laitages,milch,milchprodukte,milcheiweiss,latte,latticini',
    ),
    foods: DAIRY_FOODS,
    safe: DAIRY_SAFE,
    freeOf: DAIRY_FREE,
  },
  {
    aliases: list('gluten,tacc,celiaco,celiaca,celiaquia,enfermedad celiaca,celiac,coeliac,celiac disease,doenca celiaca,coeliaque,zoliakie,celiachia,celiaco,glutine,trigo,wheat,ble,weizen,frumento'),
    foods: list(
      'gluten,trigo,pan,panes,harina,fideos,pasta,pastas,tallarines,noquis,ravioles,sorrentinos,galletitas,galletas,bizcochos,tostadas,semola,cuscus,cebada,centeno,avena,cerveza,seitan,salvado,bulgur,espelta,pan rallado,milanesa,milanesas,rebozado,empanada,empanadas,pizza,factura,facturas,medialuna,medialunas,salsa de soja,tarta,tartas,torta,tortas,budin,bizcochuelo,alfajor,alfajores,sandwich,sandwiches,sanguche,panqueque,panqueques,crepe,crepes,waffle,waffles,salsa blanca,bechamel,pancake,pancakes,brownie,muffin,cake,' +
        'wheat,bread,flour,noodles,couscous,barley,rye,oats,oat,oatmeal,crackers,breadcrumbs,cookies,beer,spelt,soy sauce,bagel,' +
        'pao,paes,farinha,macarrao,massa,aveia,cevada,centeio,biscoito,bolacha,torrada,torradas,' +
        'ble,pain,farine,pates,avoine,orge,seigle,biscuits,chapelure,semoule,' +
        'weizen,weizenmehl,brot,brotchen,mehl,nudeln,hafer,haferflocken,gerste,roggen,dinkel,vollkornbrot,paniermehl,griess,' +
        'frumento,grano duro,pane,farina,orzo,segale,biscotti,pangrattato,farro,fette biscottate',
    ),
    safe: list(
      'harina de arroz,harina de maiz,harina de almendras,harina de almendra,harina de coco,harina de garbanzo,harina de garbanzos,harina de mandioca,harina de lentejas,harina de papa,harina de sarraceno,harina de trigo sarraceno,trigo sarraceno,fideos de arroz,fideos de konjac,pasta de arroz,pasta de mani,pasta de sesamo,pasta de aceitunas,pasta de tomate,pasta de curry,pasta de miso,pan de arroz,galletas de arroz,galletitas de arroz,tostadas de arroz,' +
        // "Tostadas" también es un adjetivo.
        ['mani', 'almendras', 'nueces', 'avellanas', 'semillas', 'semilla', 'castanas', 'pistachos', 'garbanzos', 'sesamo', 'coco', 'cebolla', 'verduras', 'quinoa', 'arroz']
          .map((food) => `${food} tostada,${food} tostadas`)
          .join(',') +
        ',' +
        'torta de arroz,tortas de arroz,rice cake,rice cakes,budin de chia,' +
        'rice flour,corn flour,almond flour,coconut flour,chickpea flour,rice noodles,rice pasta,rice crackers,rice bread,the pan,a pan,frying pan,stick pan,hot pan,large pan,small pan,baking pan,sheet pan,your pan,same pan,' +
        'farinha de arroz,farinha de mandioca,farinha de milho,farinha de amendoas,massa de arroz,massa de tomate,' +
        'farine de riz,farine de mais,farine de sarrasin,farine d amande,nouilles de riz,pates de riz,galettes de riz,' +
        'farina di riso,farina di mais,farina di mandorle,pasta di riso,pasta di mandorle,pasta di pistacchio,pasta di arachidi,noodles de arroz',
    ),
    freeOf: list('sin gluten,sin tacc,libre de gluten,gluten free,sem gluten,sans gluten,glutenfrei,glutenfreie,glutenfreier,glutenfreies,glutenfreien,senza glutine'),
  },
  {
    aliases: list('mariscos,marisco,frutos del mar,frutos de mar,crustaceos,moluscos,shellfish,seafood,frutos do mar,fruits de mer,crustaces,mollusques,meeresfruchte,schalentiere,krebstiere,weichtiere,frutti di mare,crostacei,molluschi'),
    foods: list(
      'marisco,mariscos,camaron,camarones,langostino,langostinos,gamba,gambas,mejillon,mejillones,almeja,almejas,ostra,ostras,calamar,calamares,pulpo,cangrejo,cangrejos,langosta,vieira,vieiras,berberecho,berberechos,sepia,chipiron,chipirones,kanikama,surimi,rabas,' +
        'shrimp,shrimps,prawn,prawns,mussel,mussels,clam,clams,oyster,oysters,squid,calamari,octopus,crab,lobster,scallop,scallops,' +
        'camarao,camaroes,mexilhao,mexilhoes,lula,lulas,polvo,caranguejo,lagosta,' +
        'crevette,crevettes,moule,moules,huitre,huitres,calmar,calmars,poulpe,crabe,homard,palourde,palourdes,saint jacques,' +
        'garnele,garnelen,krabbe,krabben,muschel,muscheln,miesmuscheln,tintenfisch,krebs,hummer,austern,' +
        'gambero,gamberi,gamberetti,cozze,cozza,vongole,vongola,polpo,granchio,aragosta,ostriche,capesante,scampi',
    ),
    // "En polvo" es lo molido, no el pulpo en portugués.
    safe: list('en polvo,al polvo,de polvo,polvo de hornear,polvo para hornear,moule a'),
  },
  {
    aliases: list('pescado,pescados,fish,peixe,peixes,poisson,poissons,fisch,pesce,pesci'),
    foods: list(
      'pescado,atun,salmon,merluza,trucha,sardina,sardinas,anchoa,anchoas,bacalao,caballa,pejerrey,corvina,lenguado,tilapia,surimi,kanikama,pez espada,' +
        'fish,tuna,hake,cod,trout,sardine,sardines,anchovy,anchovies,mackerel,haddock,sea bass,' +
        'peixe,atum,salmao,bacalhau,sardinha,' +
        'poisson,thon,saumon,cabillaud,merlu,truite,anchois,maquereau,colin,' +
        'fisch,thunfisch,lachs,kabeljau,forelle,makrele,hering,seelachs,' +
        'pesce,tonno,salmone,merluzzo,trota,acciughe,alici,sgombro,ceviche',
    ),
  },
  {
    // En el uso de acá "frutos secos" suele incluir el maní, así que también se frena.
    aliases: list('frutos secos,fruto seco,nueces,nuez,nut,nuts,tree nuts,castanhas,oleaginosas,nozes,noz,fruits a coque,noix,nuss,nusse,schalenfruchte,frutta secca,frutta a guscio,noci'),
    foods: [
      ...list(
        'frutos secos,nuez,nueces,almendra,almendras,avellana,avellanas,castana,castanas,pistacho,pistachos,anacardo,anacardos,caju,pecan,macadamia,praline,mazapan,turron,nutella,granola,pesto,' +
          'walnut,walnuts,almond,almonds,hazelnut,hazelnuts,pistachio,pistachios,cashew,cashews,nut,nuts,marzipan,' +
          'castanha,castanhas,noz,nozes,amendoa,amendoas,avela,avelas,pistache,' +
          'noix,amande,amandes,noisette,noisettes,pistaches,' +
          'walnuss,walnusse,haselnuss,haselnusse,mandel,mandeln,pistazie,pistazien,cashewkerne,nusse,' +
          'noce,noci,mandorla,mandorle,nocciola,nocciole,pistacchio,pistacchi,anacardi',
      ),
      ...PEANUT_FOODS,
    ],
    safe: [...list('nuez moscada,noix de muscade,noix de coco,noce moscata,noz moscada,noix saint jacques'), ...PEANUT_SAFE],
    freeOf: list('sin frutos secos,nut free'),
  },
  {
    aliases: list('mani,cacahuate,cacahuete,cacahuetes,peanut,peanuts,amendoim,arachide,arachides,arachidi,erdnuss,erdnusse'),
    foods: PEANUT_FOODS,
    safe: PEANUT_SAFE,
  },
  {
    aliases: list('huevo,huevos,egg,eggs,ovo,ovos,oeuf,oeufs,ei,eier,uovo,uova'),
    foods: list(
      'huevo,huevos,claras,yema,yemas,mayonesa,merengue,omelette,omelet,' +
        'egg,eggs,mayonnaise,mayo,meringue,' +
        'ovo,ovos,gema,gemas,maionese,' +
        'oeuf,oeufs,' +
        'ei,eier,eigelb,ruhrei,spiegelei,' +
        'uovo,uova,tuorlo,tuorli,albume,albumi,frittata,' +
        'tortilla de papa,tortilla de papas,tortilla de patata,tortilla de patatas,tortilla espanola,tortilla de verduras,tortilla de espinaca,tortilla de acelga,revuelto,flan,panqueque,panqueques,waffle,waffles,pancake,pancakes,crepe,crepes,bizcochuelo,budin,torta,medialuna,medialunas,factura,facturas',
    ),
    safe: list('tofu revuelto,torta de arroz,tortas de arroz,rice cake,rice cakes,budin de chia,mayonesa vegana,vegan mayonnaise,vegan mayo,maionese vegana,maionese vegan'),
    freeOf: list('sin huevo,libre de huevo,egg free,sem ovo,sans oeuf,sans oeufs,ohne ei,eifrei,senza uova'),
  },
  {
    aliases: list('soja,soya,soy'),
    foods: list('soja,soya,soy,tofu,tempeh,edamame,miso,tamari,sojabohnen,sojasauce,sojadrink'),
    freeOf: list('sin soja,soy free'),
  },
  {
    aliases: list('sesamo,ajonjoli,sesame,gergelim,sesam'),
    foods: list('sesamo,ajonjoli,sesame,gergelim,sesam,tahini,tahina,hummus,humus,halva'),
  },
  {
    aliases: list('cerdo,carne de cerdo,chancho,puerco,pork,porco,carne de porco,porc,schwein,schweinefleisch,maiale'),
    foods: list(
      'cerdo,chancho,puerco,jamon,panceta,tocino,bacon,bondiola,chorizo,salame,salami,salchicha,salchichas,mortadela,longaniza,fiambre,' +
        'pork,ham,' +
        'porco,presunto,linguica,' +
        'porc,jambon,lardons,saucisson,' +
        'schwein,schweinefleisch,schinken,speck,' +
        'maiale,prosciutto,pancetta,salsiccia',
    ),
    safe: list('salchicha de pollo,salchichas de pollo,salchicha de pavo,salchicha vegetal,fiambre de pavo,fiambre de pollo,jamon de pavo,jamon de pollo,chorizo de pollo,salame de pavo,turkey ham,turkey bacon,presunto de peru,jambon de dinde,prosciutto di tacchino'),
  },
];

/** Lo que se escribe alrededor del alimento: "alergia al…", "intolerante a la…", "lactose intolerance". */
const LEAD = /^(?:(?:soy |tengo )?(?:alergic[oa]|alergia|intolerante|intolerancia|allergic|allergy|intolerant|intolerance|allergique|allergie|allergico|allergia|intolleranza|intollerante)(?: (?:a la|a los|a las|a l|alla|al|aux|au|ao|a|to|gegen|zu))*|sin|nada de|no como|no consumo|no) /;
const TAIL = / ?(?:allergy|intolerance|allergie|intoleranz|unvertraglichkeit|intolleranza)$/;

/** Lo que escribió, limpio: puede traer varios alimentos juntos. */
function parts(term: string): string[] {
  return term
    .toLowerCase()
    .split(/[,;/+]| y | and | und | et /)
    .map((part) => words(part).join(' ').replace(LEAD, '').replace(TAIL, '').trim())
    .filter(Boolean);
}

/** Una palabra y sus posibles singulares ("nueces" → "nuez", "ajos" → "ajo"). Las muy cortas quedan como están. */
const forms = (word: string) =>
  word.length <= 3
    ? [word]
    : [word, ...(word.endsWith('s') ? [word.slice(0, -1)] : []), ...(word.endsWith('es') ? [word.slice(0, -2)] : []), ...(word.endsWith('ces') ? [`${word.slice(0, -3)}z`] : [])];

const sameWord = (a: string, b: string) => forms(a).some((x) => forms(b).includes(x));

/** Si esas palabras aparecen juntas y en orden. */
const has = (have: string[], want: string[]) =>
  have.some((_, i) => want.every((w, j) => have[i + j] !== undefined && sameWord(have[i + j]!, w)));

/**
 * Lo que escribió tal cual: por palabras enteras ("ajo" no está en "bajo"); las de una sola palabra larga valen
 * también como comienzo de otra, para las compuestas ("Erdnuss" en "Erdnussbutter").
 */
function literal(have: string[], want: string): boolean {
  const wanted = want.split(' ');
  if (wanted.join('').length < 3) return false;
  if (has(have, wanted)) return true;
  return wanted.length === 1 && forms(want).some((stem) => stem.length >= 5 && have.some((w) => w.startsWith(stem)));
}

/** Saca las frases que sólo se parecen, para que no cuenten. Las largas primero. */
function withoutSafe(have: string[], safe: string[]): string[] {
  let text = ` ${have.join(' ')} `;
  for (const phrase of [...safe].sort((a, b) => b.length - a.length)) text = text.split(` ${phrase} `).join(' | ');
  return text.split(' ').filter(Boolean);
}

/** Si el texto nombra ese alimento, o algo de su grupo. */
export function namesExcluded(text: string, term: string): boolean {
  return parts(term).some((part) => {
    const group = GROUPS.find((g) => g.aliases.includes(part));
    if (!group) return literal(words(text), part);
    // Frase por frase: un "sin lactosa" sólo vale para lo que tiene al lado.
    return text.split(/[.,;:!?()\n]+/).some((clause) => {
      let have = words(clause);
      const joined = ` ${have.join(' ')} `;
      if (group.freeOf?.some((free) => joined.includes(` ${free} `))) return false;
      have = withoutSafe(have, group.safe ?? []);
      // La palabra suelta "ei" o "ble" sólo cuenta entera; el resto, con sus plurales.
      return literal(have, part) || group.foods.some((food) => has(have, food.split(' ')));
    });
  });
}

/** Los alimentos prohibidos que aparecen nombrados en alguno de los textos. */
export const excludedIn = (texts: string[], forbidden: string[]) =>
  forbidden.filter((term) => texts.some((text) => namesExcluded(text, term)));
