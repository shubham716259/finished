import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import { EASE_OUT } from "../utils/motionVariants";
import {
  cacheRecipe,
  selectIsFavorite,
  toggleFavorite,
} from "../store/favoritesSlice";
import { useToast } from "../context/ToastContext";
import {
  filterMealsByCategory,
  getIngredientImageUrl,
  isCompleteMealDetail,
  lookupMeal,
} from "../api/mealDb";
import { formatIngredientMeasure } from "../utils/unitScaling";
import { getRecipeMetadata } from "../utils/recipeMeta";
import { formatCountdown } from "../utils/timerParser";
import PlannerModal from "../components/PlannerModal";
import CookingModeModal from "../components/CookingModeModal";
import StepInstructionText from "../components/StepInstructionText";
import RecipeCard from "../components/Recipecard";
import LoadingStatus from "../components/LoadingStatus";
import RequestError from "../components/RequestError";
import {
  FaHeart,
  FaRegHeart,
  FaCalendarPlus,
  FaShoppingCart,
  FaPrint,
  FaShareAlt,
  FaPlay,
  FaClock,
  FaUsers,
  FaUtensils,
  FaCheck,
  FaArrowLeft,
  FaStopwatch,
  FaFire,
  FaBalanceScale,
} from "react-icons/fa";
import "../styles/details.css";

const RecipeDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { addToast } = useToast();

  const [recipe, setRecipe] = useState(null);
  const favorite = useSelector((state) => selectIsFavorite(state, recipe?.idMeal));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [relatedRecipes, setRelatedRecipes] = useState([]);
  const [relatedLoading, setRelatedLoading] = useState(false);
  const [relatedError, setRelatedError] = useState("");
  const inFlightRecipeIdsRef = useRef(new Set());
  const requestTokenRef = useRef(0);

  // Interactive Features
  const [scaleFactor, setScaleFactor] = useState(1); // 1x, 2x, 4x
  const baseServings = 4;
  const servings = baseServings * scaleFactor;
  const [unitSystem, setUnitSystem] = useState("metric"); // 'metric' | 'imperial'
  const [showCookingMode, setShowCookingMode] = useState(false);
  const [checkedIngredients, setCheckedIngredients] = useState({});
  const [activeStep, setActiveStep] = useState(null);

  // Cooking Timer state
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);

  const fetchRelated = useCallback(async (category, currentId, requestToken) => {
    setRelatedLoading(true);
    setRelatedError("");
    try {
      const data = await filterMealsByCategory(category);
      if (requestTokenRef.current !== requestToken) return;
      if (data.meals) {
        const filtered = data.meals
          .filter((m) => m.idMeal !== currentId)
          .slice(0, 4);
        setRelatedRecipes(filtered);
      }
    } catch (e) {
      if (requestTokenRef.current !== requestToken) return;
      console.error("Failed to load related recipes", e);
      setRelatedError(
        "Couldn't load related recipes. Check your connection and try again."
      );
    } finally {
      if (requestTokenRef.current === requestToken) {
        setRelatedLoading(false);
      }
    }
  }, []);

  const fetchRecipe = useCallback(async () => {
    if (inFlightRecipeIdsRef.current.has(id)) return;

    inFlightRecipeIdsRef.current.add(id);
    const requestToken = ++requestTokenRef.current;
    setLoading(true);
    setError("");
    setRecipe(null);
    setCheckedIngredients({});
    setActiveStep(null);
    setTimerSeconds(0);
    setIsTimerRunning(false);
    setRelatedRecipes([]);
    setRelatedError("");
    setRelatedLoading(false);

    try {
      const data = await lookupMeal(id, {
        checkStatus: true,
        errorMessage: "Failed to fetch recipe",
      });

      if (requestTokenRef.current !== requestToken) return;
      if (!data?.meals || data.meals.length === 0) {
        setError("Recipe not found.");
        return;
      }

      const meal = data.meals[0];
      if (!isCompleteMealDetail(meal, id)) {
        setError("Recipe details are incomplete. Please try again later.");
        return;
      }

      setRecipe(meal);
      dispatch(cacheRecipe(meal));

      if (meal.strCategory) {
        fetchRelated(meal.strCategory, meal.idMeal, requestToken);
      }
    } catch (err) {
      console.error(err);
      if (requestTokenRef.current === requestToken) {
        setError("Unable to load recipe details.");
      }
    } finally {
      inFlightRecipeIdsRef.current.delete(id);
      if (requestTokenRef.current === requestToken) {
        setLoading(false);
      }
    }
  }, [id, dispatch, fetchRelated]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (active) fetchRecipe();
    });
    return () => {
      active = false;
      requestTokenRef.current += 1;
    };
  }, [fetchRecipe]);

  // Timer countdown effect
  useEffect(() => {
    if (!isTimerRunning) return undefined;
    const interval = setInterval(() => {
      setTimerSeconds((sec) => {
        if (sec <= 1) {
          setIsTimerRunning(false);
          addToast("⏰ Cooking Timer Finished!", "success");
          return 0;
        }
        return sec - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning, addToast]);

  const startTimerSeconds = (seconds, label) => {
    setTimerSeconds(seconds);
    setIsTimerRunning(true);
    addToast(`Timer set for ${label} ⏱️`, "info");
  };

  const startTimer = (minutes) => {
    startTimerSeconds(minutes * 60, `${minutes} minutes`);
  };

  const toggleTimerPause = () => {
    setIsTimerRunning((prev) => !prev);
  };

  const resetTimer = () => {
    setIsTimerRunning(false);
    setTimerSeconds(0);
  };

  const recipeMeta = useMemo(() => getRecipeMetadata(recipe), [recipe]);

  // Extract ingredients
  const rawIngredients = useMemo(() => {
    if (!recipe) return [];
    const list = [];
    for (let i = 1; i <= 20; i++) {
      const ingredient = recipe[`strIngredient${i}`];
      const measure = recipe[`strMeasure${i}`];
      if (ingredient && ingredient.trim() !== "") {
        list.push({
          id: i,
          ingredient: ingredient.trim(),
          measure: measure ? measure.trim() : "",
        });
      }
    }
    return list;
  }, [recipe]);

  // Scaled & unit-converted ingredients
  const ingredients = useMemo(() => {
    return rawIngredients.map((item) => ({
      ...item,
      scaledMeasure: formatIngredientMeasure(item.measure, scaleFactor, unitSystem),
      imageUrl: getIngredientImageUrl(item.ingredient),
    }));
  }, [rawIngredients, scaleFactor, unitSystem]);

  // Extract steps
  const steps = useMemo(() => {
    if (!recipe || !recipe.strInstructions) return [];
    return recipe.strInstructions
      .split(/\r?\n/)
      .map((step) => step.trim())
      .filter((step) => step.length > 5);
  }, [recipe]);

  const toggleIngredientCheck = (idx) => {
    setCheckedIngredients((prev) => ({
      ...prev,
      [idx]: !prev[idx],
    }));
  };

  // 1-Click Push to Shopping List
  const handleAddAllToShoppingList = () => {
    if (!ingredients.length) return;

    try {
      const saved = localStorage.getItem("customShoppingItems");
      const existing = saved ? JSON.parse(saved) : [];

      const newItems = ingredients.map((item) => ({
        id: `recipe-${recipe.idMeal}-${item.id}-${Date.now()}`,
        ingredient: item.ingredient,
        measure: item.scaledMeasure || item.measure,
        recipe: recipe.strMeal,
        checked: false,
      }));

      // Add without exact duplicate ingredient/recipe pairs
      const updated = [...existing, ...newItems];
      localStorage.setItem("customShoppingItems", JSON.stringify(updated));

      addToast(
        `Added ${ingredients.length} ingredients to your Shopping List! 🛒`,
        "cart"
      );
    } catch (e) {
      console.error(e);
      addToast("Failed to add to shopping list", "error");
    }
  };

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    addToast("Recipe link copied to clipboard! 🔗", "success");
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) {
    return (
      <main className="recipe-details-page">
        <LoadingStatus
          className="recipe-details-status"
          spinnerClassName="details-loader"
          ariaLabel="Preparing recipe details"
        >
          <p>Preparing recipe details...</p>
        </LoadingStatus>
      </main>
    );
  }

  if (error || !recipe) {
    return (
      <main className="recipe-details-page">
        <div className="recipe-details-status">
          <RequestError
            message={error || "Couldn't load recipe details. Check your connection and try again."}
            onRetry={fetchRecipe}
          />
          <Link to="/recipes" className="back-recipes-btn">
            &larr; Back to Recipes
          </Link>
        </div>
      </main>
    );
  }

  const checkedCount = Object.values(checkedIngredients).filter(Boolean).length;
  const handleToggleFavorite = () => {
    dispatch(toggleFavorite(recipe));
    addToast(
      favorite
        ? `Removed "${recipe.strMeal}" from Favorites`
        : `Added "${recipe.strMeal}" to Favorites! ❤️`,
      favorite ? "info" : "heart"
    );
  };

  return (
    <main className="recipe-details-page">
      {/* NAVIGATION / TOP BAR */}
      <div className="details-top-bar">
        <button
          type="button"
          className="back-recipes-btn"
          onClick={() => navigate(-1)}
        >
          <FaArrowLeft /> Back
        </button>

        <div className="top-action-buttons">
          <button
            type="button"
            className="action-pill-btn share-btn"
            onClick={handleShare}
            title="Share Recipe"
          >
            <FaShareAlt /> Share
          </button>
          <button
            type="button"
            className="action-pill-btn print-btn"
            onClick={handlePrint}
            title="Print Recipe"
          >
            <FaPrint /> Print
          </button>
        </div>
      </div>

      {/* =========================
          HERO SECTION
      ========================= */}
      <motion.section
        className="recipe-details-hero"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
      >
        <div className="recipe-details-image">
          <img src={recipe.strMealThumb} alt={recipe.strMeal} />
          <motion.button
            type="button"
            className={`details-favorite ${favorite ? "active" : ""}`}
            onClick={handleToggleFavorite}
            whileTap={{ scale: 0.9 }}
            title={favorite ? "Remove from Favorites" : "Add to Favorites"}
            aria-label={favorite ? "Remove from Favorites" : "Add to Favorites"}
            aria-pressed={favorite}
          >
            {favorite ? <FaHeart aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
          </motion.button>
        </div>

        <div className="recipe-details-info">
          <div className="details-category-row">
            {recipe.strCategory && (
              <span className="details-category">{recipe.strCategory}</span>
            )}
            {recipe.strArea && (
              <span className="details-cuisine-badge">🌍 {recipe.strArea} Cuisine</span>
            )}
            <span
              className={`card-difficulty-pill difficulty-${recipeMeta.difficulty.toLowerCase()}`}
            >
              {recipeMeta.difficulty}
            </span>
          </div>

          <h1>{recipe.strMeal}</h1>

          {recipe.strTags && (
            <div className="details-tags">
              {recipe.strTags.split(",").map((tag) => (
                <span key={tag.trim()} className="recipe-tag-chip">
                  #{tag.trim()}
                </span>
              ))}
            </div>
          )}

          {/* QUICK SUMMARY PILLS */}
          <div className="details-meta-grid">
            <div className="meta-card">
              <FaUtensils className="meta-icon" />
              <div>
                <span className="meta-label">Ingredients</span>
                <strong>{ingredients.length} items</strong>
              </div>
            </div>
            <div className="meta-card">
              <FaClock className="meta-icon" />
              <div>
                <span className="meta-label">Prep & Cook</span>
                <strong>~{recipeMeta.prepTime} mins</strong>
              </div>
            </div>
            <div className="meta-card">
              <FaFire className="meta-icon" />
              <div>
                <span className="meta-label">Est. Calories</span>
                <strong>{recipeMeta.calories} kcal / srv</strong>
              </div>
            </div>
            <div className="meta-card">
              <FaUsers className="meta-icon" />
              <div>
                <span className="meta-label">Servings</span>
                <strong>{servings} Servings ({scaleFactor}x)</strong>
              </div>
            </div>
          </div>

          {/* ACTION BUTTONS */}
          <div className="details-primary-actions">
            <button
              type="button"
              className="btn-start-cooking-mode"
              onClick={() => setShowCookingMode(true)}
            >
              <FaPlay /> Start Cooking Mode
            </button>
            <button
              type="button"
              className="btn-plan-recipe"
              onClick={() => setShowPlanModal(true)}
            >
              <FaCalendarPlus /> Add to Weekly Plan
            </button>
            <button
              type="button"
              className="btn-add-shopping"
              onClick={handleAddAllToShoppingList}
            >
              <FaShoppingCart /> Add to Shopping List
            </button>
          </div>
        </div>
      </motion.section>

      {/* =========================
          COOKING COMPANION TOOLS
      ========================= */}
      <section className="cooking-companion-bar">
        {/* SERVINGS SCALER (1x, 2x, 4x) */}
        <div className="servings-scaler-box">
          <span className="scaler-title">
            <FaUsers /> Scale Batch:
          </span>
          <div className="servings-buttons" role="group" aria-label="Serving size multiplier">
            {[1, 2, 4].map((factor) => (
              <button
                key={factor}
                type="button"
                className={`serving-pill ${scaleFactor === factor ? "active" : ""}`}
                onClick={() => setScaleFactor(factor)}
              >
                {factor}x ({baseServings * factor} srv)
              </button>
            ))}
          </div>
        </div>

        {/* UNIT SYSTEM TOGGLE (METRIC / IMPERIAL) */}
        <div className="unit-toggle-box">
          <span className="scaler-title">
            <FaBalanceScale /> Units:
          </span>
          <div className="unit-segmented-toggle" role="group" aria-label="Measurement unit system">
            <button
              type="button"
              className={`unit-pill ${unitSystem === "metric" ? "active" : ""}`}
              onClick={() => setUnitSystem("metric")}
            >
              Metric (g / ml)
            </button>
            <button
              type="button"
              className={`unit-pill ${unitSystem === "imperial" ? "active" : ""}`}
              onClick={() => setUnitSystem("imperial")}
            >
              Imperial (oz / cup)
            </button>
          </div>
        </div>

        {/* COOKING TIMER WIDGET */}
        <div className="cooking-timer-box">
          <span className="timer-title">
            <FaStopwatch /> Step Timer:
          </span>
          <div className="timer-controls">
            {timerSeconds > 0 ? (
              <div className="active-timer-display">
                <span className="timer-clock">{formatCountdown(timerSeconds)}</span>
                <button
                  type="button"
                  className="timer-btn-action"
                  onClick={toggleTimerPause}
                >
                  {isTimerRunning ? "Pause" : "Resume"}
                </button>
                <button
                  type="button"
                  className="timer-btn-reset"
                  onClick={resetTimer}
                >
                  Reset
                </button>
              </div>
            ) : (
              <div className="preset-timer-buttons">
                {[5, 10, 15, 20, 30].map((min) => (
                  <button
                    key={min}
                    type="button"
                    className="timer-preset-btn"
                    onClick={() => startTimer(min)}
                  >
                    {min}m
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =========================
          MAIN RECIPE CONTENT (INGREDIENTS & INSTRUCTIONS)
      ========================= */}
      <motion.section
        className="recipe-details-content"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.06, ease: EASE_OUT }}
      >
        {/* INGREDIENTS SECTION */}
        <div className="ingredients-section">
          <div className="section-header-row">
            <h2>
              Ingredients{" "}
              <span className="item-counter">
                ({checkedCount}/{ingredients.length} prepped)
              </span>
            </h2>
            <button
              type="button"
              className="shopping-list-sync-link"
              onClick={handleAddAllToShoppingList}
            >
              + Send to Grocery List
            </button>
          </div>
          <p className="checklist-subtext">
            Check off ingredients as you prepare your mise en place:
          </p>

          <div className="ingredients-grid-enhanced">
            {ingredients.map((item) => {
              const isChecked = !!checkedIngredients[item.id];
              return (
                <button
                  type="button"
                  key={item.id}
                  aria-pressed={isChecked}
                  className={`ingredient-card ${isChecked ? "checked" : ""}`}
                  onClick={() => toggleIngredientCheck(item.id)}
                >
                  <div className="ingredient-thumb">
                    <img
                      src={item.imageUrl}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.target.style.display = "none";
                      }}
                    />
                  </div>
                  <div className="ingredient-details">
                    <span className="ingredient-name">{item.ingredient}</span>
                    <span className="ingredient-measure">
                      {item.scaledMeasure || item.measure || "To taste"}
                    </span>
                  </div>
                  <div className="ingredient-check-indicator" aria-hidden="true">
                    {isChecked ? <FaCheck /> : <span className="circle-check" />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* INSTRUCTIONS SECTION */}
        <div className="instructions-section">
          <div className="section-header-row">
            <h2>Cooking Instructions</h2>
            <button
              type="button"
              className="cooking-mode-inline-trigger"
              onClick={() => setShowCookingMode(true)}
            >
              <FaPlay aria-hidden="true" /> Full-Screen Cooking Mode
            </button>
          </div>
          <div className="instructions-list">
            {steps.map((step, idx) => (
              <div
                key={idx}
                role="button"
                tabIndex={0}
                aria-pressed={activeStep === idx}
                className={`step-card ${activeStep === idx ? "active" : ""}`}
                onClick={() => setActiveStep(activeStep === idx ? null : idx)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setActiveStep(activeStep === idx ? null : idx);
                  }
                }}
              >
                <div className="step-number">{idx + 1}</div>
                <div className="step-body">
                  <StepInstructionText
                    text={step}
                    onStartTimer={startTimerSeconds}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* VIDEO SECTION */}
        {recipe.strYoutube && (
          <div className="video-section">
            <h2>
              <FaPlay style={{ color: "#ff914d", marginRight: "10px", fontSize: "20px" }} />
              Video Tutorial
            </h2>
            <div className="video-container">
              <iframe
                src={recipe.strYoutube.replace("watch?v=", "embed/")}
                title={recipe.strMeal}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </div>
            <a
              href={recipe.strYoutube}
              target="_blank"
              rel="noreferrer"
              className="youtube-direct-link"
            >
              Watch directly on YouTube &rarr;
            </a>
          </div>
        )}
      </motion.section>

      {/* =========================
          RELATED RECIPES CAROUSEL
      ========================= */}
      {(relatedLoading || relatedError || relatedRecipes.length > 0) && (
        <section className="related-recipes-section">
          <h2>More {recipe.strCategory} Recipes You Might Love</h2>
          {relatedLoading ? (
            <LoadingStatus ariaLabel="Loading related recipes">
              Loading related recipes...
            </LoadingStatus>
          ) : relatedError ? (
            <RequestError
              message={relatedError}
              onRetry={() =>
                fetchRelated(
                  recipe.strCategory,
                  recipe.idMeal,
                  requestTokenRef.current
                )
              }
            />
          ) : (
            <div className="related-grid">
              {relatedRecipes.map((rel, idx) => (
                <RecipeCard key={rel.idMeal} recipe={rel} index={idx} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* PLANNER MODAL */}
      <AnimatePresence>
        {showPlanModal && (
          <PlannerModal
            recipe={recipe}
            onClose={() => setShowPlanModal(false)}
          />
        )}
      </AnimatePresence>

      {/* DISTRACTION-FREE COOKING MODE */}
      <AnimatePresence>
        {showCookingMode && (
          <CookingModeModal
            recipe={recipe}
            steps={steps}
            ingredients={ingredients}
            scaleFactor={scaleFactor}
            unitSystem={unitSystem}
            onClose={() => setShowCookingMode(false)}
          />
        )}
      </AnimatePresence>
    </main>
  );
};

export default RecipeDetails;