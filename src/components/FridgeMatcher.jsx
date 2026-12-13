import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  filterMealsByArea,
  filterMealsByIngredient,
  isCompleteMealDetail,
  lookupMeal,
  searchMealsByName,
} from "../api/mealDb";
import { rankRecipesByFridge, normalizeIngredientTerm } from "../utils/fridgeMatcher";
import RecipeCard from "./Recipecard";
import LoadingStatus from "./LoadingStatus";
import RequestError from "./RequestError";
import EmptyState from "./EmptyState";
import { FaPlus, FaTimes, FaTrash, FaMagic, FaCarrot } from "react-icons/fa";
import "../styles/fridgeMatcher.css";

const SUGGESTED_FRIDGE_TAGS = [
  "paneer",
  "eggs",
  "tomato",
  "spinach",
  "garlic",
  "onion",
  "chicken",
  "cheese",
  "potato",
  "rice",
];

const SEED_SEARCH_TERMS = ["chicken", "pasta", "curry", "egg", "salad", "paneer"];

const FridgeMatcher = () => {
  const [tags, setTags] = useState(["tomato", "garlic", "eggs"]);
  const [inputValue, setInputValue] = useState("");
  const [fullRecipesMap, setFullRecipesMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const cacheRef = useRef({});
  const seededRef = useRef(false);
  const requestIdRef = useRef(0);

  const mergeIntoCache = useCallback((meals = []) => {
    let added = false;
    meals.forEach((meal) => {
      if (meal?.idMeal && meal.strIngredient1 && !cacheRef.current[meal.idMeal]) {
        cacheRef.current[meal.idMeal] = meal;
        added = true;
      }
    });
    if (added) {
      setFullRecipesMap({ ...cacheRef.current });
    }
  }, []);

  const hydrateForTags = useCallback(
    async (activeTags) => {
      if (!activeTags.length) return;
      const reqId = ++requestIdRef.current;
      setLoading(true);
      setError("");

      try {
        const tasks = [];

        // Seed broad pool once so common pantry combinations match immediately
        if (!seededRef.current) {
          seededRef.current = true;
          SEED_SEARCH_TERMS.forEach((term) => {
            tasks.push(
              searchMealsByName(term)
                .then((res) => res?.meals || [])
                .catch(() => [])
            );
          });
          tasks.push(
            filterMealsByArea("Indian")
              .then((res) => (res?.meals || []).slice(0, 8))
              .catch(() => [])
          );
        }

        // Fetch ingredient-specific candidates & name search for each tag
        const candidateScores = new Map();
        const ingredientRequests = activeTags.slice(0, 6).map(async (tag) => {
          const clean = normalizeIngredientTerm(tag);
          if (!clean) return;
          const [byIng, byName] = await Promise.all([
            filterMealsByIngredient(clean).catch(() => ({ meals: null })),
            searchMealsByName(clean).catch(() => ({ meals: null })),
          ]);

          if (Array.isArray(byName?.meals)) {
            mergeIntoCache(byName.meals);
          }

          (byIng?.meals || []).forEach((m) => {
            if (!m?.idMeal) return;
            candidateScores.set(m.idMeal, (candidateScores.get(m.idMeal) || 0) + 1);
          });
        });

        const [seedBatches] = await Promise.all([
          Promise.all(tasks),
          Promise.all(ingredientRequests),
        ]);

        if (reqId !== requestIdRef.current) return;

        const seedCandidates = [];
        seedBatches.forEach((batch) => {
          const full = batch.filter((m) => m?.strIngredient1);
          if (full.length) mergeIntoCache(full);
          batch.forEach((m) => {
            if (m?.idMeal && !m.strIngredient1) seedCandidates.push(m.idMeal);
          });
        });

        // Sort candidate IDs by how many user tags hit them in filter.php?i=
        const topIds = Array.from(candidateScores.entries())
          .sort((a, b) => b[1] - a[1])
          .map(([id]) => id)
          .concat(seedCandidates)
          .filter((id) => !cacheRef.current[id]);

        const uniqueToLookup = Array.from(new Set(topIds)).slice(0, 18);

        if (uniqueToLookup.length > 0) {
          const lookups = await Promise.all(
            uniqueToLookup.map((id) =>
              lookupMeal(id)
                .then((res) => res?.meals?.[0] || null)
                .catch(() => null)
            )
          );
          if (reqId !== requestIdRef.current) return;
          const valid = lookups.filter((meal) =>
            meal ? isCompleteMealDetail(meal, meal.idMeal) : false
          );
          mergeIntoCache(valid);
        }
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        console.error("Fridge matcher load failed", err);
        setError("Couldn't fetch matching recipes right now. Please try again.");
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [mergeIntoCache]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      hydrateForTags(tags);
    }, 0);
    return () => clearTimeout(timer);
  }, [tags, hydrateForTags]);

  const addTagsFromInput = (rawText) => {
    const parts = rawText
      .split(",")
      .map((s) => normalizeIngredientTerm(s))
      .filter(Boolean);

    if (!parts.length) return;

    setTags((prev) => {
      const existing = new Set(prev.map(normalizeIngredientTerm));
      const next = [...prev];
      parts.forEach((part) => {
        if (!existing.has(part)) {
          existing.add(part);
          next.push(part);
        }
      });
      return next;
    });
    setInputValue("");
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    addTagsFromInput(inputValue);
  };

  const handleRemoveTag = (tagToRemove) => {
    setTags((prev) => prev.filter((t) => t !== tagToRemove));
  };

  const handleToggleSuggested = (ing) => {
    const norm = normalizeIngredientTerm(ing);
    const exists = tags.some((t) => normalizeIngredientTerm(t) === norm);
    if (exists) {
      setTags((prev) => prev.filter((t) => normalizeIngredientTerm(t) !== norm));
    } else {
      setTags((prev) => [...prev, norm]);
    }
  };

  const matchedResults = useMemo(() => {
    const pool = Object.values(fullRecipesMap);
    return rankRecipesByFridge(pool, tags);
  }, [fullRecipesMap, tags]);

  return (
    <section className="fridge-matcher-panel" aria-label="Cook With What You Have">
      <div className="fridge-matcher-card">
        <div className="fridge-matcher-header">
          <div>
            <span className="fridge-eyebrow">
              <FaMagic aria-hidden="true" /> SMART PANTRY ENGINE
            </span>
            <h2>Cook With What You Have</h2>
            <p>
              Add ingredients from your fridge or pantry. Recipes automatically
              sort by highest match percentage and highlight what you&apos;re
              missing.
            </p>
          </div>
          {tags.length > 0 && (
            <button
              type="button"
              className="fridge-clear-btn"
              onClick={() => setTags([])}
            >
              <FaTrash aria-hidden="true" /> Clear Ingredients
            </button>
          )}
        </div>

        {/* TAG INPUT FORM */}
        <form onSubmit={handleSubmit} className="fridge-input-form">
          <div className="fridge-input-wrap">
            <FaCarrot className="fridge-input-icon" aria-hidden="true" />
            <input
              type="text"
              aria-label="Add fridge ingredient"
              placeholder="Type ingredients (e.g. paneer, eggs, tomato, spinach, garlic) and press Enter..."
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
            />
          </div>
          <button type="submit" className="fridge-add-btn">
            <FaPlus aria-hidden="true" /> Add Ingredient
          </button>
        </form>

        {/* ACTIVE INGREDIENT TAGS */}
        {tags.length > 0 && (
          <div className="fridge-active-tags" aria-label="Selected fridge ingredients">
            <span className="tags-prefix">In your fridge ({tags.length}):</span>
            <div className="fridge-tag-list">
              {tags.map((tag) => (
                <span key={tag} className="fridge-tag-chip">
                  {tag}
                  <button
                    type="button"
                    aria-label={`Remove ${tag}`}
                    onClick={() => handleRemoveTag(tag)}
                  >
                    <FaTimes />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* QUICK SUGGESTIONS */}
        <div className="fridge-suggestions-row">
          <span className="tags-prefix">Quick add:</span>
          <div className="fridge-suggestion-chips">
            {SUGGESTED_FRIDGE_TAGS.map((ing) => {
              const active = tags.some(
                (t) => normalizeIngredientTerm(t) === normalizeIngredientTerm(ing)
              );
              return (
                <button
                  key={ing}
                  type="button"
                  className={`fridge-suggest-chip ${active ? "active" : ""}`}
                  onClick={() => handleToggleSuggested(ing)}
                >
                  {active ? "✓ " : "+ "}
                  {ing}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RESULTS AREA */}
      {tags.length === 0 ? (
        <EmptyState
          className="no-recipes-found-box"
          icon="🧊"
          iconClassName="empty-emoji"
          title="Your Fridge List is Empty"
          titleAs="h3"
          description="Add a few ingredients above (like paneer, tomato, garlic, eggs, or spinach) to find recipes ranked by match percentage."
        />
      ) : loading && matchedResults.length === 0 ? (
        <LoadingStatus
          className="recipe-grid skeleton-grid"
          ariaLabel="Matching fridge ingredients"
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="recipe-card-skeleton">
              <div className="skeleton-image" />
              <div className="skeleton-content">
                <div className="skeleton-line short" />
                <div className="skeleton-line long" />
                <div className="skeleton-line medium" />
              </div>
            </div>
          ))}
        </LoadingStatus>
      ) : error && matchedResults.length === 0 ? (
        <RequestError
          message={error}
          onRetry={() => hydrateForTags(tags)}
          className="recipe-status error"
        />
      ) : matchedResults.length > 0 ? (
        <>
          <div className="results-status-bar">
            <span>
              Sorted by Match %: <strong>{matchedResults.length}</strong> recipes
              found {loading ? "• Refining matches..." : ""}
            </span>
          </div>
          <section className="recipe-grid">
            {matchedResults.slice(0, 24).map((match, idx) => (
              <RecipeCard
                key={match.recipe.idMeal}
                recipe={match.recipe}
                matchInfo={match}
                index={idx}
              />
            ))}
          </section>
        </>
      ) : (
        <EmptyState
          className="no-recipes-found-box"
          icon="🥗"
          iconClassName="empty-emoji"
          title="No Exact Ingredient Matches Yet"
          titleAs="h3"
          description="Try adding staples like onion, garlic, tomato, chicken, or egg to unlock more recipe matches."
        />
      )}
    </section>
  );
};

export default FridgeMatcher;
