// Everyday Indian foods with nutrition per stated portion.
// Values are approximate: raw ingredients from IFCT 2017 (ICMR-NIN Indian Food Composition Tables) and USDA FoodData
// Central where IFCT has no entry, combined into typical home recipes with the oil stated in the portion.
// Home cooking varies most with oil (1 tsp = 5 g = 45 kcal). tests/meals.test.ts checks every row: kcal ≈ 4P + 4C + 9F.

export type Role = 'base' | 'protein' | 'veg' | 'side' | 'breakfast' | 'addon' | 'meal' | 'snack' | 'drink' | 'extra';
export type Slot = 'breakfast' | 'lunch' | 'dinner' | 'snack';
export type FoodDiet = 'veg' | 'egg' | 'chicken' | 'fish' | 'mutton';
export type Allergen = 'milk' | 'gluten' | 'peanut' | 'treenut' | 'soy' | 'egg' | 'fish' | 'shellfish';
export type Cuisine = 'any' | 'north' | 'south' | 'bengali' | 'gujarati' | 'maharashtrian';

export interface Food {
  id: string;
  name: string;
  /** what one serving is */
  portion: string;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  fibreG: number;
  role: Role;
  slots: Slot[];
  diet: FoodDiet;
  contains: Allergen[];
  cuisine: Cuisine;
  /** servings come in whole numbers (rotis, eggs) rather than halves */
  count?: boolean;
  /** other names people search or dislike by */
  aka?: string[];
}

const S: Record<string, Slot> = { B: 'breakfast', L: 'lunch', D: 'dinner', S: 'snack' };
type Opts = { diet?: FoodDiet; contains?: Allergen[]; cuisine?: Cuisine; count?: boolean; aka?: string[] };
const f = (id: string, name: string, portion: string, [kcal, proteinG, carbsG, fatG, fibreG]: number[], role: Role, slots: string, o: Opts = {}): Food => ({
  id, name, portion, kcal, proteinG, carbsG, fatG, fibreG, role,
  slots: [...slots].map((k) => S[k]), diet: o.diet ?? 'veg', contains: o.contains ?? [], cuisine: o.cuisine ?? 'any', count: o.count, aka: o.aka,
});
const north = { cuisine: 'north' as const }, south = { cuisine: 'south' as const };

