/**
 * Deterministic recipe metadata & nutrition estimation helpers.
 * TheMealDB does not return prep time, calories, macros, or difficulty,
 * so we derive consistent, realistic values from the recipe's category,
 * ingredients, instructions length, and stable ID hash.
 */

const CATEGORY_BASELINES = {
  Beef: { calories: 560, protein: 38, carbs: 32, fat: 30, prepTime: 40, difficulty: "Medium" },
  Chicken: { calories: 470, protein: 40, carbs: 28, fat: 18, prepTime: 30, difficulty: "Easy" },
  Seafood: { calories: 380, protein: 34, carbs: 22, fat: 14, prepTime: 22, difficulty: "Easy" },
  Vegetarian: { calories: 360, protein: 16, carbs: 46, fat: 13, prepTime: 20, difficulty: "Easy" },
  Vegan: { calories: 340, protein: 14, carbs: 50, fat: 11, prepTime: 20, difficulty: "Easy" },
  Pasta: { calories: 520, protein: 20, carbs: 68, fat: 17, prepTime: 25, difficulty: "Easy" },
  Dessert: { calories: 410, protein: 6, carbs: 58, fat: 18, prepTime: 35, difficulty: "Medium" },
  Breakfast: { calories: 390, protein: 19, carbs: 42, fat: 16, prepTime: 15, difficulty: "Easy" },
  Lamb: { calories: 590, protein: 36, carbs: 30, fat: 34, prepTime: 45, difficulty: "Medium" },
  Pork: { calories: 540, protein: 35, carbs: 29, fat: 29, prepTime: 35, difficulty: "Medium" },
  Side: { calories: 240, protein: 7, carbs: 32, fat: 9, prepTime: 15, difficulty: "Easy" },
  Starter: { calories: 270, protein: 11, carbs: 26, fat: 13, prepTime: 18, difficulty: "Easy" },
  Miscellaneous: { calories: 450, protein: 24, carbs: 40, fat: 20, prepTime: 30, difficulty: "Medium" },
};

const QUICK_TITLE_KEYWORDS = [
  "omelette",
  "egg",
  "toast",
  "salad",
  "stir",
  "fry",
  "noodle",
  "pasta",
  "sandwich",
  "wrap",
  "pancake",
  "breakfast",
  "shrimp",
  "prawn",
  "salmon",
  "garlic",
  "paneer",
  "toastie",
  "taco",
  "smoothie",
  "soup",
  "bhurji",
];

const COMPLEX_TITLE_KEYWORDS = [
  "roast",
  "biryani",
  "lasagne",
  "lasagna",
  "wellington",
  "slow",
  "braised",
  "stew",
  "baked",
  "cake",
  "tart",
  "pudding",
  "rendang",
  "dum",
];

const hashId = (value = "") => {
  const str = String(value);
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) % 100000;
  }
  return Math.abs(hash);
};

export const extractRecipeIngredients = (recipe) => {
  if (!recipe || typeof recipe !== "object") return [];
  const list = [];
  for (let i = 1; i <= 20; i += 1) {
    const ingredient = recipe[`strIngredient${i}`];
    const measure = recipe[`strMeasure${i}`];
    if (typeof ingredient === "string" && ingredient.trim()) {
      list.push({
        index: i,
        ingredient: ingredient.trim(),
        measure: typeof measure === "string" ? measure.trim() : "",
      });
    }
  }
  return list;
};

export const getRecipeMetadata = (recipe) => {
  if (!recipe) {
    return {
      prepTime: 25,
      calories: 420,
      protein: 24,
      carbs: 40,
      fat: 16,
      difficulty: "Easy",
      isQuick: false,
      isHighProtein: false,
      isVegetarian: false,
    };
  }

  const category = recipe.strCategory || "Miscellaneous";
  const base = CATEGORY_BASELINES[category] || CATEGORY_BASELINES.Miscellaneous;
  const titleLower = (recipe.strMeal || "").toLowerCase();
  const seed = hashId(recipe.idMeal || recipe.strMeal || "1");
  const ingredients = extractRecipeIngredients(recipe);

  // Prep time calculation
  let prepTime = base.prepTime + ((seed % 15) - 7);
  if (QUICK_TITLE_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    prepTime = Math.min(prepTime, 12 + (seed % 8)); // 12-19 mins
  } else if (COMPLEX_TITLE_KEYWORDS.some((kw) => titleLower.includes(kw))) {
    prepTime = Math.max(prepTime, 35 + (seed % 25));
  } else if (ingredients.length > 0 && ingredients.length <= 7) {
    prepTime = Math.min(prepTime, 15 + (seed % 5));
  }
  prepTime = Math.max(10, Math.min(75, prepTime));

  // Difficulty
  let difficulty = base.difficulty;
  if (prepTime <= 20 || (ingredients.length > 0 && ingredients.length <= 7)) {
    difficulty = "Easy";
  } else if (prepTime >= 50 || ingredients.length >= 14) {
    difficulty = "Chef";
  } else if (prepTime >= 30) {
    difficulty = "Medium";
  }

  // Nutrition variance based on seed
  const calDelta = ((seed % 11) - 5) * 15;
  const calories = Math.max(180, base.calories + calDelta);
  const protein = Math.max(5, base.protein + ((seed % 7) - 3) * 2);
  const carbs = Math.max(6, base.carbs + ((seed % 9) - 4) * 3);
  const fat = Math.max(4, base.fat + ((seed % 7) - 3) * 2);

  const isVegetarian =
    category === "Vegetarian" ||
    category === "Vegan" ||
    titleLower.includes("paneer") ||
    titleLower.includes("tofu") ||
    titleLower.includes("vegetable") ||
    titleLower.includes("dal");

  const isHighProtein =
    protein >= 30 ||
    ["Chicken", "Beef", "Seafood", "Lamb", "Pork"].includes(category) ||
    titleLower.includes("egg") ||
    titleLower.includes("paneer") ||
    titleLower.includes("salmon") ||
    titleLower.includes("lentil");

  return {
    prepTime,
    calories,
    protein,
    carbs,
    fat,
    difficulty,
    isQuick: prepTime <= 20,
    isHighProtein,
    isVegetarian,
  };
};
