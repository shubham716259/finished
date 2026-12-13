/**
 * Shopping List utilities:
 * - Ingredient name normalization & duplicate merging (summing compatible quantities)
 * - Grocery aisle categorization (Produce, Dairy & Eggs, Spices & Condiments, Grains & Pantry, Meat & Seafood)
 * - WhatsApp / Clipboard clean text formatter
 */

import { formatQuantity } from "./unitScaling.js";

export const AISLE_ORDER = [
  "🥬 Produce",
  "🥩 Meat & Seafood",
  "🧀 Dairy & Eggs",
  "🌶️ Spices & Condiments",
  "🌾 Grains & Pantry",
];

const AISLE_MATCHERS = [
  {
    aisle: "🥩 Meat & Seafood",
    keywords: [
      "chicken",
      "beef",
      "pork",
      "lamb",
      "bacon",
      "sausage",
      "meat",
      "turkey",
      "duck",
      "steak",
      "mince",
      "ham",
      "salmon",
      "fish",
      "shrimp",
      "prawn",
      "tuna",
      "cod",
      "clam",
      "squid",
      "crab",
      "mussel",
      "anchovy",
    ],
  },
  {
    aisle: "🧀 Dairy & Eggs",
    keywords: [
      "milk",
      "cheese",
      "butter",
      "ghee",
      "cream",
      "yogurt",
      "yoghurt",
      "egg",
      "cheddar",
      "mozzarella",
      "parmesan",
      "paneer",
      "feta",
      "ricotta",
      "creme",
      "buttermilk",
    ],
  },
  {
    aisle: "🥬 Produce",
    keywords: [
      "onion",
      "garlic",
      "tomato",
      "potato",
      "lemon",
      "lime",
      "carrot",
      "ginger",
      "pepper",
      "chili",
      "chilli",
      "mushroom",
      "basil",
      "cilantro",
      "coriander",
      "parsley",
      "mint",
      "thyme",
      "rosemary",
      "spinach",
      "lettuce",
      "cucumber",
      "avocado",
      "apple",
      "banana",
      "orange",
      "berry",
      "broccoli",
      "cauliflower",
      "cabbage",
      "celery",
      "zucchini",
      "courgette",
      "aubergine",
      "eggplant",
      "peas",
      "corn",
      "shallot",
      "scallion",
      "leek",
      "vegetable",
    ],
  },
  {
    aisle: "🌶️ Spices & Condiments",
    keywords: [
      "salt",
      "spice",
      "cumin",
      "paprika",
      "turmeric",
      "curry",
      "cinnamon",
      "cardamom",
      "clove",
      "nutmeg",
      "oregano",
      "chili powder",
      "garam masala",
      "masala",
      "cayenne",
      "black pepper",
      "peppercorn",
      "sauce",
      "soy",
      "vinegar",
      "mustard",
      "ketchup",
      "mayo",
      "mayonnaise",
      "honey",
      "syrup",
      "paste",
      "pesto",
      "harissa",
      "worcestershire",
      "tabasco",
      "seasoning",
      "vanilla",
    ],
  },
  {
    aisle: "🌾 Grains & Pantry",
    keywords: [
      "rice",
      "pasta",
      "spaghetti",
      "penne",
      "macaroni",
      "noodle",
      "flour",
      "bread",
      "oat",
      "sugar",
      "baking",
      "yeast",
      "oil",
      "olive oil",
      "stock",
      "broth",
      "lentil",
      "bean",
      "chickpea",
      "coconut milk",
      "tomato puree",
      "passata",
      "chopped tomatoes",
      "canned",
      "tortilla",
      "nori",
      "breadcrumb",
      "nut",
      "almond",
      "cashew",
      "peanut",
      "sesame",
      "quinoa",
      "couscous",
    ],
  },
];

export const categorizeGroceryAisle = (name = "") => {
  const lower = name.toLowerCase().trim();
  if (!lower) return "🌾 Grains & Pantry";

  // Check spices before produce if it's clearly a dried spice/powder/sauce
  if (
    lower.includes("powder") ||
    lower.includes("sauce") ||
    lower.includes("paste") ||
    lower.includes("dried") ||
    lower.includes("black pepper") ||
    lower.includes("ground ") ||
    lower.includes("seeds")
  ) {
    return "🌶️ Spices & Condiments";
  }

  for (const group of AISLE_MATCHERS) {
    if (group.keywords.some((kw) => lower.includes(kw))) {
      return group.aisle;
    }
  }

  return "🌾 Grains & Pantry";
};

