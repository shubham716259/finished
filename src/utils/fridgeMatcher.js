/**
 * Fridge Ingredient Matcher utilities.
 * Normalizes user-entered ingredient tags and ranks recipes by Match Percentage,
 * reporting matched and missing ingredients clearly.
 */

import { extractRecipeIngredients } from "./recipeMeta.js";

const INGREDIENT_ALIASES = {
  paneer: ["paneer", "cottage cheese"],
  egg: ["egg", "eggs"],
  eggs: ["egg", "eggs"],
  tomato: ["tomato", "tomatoes", "cherry tomato", "plum tomato"],
  tomatoes: ["tomato", "tomatoes"],
  potato: ["potato", "potatoes"],
  potatoes: ["potato", "potatoes"],
  onion: ["onion", "onions", "shallot", "scallion", "spring onion"],
  onions: ["onion", "onions"],
  garlic: ["garlic", "garlic clove", "garlic cloves"],
  chili: ["chili", "chilli", "chilies", "chillies", "green chili", "red chili"],
  chilli: ["chili", "chilli", "chilies", "chillies"],
  pepper: ["pepper", "bell pepper", "capsicum", "black pepper"],
  chicken: ["chicken", "chicken breast", "chicken thigh", "chicken thighs"],
  cheese: ["cheese", "cheddar", "mozzarella", "parmesan", "feta", "ricotta"],
  rice: ["rice", "basmati rice", "jasmine rice"],
  pasta: ["pasta", "spaghetti", "penne", "macaroni", "fettuccine", "tagliatelle"],
  cream: ["cream", "heavy cream", "double cream", "single cream", "sour cream"],
  yogurt: ["yogurt", "yoghurt", "greek yogurt"],
};

export const normalizeIngredientTerm = (term = "") =>
  term
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const expandTagVariants = (tag) => {
  const norm = normalizeIngredientTerm(tag);
  if (!norm) return [];
  const variants = new Set([norm]);
  if (norm.endsWith("es")) variants.add(norm.slice(0, -2));
  if (norm.endsWith("s")) variants.add(norm.slice(0, -1));
  if (INGREDIENT_ALIASES[norm]) {
    INGREDIENT_ALIASES[norm].forEach((alias) => variants.add(alias));
  }
  return Array.from(variants);
};

const doesTagMatchIngredient = (tagVariants, recipeIngredient) => {
  const target = normalizeIngredientTerm(recipeIngredient);
  if (!target) return false;
  return tagVariants.some((variant) => {
    if (target === variant) return true;
    // Word-boundary or phrase match so "egg" matches "2 eggs" or "egg yolk", not "eggplant"
    const escaped = variant.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}s?\\b`, "i");
    return regex.test(target);
  });
};

/**
 * Evaluates a recipe against user-supplied ingredient tags.
 * Returns null if no recipe ingredients exist or 0 tags match.
 */
export const evaluateRecipeMatch = (recipe, fridgeTags = []) => {
  const recipeIngredients = extractRecipeIngredients(recipe);
  if (recipeIngredients.length === 0 || fridgeTags.length === 0) {
    return null;
  }

  const expandedTags = fridgeTags
    .map((t) => ({ raw: t, variants: expandTagVariants(t) }))
    .filter((t) => t.variants.length > 0);

  const matchedIngredients = [];
  const missingIngredients = [];

  recipeIngredients.forEach((item) => {
    const isMatched = expandedTags.some((tagObj) =>
      doesTagMatchIngredient(tagObj.variants, item.ingredient)
    );
    if (isMatched) {
      matchedIngredients.push(item.ingredient);
    } else {
      missingIngredients.push(item.ingredient);
    }
  });

  if (matchedIngredients.length === 0) return null;

  const totalCount = recipeIngredients.length;
  const matchedCount = matchedIngredients.length;
  const matchPercentage = Math.round((matchedCount / totalCount) * 100);

  return {
    recipe,
    matchedCount,
    totalCount,
    matchPercentage,
    matchedIngredients,
    missingIngredients,
  };
};

export const rankRecipesByFridge = (recipes = [], fridgeTags = []) => {
  if (!fridgeTags.length) return [];

  const scored = recipes
    .map((recipe) => evaluateRecipeMatch(recipe, fridgeTags))
    .filter(Boolean);

  scored.sort((a, b) => {
    if (b.matchPercentage !== a.matchPercentage) {
      return b.matchPercentage - a.matchPercentage;
    }
    if (b.matchedCount !== a.matchedCount) {
      return b.matchedCount - a.matchedCount;
    }
    return a.missingIngredients.length - b.missingIngredients.length;
  });

  return scored;
};