export const FOODS: Food[] = [
  // ---- bases: kcal, protein, carbs, fat, fibre
  f('roti', 'Roti', '1 phulka (30 g whole-wheat atta)', [95, 3.2, 19, 0.5, 3.3], 'base', 'LD', { contains: ['gluten'], count: true, aka: ['chapati', 'phulka'] }),
  f('bajra-roti', 'Bajra roti', '1 roti (30 g bajra flour)', [102, 3.3, 18.5, 1.6, 3.5], 'base', 'LD', { count: true, aka: ['pearl millet'] }),
  f('jowar-roti', 'Jowar roti', '1 bhakri (30 g jowar flour)', [97, 3, 20, 0.5, 3], 'base', 'LD', { count: true, aka: ['bhakri', 'sorghum'] }),
  f('ragi-roti', 'Ragi roti', '1 roti (30 g ragi flour)', [95, 2.2, 20, 0.6, 3.3], 'base', 'LD', { count: true, aka: ['nachni', 'finger millet'] }),
  f('paratha', 'Plain paratha', '1 paratha (40 g atta, 1 tsp oil)', [170, 4.2, 25.6, 5.6, 4.4], 'base', 'LD', { contains: ['gluten'], count: true }),
  f('rice', 'Steamed rice', '1 katori (150 g cooked)', [192, 4, 43, 0.4, 0.6], 'base', 'LD', { aka: ['chawal', 'bhaat', 'sadam'] }),
  f('brown-rice', 'Brown rice', '1 katori (150 g cooked)', [167, 3.9, 35, 1.3, 2.7], 'base', 'LD'),
  f('jeera-rice', 'Jeera rice', '1 katori (150 g cooked, 1 tsp oil)', [233, 4, 43, 5, 0.8], 'base', 'LD', north),
  f('veg-pulao', 'Veg pulao', '1 plate (200 g)', [280, 6, 46, 8, 3], 'base', 'LD'),
  f('lemon-rice', 'Lemon rice', '1 plate (200 g, with peanuts)', [292, 5.5, 45, 10, 2], 'base', 'LD', { ...south, contains: ['peanut'], aka: ['chitranna'] }),

  // ---- protein dishes (1 katori ≈ 150 g; dals 30 g dry + 1 tsp oil tadka)
  f('moong-dal', 'Moong dal', '1 katori (30 g dry dal, 1 tsp oil)', [149, 7.4, 17.7, 5.4, 2.5], 'protein', 'LD', { aka: ['yellow dal'] }),
  f('toor-dal', 'Toor dal tadka', '1 katori (30 g dry dal, 1 tsp oil)', [145, 6.6, 17.3, 5.5, 2.7], 'protein', 'LD', { aka: ['arhar', 'dal tadka', 'varan'] }),
  f('masoor-dal', 'Masoor dal', '1 katori (30 g dry dal, 1 tsp oil)', [143, 7.4, 16.5, 5.2, 3], 'protein', 'LD', { aka: ['red lentil', 'musur'] }),
  f('chana-dal', 'Chana dal', '1 katori (30 g dry dal, 1 tsp oil)', [148, 6.5, 17, 6, 4], 'protein', 'LD'),
  f('dal-makhani', 'Dal makhani', '1 katori (with butter and cream)', [258, 9, 24, 14, 6], 'protein', 'LD', { ...north, contains: ['milk'] }),
  f('rajma', 'Rajma', '1 katori (40 g dry rajma, 1.5 tsp oil)', [214, 9.5, 27, 7.6, 7], 'protein', 'LD', { ...north, aka: ['kidney beans'] }),
  f('chole', 'Chole', '1 katori (40 g dry chana, 1.5 tsp oil)', [229, 8, 28, 9.4, 8], 'protein', 'LD', { ...north, aka: ['chana masala', 'chickpeas'] }),
  f('sambar', 'Sambar', '1 katori (200 ml)', [128, 6, 17, 4, 4], 'protein', 'LD', south),
  f('kadhi', 'Kadhi', '1 katori (curd and besan)', [149, 5, 12, 9, 1], 'protein', 'LD', { contains: ['milk'] }),
  f('paneer-bhurji', 'Paneer bhurji', '1 katori (75 g paneer, 1 tsp oil)', [262, 14.2, 5, 20.6, 1], 'protein', 'BLD', { contains: ['milk'] }),
  f('palak-paneer', 'Palak paneer', '1 katori (60 g paneer, 1 tsp oil)', [230, 14, 5, 18, 2.5], 'protein', 'LD', { ...north, contains: ['milk'], aka: ['spinach'] }),
  f('paneer-tikka', 'Paneer tikka', '75 g paneer, grilled', [246, 15, 4, 19, 0.5], 'protein', 'DS', { contains: ['milk'] }),
  f('tofu-bhurji', 'Tofu bhurji', '100 g firm tofu, 1 tsp oil', [212, 16.5, 6, 13.7, 2], 'protein', 'BLD', { contains: ['soy'] }),
  f('soya-curry', 'Soya chunk curry', '1 katori (30 g dry chunks, 1 tsp oil)', [165, 16, 13.5, 5.2, 5], 'protein', 'LD', { contains: ['soy'], aka: ['nutrela'] }),
  f('egg-curry', 'Egg curry', '2 eggs in gravy, 1.5 tsp oil', [240, 13.5, 6, 18, 1], 'protein', 'LD', { diet: 'egg', contains: ['egg'], aka: ['anda curry', 'dimer jhol'] }),
  f('egg-bhurji', 'Egg bhurji', '2 eggs, 1 tsp oil', [208, 13, 4, 15.6, 0.5], 'protein', 'BLD', { diet: 'egg', contains: ['egg'], aka: ['anda bhurji'] }),
  f('chicken-curry', 'Chicken curry', '1 katori (150 g raw boneless, 2 tsp oil)', [290, 34.5, 6, 14, 1.5], 'protein', 'LD', { diet: 'chicken' }),
  f('tandoori-chicken', 'Tandoori chicken', '2 leg pieces (about 130 g meat)', [261, 32, 4, 13, 0.5], 'protein', 'LD', { ...north, diet: 'chicken', contains: ['milk'] }),
  f('grilled-chicken', 'Grilled chicken breast', '150 g raw, 1 tsp oil', [225, 34, 2, 9, 0], 'protein', 'LD', { diet: 'chicken' }),
  f('chicken-tikka', 'Chicken tikka', '6 pieces (150 g raw)', [229, 34, 3, 9, 0.5], 'protein', 'DS', { diet: 'chicken', contains: ['milk'] }),
  f('fish-curry', 'Fish curry', '1 katori (150 g rohu or similar, 1.5 tsp oil)', [207, 25.5, 5, 9.1, 1], 'protein', 'LD', { diet: 'fish', contains: ['fish'], aka: ['macher jhol', 'meen kuzhambu', 'rohu'] }),
  f('grilled-fish', 'Grilled fish', '150 g fish, a little oil', [157, 25.5, 2, 5.2, 0], 'protein', 'LD', { diet: 'fish', contains: ['fish'], aka: ['fish tikka'] }),
  f('fish-fry', 'Fish fry', '150 g fish, shallow fried in 2 tsp oil', [242, 26.5, 7, 12, 0.5], 'protein', 'LD', { diet: 'fish', contains: ['fish'], aka: ['machh bhaja', 'tawa fry'] }),
  f('prawn-curry', 'Prawn curry', '1 katori (150 g prawns, 1.5 tsp oil)', [223, 30.5, 5, 9, 1], 'protein', 'LD', { diet: 'fish', contains: ['shellfish'], aka: ['chingri', 'shrimp'] }),
  f('mutton-curry', 'Mutton curry', '1 katori (120 g raw mutton, 2 tsp oil)', [294, 24.5, 5, 19.6, 1], 'protein', 'LD', { diet: 'mutton', aka: ['goat', 'kosha mangsho'] }),

  // ---- vegetables (1 katori ≈ 150 g, 1 tsp oil)
  f('mixed-veg', 'Mixed veg sabzi', '1 katori, 1 tsp oil', [110, 3, 12, 5.5, 4], 'veg', 'LD'),
  f('aloo-gobi', 'Aloo gobi', '1 katori, 1 tsp oil', [136, 3.5, 17, 6, 3.5], 'veg', 'LD', { ...north, aka: ['potato', 'cauliflower'] }),
  f('bhindi', 'Bhindi masala', '1 katori, 1 tsp oil', [103, 2.8, 10, 5.8, 4.5], 'veg', 'LD', { aka: ['okra', 'ladyfinger'] }),
  f('palak', 'Palak sabzi', '1 katori, 1 tsp oil', [94, 4, 7, 5.5, 3.5], 'veg', 'LD', { aka: ['spinach', 'saag'] }),
  f('lauki', 'Lauki sabzi', '1 katori, 1 tsp oil', [79, 1.5, 7, 5, 2.5], 'veg', 'LD', { aka: ['bottle gourd', 'dudhi'] }),
  f('baingan-bharta', 'Baingan bharta', '1 katori, 1.5 tsp oil', [117, 2.5, 11, 7, 5], 'veg', 'LD', { ...north, aka: ['brinjal', 'eggplant'] }),
  f('cabbage-poriyal', 'Cabbage poriyal', '1 katori, 1 tsp oil, coconut', [100, 2.5, 9, 6, 3.5], 'veg', 'LD', { ...south, aka: ['cabbage'] }),
  f('beans-thoran', 'Beans thoran', '1 katori, 1 tsp oil, coconut', [106, 3, 9, 6.5, 4], 'veg', 'LD', { ...south, aka: ['beans'] }),
  f('karela', 'Karela sabzi', '1 katori, 1 tsp oil', [90, 2, 8, 5.5, 3.5], 'veg', 'LD', { aka: ['bitter gourd'] }),
  f('jeera-aloo', 'Jeera aloo', '1 katori, 1 tsp oil', [161, 2.8, 24, 6, 2.7], 'veg', 'LD', { aka: ['potato'] }),
  f('matar-mushroom', 'Matar mushroom', '1 katori, 1 tsp oil', [124, 5.5, 12, 6, 4], 'veg', 'LD', { aka: ['peas', 'mushroom'] }),

  // ---- sides
  f('curd', 'Curd', '1 katori (150 g, toned milk)', [91, 4.7, 4.5, 6, 0], 'side', 'BLDS', { contains: ['milk'], aka: ['dahi', 'yogurt'] }),
  f('raita', 'Cucumber raita', '1 katori (150 g)', [71, 4, 6, 3.5, 0.5], 'side', 'LD', { contains: ['milk'] }),
  f('salad', 'Green salad', '1 plate (cucumber, tomato, onion, carrot)', [35, 1.5, 6.5, 0.3, 2.5], 'side', 'LD', { aka: ['kachumber'] }),
  f('rasam', 'Rasam', '1 katori (200 ml)', [60, 2, 8, 2.2, 1], 'side', 'LD', south),
  f('chaas', 'Chaas', '1 glass (250 ml)', [38, 2.5, 3.5, 1.5, 0], 'side', 'LDS', { contains: ['milk'], aka: ['buttermilk', 'mattha'] }),

  // ---- breakfasts (complete plates)
  f('poha', 'Poha', '1 plate (40 g poha, peanuts, 1 tsp oil)', [258, 5.3, 35.4, 10.5, 2.5], 'breakfast', 'B', { contains: ['peanut'], aka: ['pohe', 'chire'] }),
  f('upma', 'Upma', '1 plate (40 g rava, 1.5 tsp oil)', [216, 4.5, 33, 7.3, 2], 'breakfast', 'B', { contains: ['gluten'], aka: ['rava', 'sooji'] }),
  f('idli-sambar', 'Idli sambar', '3 idlis + 1 katori sambar', [248, 11, 41, 4.5, 5.5], 'breakfast', 'B', south),
  f('dosa', 'Plain dosa', '1 dosa + sambar + 2 tbsp coconut chutney', [331, 10.2, 41, 14, 6], 'breakfast', 'B', south),
  f('masala-dosa', 'Masala dosa', '1 dosa + sambar + chutney', [433, 11.7, 56, 18, 7.5], 'breakfast', 'B', south),
  f('uttapam', 'Uttapam', '1 uttapam + 1 katori sambar', [308, 11, 47, 8.5, 6.5], 'breakfast', 'B', south),
  f('pongal', 'Ven pongal', '1 plate (with ghee)', [278, 7, 40, 10, 2], 'breakfast', 'B', { ...south, contains: ['milk'] }),
  f('besan-chilla', 'Besan chilla', '2 chillas (60 g besan, 1 tsp oil)', [275, 13.5, 36, 8.6, 6], 'breakfast', 'B', { aka: ['cheela', 'gram flour'] }),
  f('moong-chilla', 'Moong dal chilla', '2 chillas (60 g moong dal, 1 tsp oil)', [256, 15, 36, 5.8, 5], 'breakfast', 'B', { aka: ['pesarattu'] }),
  f('oats-milk', 'Oats with milk', '40 g oats + 200 ml toned milk', [268, 11.5, 35.8, 8.8, 4], 'breakfast', 'B', { contains: ['milk'], aka: ['porridge'] }),
  f('daliya', 'Vegetable daliya', '1 bowl (40 g broken wheat, 1 tsp oil)', [195, 5.2, 31, 5.6, 6], 'breakfast', 'B', { contains: ['gluten'], aka: ['dalia', 'broken wheat'] }),
  f('paneer-paratha', 'Paneer paratha', '1 paratha (40 g atta, 40 g paneer, 1 tsp oil)', [275, 11.5, 26, 13.9, 4.4], 'breakfast', 'B', { ...north, contains: ['gluten', 'milk'] }),
  f('aloo-paratha', 'Aloo paratha', '1 paratha (1 tsp oil)', [256, 5.5, 36, 10, 4.5], 'breakfast', 'B', { ...north, contains: ['gluten'] }),
  f('thepla', 'Thepla with curd', '2 theplas + 1 katori curd', [328, 11.7, 36.5, 15, 5], 'breakfast', 'B', { cuisine: 'gujarati', contains: ['gluten', 'milk'] }),
  f('sabudana-khichdi', 'Sabudana khichdi', '1 plate (with peanuts)', [330, 4.5, 50, 12.5, 1.5], 'breakfast', 'B', { cuisine: 'maharashtrian', contains: ['peanut'] }),
  f('egg-sandwich', 'Omelette sandwich', '2 slices brown bread + 2-egg omelette', [329, 17.5, 26, 17.2, 3.5], 'breakfast', 'B', { diet: 'egg', contains: ['gluten', 'egg'] }),
  f('masala-omelette', 'Masala omelette', '2 eggs, 1 tsp oil', [204, 13, 3, 15.5, 0.5], 'addon', 'B', { diet: 'egg', contains: ['egg'] }),
  f('egg-white-omelette', 'Egg-white omelette', '4 egg whites, a little oil', [93, 14.4, 1.5, 3.2, 0], 'addon', 'B', { diet: 'egg', contains: ['egg'] }),
  f('boiled-eggs', 'Boiled eggs', '2 eggs', [150, 12.6, 1.1, 10.6, 0], 'addon', 'BS', { diet: 'egg', contains: ['egg'], aka: ['anda'] }),

  // ---- complete lunch / dinner plates
  f('khichdi', 'Moong dal khichdi', '1 bowl (250 g, 1 tsp ghee)', [279, 9, 45, 7, 4], 'meal', 'LD', { contains: ['milk'] }),
  f('curd-rice', 'Curd rice', '1 bowl (250 g)', [268, 8, 40, 8.5, 1], 'meal', 'LD', { ...south, contains: ['milk'], aka: ['thayir sadam'] }),
  f('chicken-biryani', 'Chicken biryani', '1 plate (300 g)', [493, 25, 60, 17, 2], 'meal', 'LD', { diet: 'chicken' }),
  f('mutton-biryani', 'Mutton biryani', '1 plate (300 g)', [552, 24, 60, 24, 2], 'meal', 'LD', { diet: 'mutton' }),

  // ---- snacks
  f('banana', 'Banana', '1 medium', [105, 1.3, 24, 0.4, 3.1], 'snack', 'BS', { count: true, aka: ['kela', 'fruit'] }),
  f('apple', 'Apple', '1 medium', [93, 0.5, 22, 0.3, 4.4], 'snack', 'S', { count: true, aka: ['fruit'] }),
  f('papaya', 'Papaya', '1 bowl (150 g)', [63, 0.7, 14, 0.4, 2.5], 'snack', 'BS', { aka: ['fruit'] }),
  f('guava', 'Guava', '1 medium (100 g)', [67, 2.6, 12, 1, 5.4], 'snack', 'S', { count: true, aka: ['amrood', 'fruit'] }),
  f('orange', 'Orange', '1 medium', [61, 1.2, 13.5, 0.2, 3], 'snack', 'S', { count: true, aka: ['santra', 'fruit'] }),
  f('roasted-chana', 'Roasted chana', '30 g', [111, 6.8, 17.4, 1.6, 5], 'snack', 'S', { aka: ['bhuna chana'] }),
  f('peanuts', 'Roasted peanuts', '30 g', [176, 7.3, 6.5, 14.9, 2.6], 'snack', 'S', { contains: ['peanut'], aka: ['moongphali'] }),
  f('almonds', 'Almonds', '20 g (about 15)', [116, 4.2, 4.3, 10, 2.5], 'snack', 'S', { contains: ['treenut'], aka: ['badam', 'nuts'] }),
  f('makhana', 'Roasted makhana', '30 g, 1 tsp ghee', [149, 2.9, 23, 5, 1], 'snack', 'S', { contains: ['milk'], aka: ['fox nut', 'lotus seed'] }),
  f('chana-chaat', 'Chana chaat', '1 bowl (40 g dry chana)', [162, 8, 27, 2.5, 7], 'snack', 'S', { aka: ['chickpea salad'] }),
  f('sprouts-chaat', 'Moong sprouts chaat', '1 bowl (150 g sprouts)', [68, 5, 12, 0.3, 3.5], 'snack', 'S', { aka: ['sprouts'] }),
  f('dhokla', 'Dhokla', '4 pieces (100 g)', [159, 6.5, 22, 5, 1.5], 'snack', 'BS', { cuisine: 'gujarati', aka: ['khaman'] }),

  // ---- drinks
  f('milk', 'Milk', '1 glass (250 ml toned)', [146, 7.8, 11.8, 7.5, 0], 'drink', 'BS', { contains: ['milk'], aka: ['doodh'] }),
  f('chai', 'Masala chai', '1 cup (100 ml milk, 1 tsp sugar)', [78, 3.1, 9.7, 3, 0], 'drink', 'BS', { contains: ['milk'], aka: ['tea'] }),

  // ---- for logging only (never planned)
  f('whey', 'Whey protein', '1 scoop (30 g)', [121, 24, 3, 1.5, 0], 'extra', 'BS', { contains: ['milk'], aka: ['protein powder'] }),
  f('brown-bread', 'Brown bread', '1 slice', [62, 2.2, 11.5, 0.8, 1.5], 'extra', 'BS', { contains: ['gluten'], count: true }),
  f('peanut-butter', 'Peanut butter', '1 tbsp (16 g)', [99, 3.5, 3.2, 8, 1], 'extra', 'BS', { contains: ['peanut'] }),
  f('samosa', 'Samosa', '1 piece', [263, 4, 28, 15, 2], 'extra', 'S', { contains: ['gluten'], count: true }),
  f('vada-pav', 'Vada pav', '1 piece', [288, 6, 38, 12.5, 2.5], 'extra', 'S', { cuisine: 'maharashtrian', contains: ['gluten'], count: true }),
  f('pav-bhaji', 'Pav bhaji', '1 plate (2 pav, butter)', [400, 10, 55, 15.5, 6], 'extra', 'LDS', { cuisine: 'maharashtrian', contains: ['gluten', 'milk'] }),
  f('gulab-jamun', 'Gulab jamun', '2 pieces', [304, 4, 45, 12, 0.5], 'extra', 'S', { contains: ['milk', 'gluten'], count: true, aka: ['sweet', 'mithai'] }),
  f('jalebi', 'Jalebi', '50 g', [203, 1.5, 30, 8.5, 0.3], 'extra', 'S', { contains: ['gluten'], aka: ['sweet', 'mithai'] }),
];

export const FOOD_BY_ID = new Map(FOODS.map((x) => [x.id, x]));