const normalizeUnit = (unit = "") => {
  const u = unit.toLowerCase().replace(/\.$/, "").trim();
  const map = {
    grams: "g",
    gram: "g",
    g: "g",
    kilograms: "kg",
    kilogram: "kg",
    kg: "kg",
    milliliters: "ml",
    millilitre: "ml",
    ml: "ml",
    liters: "l",
    liter: "l",
    litres: "l",
    litre: "l",
    l: "l",
    tablespoons: "tbsp",
    tablespoon: "tbsp",
    tbs: "tbsp",
    tbsp: "tbsp",
    teaspoons: "tsp",
    teaspoon: "tsp",
    tsp: "tsp",
    cups: "cup",
    cup: "cup",
    ounces: "oz",
    ounce: "oz",
    oz: "oz",
    pounds: "lb",
    pound: "lb",
    lbs: "lb",
    lb: "lb",
    cloves: "clove",
    clove: "clove",
    cans: "can",
    can: "can",
    slices: "slice",
    slice: "slice",
    bunches: "bunch",
    bunch: "bunch",
    pinches: "pinch",
    pinch: "pinch",
  };
  return map[u] || u;
};

const parseMeasure = (rawMeasure = "") => {
  const cleaned = String(rawMeasure)
    .replace("½", " 1/2")
    .replace("¼", " 1/4")
    .replace("¾", " 3/4")
    .replace("⅓", " 1/3")
    .replace("⅔", " 2/3")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return { qty: null, unit: "", raw: "" };

  // Match mixed fraction "1 1/2 cups", fraction "1/2 cup", or decimal/number "200g" / "2 tbsp"
  const match = cleaned.match(
    /^(\d+\s+\d+\/\d+|\d+\/\d+|\d+(?:\.\d+)?)\s*(.*)$/
  );
  if (!match) {
    return { qty: null, unit: "", raw: cleaned };
  }

  const numStr = match[1];
  let qty;
  if (numStr.includes(" ")) {
    const [w, f] = numStr.split(" ");
    const [n, d] = f.split("/").map(Number);
    qty = Number(w) + (d ? n / d : 0);
  } else if (numStr.includes("/")) {
    const [n, d] = numStr.split("/").map(Number);
    qty = d ? n / d : 0;
  } else {
    qty = parseFloat(numStr);
  }

  const unitRaw = match[2].trim();
  const unit = normalizeUnit(unitRaw);
  return { qty: Number.isFinite(qty) ? qty : null, unit, raw: cleaned };
};

const formatMergedQuantities = (entries = []) => {
  const byUnit = new Map();
  const unparsed = [];

  entries.forEach((rawMeasure) => {
    if (!rawMeasure || !rawMeasure.trim()) return;
    const parsed = parseMeasure(rawMeasure);
    if (parsed.qty !== null) {
      let unit = parsed.unit || "__count__";
      let qty = parsed.qty;

      // Normalize kg -> g and l -> ml for clean summing
      if (unit === "kg") {
        unit = "g";
        qty *= 1000;
      } else if (unit === "l") {
        unit = "ml";
        qty *= 1000;
      }

      byUnit.set(unit, (byUnit.get(unit) || 0) + qty);
    } else if (!unparsed.includes(parsed.raw)) {
      unparsed.push(parsed.raw);
    }
  });

  const parts = [];
  byUnit.forEach((totalQty, unit) => {
    if (unit === "__count__") {
      parts.push(formatQuantity(totalQty));
    } else if (unit === "g" && totalQty >= 1000) {
      parts.push(`${Number((totalQty / 1000).toFixed(2))} kg`);
    } else if (unit === "ml" && totalQty >= 1000) {
      parts.push(`${Number((totalQty / 1000).toFixed(2))} L`);
    } else {
      parts.push(`${formatQuantity(totalQty)} ${unit}`);
    }
  });

  unparsed.forEach((txt) => parts.push(txt));
  return parts.join(" + ");
};

const normalizeIngredientKey = (name = "") => {
  let key = name.toLowerCase().trim().replace(/\s+/g, " ");
  // Merge simple plurals (e.g., "tomatoes" -> "tomato", "onions" -> "onion", "eggs" -> "egg")
  if (key.endsWith("oes") && key.length > 4) {
    key = key.slice(0, -2);
  } else if (key.endsWith("s") && !key.endsWith("ss") && key.length > 3) {
    key = key.slice(0, -1);
  }
  return key;
};

/**
 * Merges duplicate ingredients across planned meals & custom items,
 * summing compatible quantities and preserving source recipes.
 */
export const mergeShoppingItems = (rawItems = []) => {
  const mergedMap = new Map();

  rawItems.forEach((item) => {
    if (!item || !item.ingredient || !item.ingredient.trim()) return;
    const key = normalizeIngredientKey(item.ingredient);

    if (!mergedMap.has(key)) {
      mergedMap.set(key, {
        id: `merged-${key}`,
        ingredient: item.ingredient.trim(),
        measures: item.measure ? [item.measure.trim()] : [],
        recipes: item.recipe ? [item.recipe] : [],
        category: categorizeGroceryAisle(item.ingredient),
        isCustomOnly: !!item.isCustom,
        customIds: item.isCustom ? [item.id] : [],
        occurrences: 1,
      });
    } else {
      const existing = mergedMap.get(key);
      existing.occurrences += 1;
      if (item.measure && item.measure.trim()) {
        existing.measures.push(item.measure.trim());
      }
      if (item.recipe && !existing.recipes.includes(item.recipe)) {
        existing.recipes.push(item.recipe);
      }
      if (!item.isCustom) {
        existing.isCustomOnly = false;
      } else if (item.id) {
        existing.customIds.push(item.id);
      }
    }
  });

  return Array.from(mergedMap.values()).map((entry) => ({
    id: entry.id,
    ingredient: entry.ingredient,
    measure: formatMergedQuantities(entry.measures),
    recipe:
      entry.recipes.length > 1
        ? `${entry.recipes.length} meals (${entry.recipes.slice(0, 2).join(", ")}${
            entry.recipes.length > 2 ? ` +${entry.recipes.length - 2}` : ""
          })`
        : entry.recipes[0] || "Custom Item",
    recipes: entry.recipes,
    category: entry.category,
    isCustom: entry.isCustomOnly,
    customIds: entry.customIds,
    mergedCount: entry.occurrences,
  }));
};

export const formatShoppingListForClipboard = (
  items = [],
  checkedMap = {},
  groupBy = "department"
) => {
  if (!items.length) return "";
  let text = "🛒 *CookFusion Grocery List*\n";
  text += `_${items.length} items ready for shopping_\n\n`;

  if (groupBy === "department") {
    const groups = {};
    AISLE_ORDER.forEach((aisle) => {
      groups[aisle] = [];
    });

    items.forEach((item) => {
      const aisle = item.category || "🌾 Grains & Pantry";
      if (!groups[aisle]) groups[aisle] = [];
      groups[aisle].push(item);
    });

    Object.entries(groups).forEach(([aisle, list]) => {
      if (!list.length) return;
      text += `*${aisle}*\n`;
      list.forEach((item) => {
        const mark = checkedMap[item.id] ? "✅" : "⬜";
        text += `${mark} ${item.ingredient}${item.measure ? ` — ${item.measure}` : ""}\n`;
      });
      text += "\n";
    });
  } else {
    const byRecipe = {};
    items.forEach((item) => {
      const label = item.recipes?.[0] || item.recipe || "Custom Items";
      if (!byRecipe[label]) byRecipe[label] = [];
      byRecipe[label].push(item);
    });
    Object.entries(byRecipe).forEach(([recipeName, list]) => {
      text += `*🍽️ ${recipeName}*\n`;
      list.forEach((item) => {
        const mark = checkedMap[item.id] ? "✅" : "⬜";
        text += `${mark} ${item.ingredient}${item.measure ? ` — ${item.measure}` : ""}\n`;
      });
      text += "\n";
    });
  }

  return text.trim();
};
