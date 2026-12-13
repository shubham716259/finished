import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import { usePlanner, DAYS_OF_WEEK, MEAL_SLOTS } from "../context/PlannerContext";
import { modalBackdropVariants, modalPanelVariants } from "../utils/motionVariants";
import { useToast } from "../context/ToastContext";
import {
  isCompleteMealDetail,
  lookupMeal,
  searchMealsByName,
} from "../api/mealDb";
import { getRecipeMetadata } from "../utils/recipeMeta";
import LoadingStatus from "../components/LoadingStatus";
import NutritionSummaryBar from "../components/NutritionSummaryBar";
import {
  cacheRecipe,
  selectCachedRecipes,
  selectFavorites,
} from "../store/favoritesSlice";
import {
  FaCalendarAlt,
  FaTrash,
  FaPlus,
  FaMagic,
  FaShoppingCart,
  FaSearch,
  FaHeart,
} from "react-icons/fa";
import EmptyState from "../components/EmptyState";
import RequestError from "../components/RequestError";
import "../styles/planner.css";

const EMPTY_DAY_MEALS = {
  Breakfast: null,
  Lunch: null,
  Dinner: null,
};

const WEEK_FILTERS = [
  { id: "ALL", label: "Full Week (7 Days)" },
  { id: "WEEKDAYS", label: "Weekdays (Mon–Fri)" },
  { id: "WEEKEND", label: "Weekend (Sat–Sun)" },
];

const MealPlanner = () => {
  const {
    planner,
    addMeal,
    removeMeal,
    clearDay,
    clearPlanner,
    autoPlanWeek,
    totalPlannedCount,
  } = usePlanner();

  const dispatch = useDispatch();
  const favorites = useSelector(selectFavorites);
  const cachedRecipes = useSelector(selectCachedRecipes);
  const { addToast } = useToast();

  // Selector Modal state: { day, slot }
  const [activeSlotTarget, setActiveSlotTarget] = useState(null);
  const [dayViewScope, setDayViewScope] = useState("ALL"); // 'ALL' | 'WEEKDAYS' | 'WEEKEND' | specific day name

  useEffect(() => {
    if (!activeSlotTarget) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") setActiveSlotTarget(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeSlotTarget]);
  const [modalTab, setModalTab] = useState("favorites"); // 'favorites' | 'search'
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchValidation, setSearchValidation] = useState("");

  // Loaded full favorite recipes
  const [favoriteRecipes, setFavoriteRecipes] = useState([]);
  const [favoritesLoading, setFavoritesLoading] = useState(false);
  const [favoritesError, setFavoritesError] = useState("");
  const [favoritesRetryCount, setFavoritesRetryCount] = useState(0);

  // Load detailed objects for favorites modal
  useEffect(() => {
    async function loadFavs() {
      if (favorites.length === 0) {
        setFavoriteRecipes([]);
        setFavoritesError("");
        return;
      }
      setFavoritesLoading(true);
      setFavoritesError("");
      try {
        let requestFailed = false;
        const list = await Promise.all(
          favorites.map(async (favItem) => {
            const id =
              favItem && typeof favItem === "object"
                ? favItem.idMeal
                : favItem;
            if (id === undefined || id === null || id === "") {
              requestFailed = true;
              return null;
            }
            const idString = String(id);
            const cachedRecipe = cachedRecipes[idString];
            if (isCompleteMealDetail(cachedRecipe, idString)) return cachedRecipe;
            if (isCompleteMealDetail(favItem, idString)) return favItem;
            try {
              const data = await lookupMeal(idString);
              const meal = data?.meals?.[0];
              if (isCompleteMealDetail(meal, idString)) {
                dispatch(cacheRecipe(meal));
                return meal;
              }
              requestFailed = true;
            } catch (e) {
              console.error(e);
              requestFailed = true;
            }
            return null;
          })
        );
        setFavoriteRecipes(list.filter(Boolean));
        if (requestFailed) {
          setFavoritesError(
            "Some saved recipes couldn't be loaded. Check your connection and try again."
          );
        }
      } catch (e) {
        console.error(e);
        setFavoritesError(
          "Couldn't load your saved recipes. Check your connection and try again."
        );
      } finally {
        setFavoritesLoading(false);
      }
    }
    loadFavs();
  }, [favorites, cachedRecipes, dispatch, favoritesRetryCount]);

  // Search recipes for planner modal
  async function handleModalSearch(e) {
    if (e) e.preventDefault();
    const query = searchQuery.trim();
    if (!query) {
      setSearchError("");
      setSearchValidation("Enter a recipe or ingredient to search.");
      return;
    }

    setSearchValidation("");
    setSearchLoading(true);
    setSearchError("");
    setSearchResults([]);
    try {
      const data = await searchMealsByName(query);
      setSearchResults(data.meals || []);
    } catch (e) {
      console.error(e);
      setSearchError("Couldn't search recipes. Check your connection and try again.");
    } finally {
      setSearchLoading(false);
    }
  }

  const handleSelectRecipeForSlot = (recipe) => {
    if (!activeSlotTarget) return;
    addMeal(activeSlotTarget.day, activeSlotTarget.slot, recipe);
    setActiveSlotTarget(null);
    setSearchQuery("");
    setSearchResults([]);
  };

  // Quick Auto-Plan Week
  const handleAutoPlan = async () => {
    let pool = [...favoriteRecipes];
    if (pool.length < 5) {
      try {
        const data = await searchMealsByName("chicken");
        if (data.meals) pool = [...pool, ...data.meals];
      } catch (e) {
        console.error(e);
        addToast(
          "Couldn't load additional recipes. Auto-plan will use saved favorites.",
          "error"
        );
      }
    }
    autoPlanWeek(pool);
  };

  // Unique planned recipes count
  const uniquePlannedCount = new Set(
    DAYS_OF_WEEK.flatMap((day) =>
      MEAL_SLOTS.map((slot) => planner[day]?.[slot]?.idMeal).filter(Boolean)
    )
  ).size;

  const visibleDays =
    dayViewScope === "ALL"
      ? DAYS_OF_WEEK
      : dayViewScope === "WEEKDAYS"
      ? DAYS_OF_WEEK.slice(0, 5)
      : dayViewScope === "WEEKEND"
      ? DAYS_OF_WEEK.slice(5)
      : DAYS_OF_WEEK.filter((d) => d === dayViewScope);

  return (
    <main className="planner-page">
      {/* =========================
          HEADER & METRICS
      ========================= */}
      <section className="planner-header">
        <p className="planner-small-title">SCHEDULE & ORGANIZE</p>
        <h1>📅 Weekly Meal Planner</h1>
        <p>
          Organize your breakfast, lunch, and dinner for the week. Easily assign
          your favorites or explore new recipes.
        </p>

        <div className="planner-stats-row">
          <div className="planner-stat-card">
            <span className="stat-number">{totalPlannedCount}</span>
            <span className="stat-label">Meals Planned</span>
          </div>
          <div className="planner-stat-card">
            <span className="stat-number">{uniquePlannedCount}</span>
            <span className="stat-label">Unique Recipes</span>
          </div>
          <div className="planner-stat-card">
            <span className="stat-number">
              {DAYS_OF_WEEK.filter((day) =>
                MEAL_SLOTS.some((slot) => !!planner[day]?.[slot])
              ).length}{" "}
              / 7
            </span>
            <span className="stat-label">Days Covered</span>
          </div>
        </div>

        {/* ACTIONS TOOLBAR */}
        <div className="planner-header-actions">
          <button
            type="button"
            className="planner-action-btn auto-plan-btn"
            onClick={handleAutoPlan}
          >
            <FaMagic /> Auto-Plan Week
          </button>

          <Link to="/shopping" className="planner-action-btn shopping-link-btn">
            <FaShoppingCart /> View Generated Shopping List
          </Link>

          {totalPlannedCount > 0 && (
            <button
              type="button"
              className="planner-action-btn clear-all-btn"
              onClick={clearPlanner}
            >
              <FaTrash /> Clear Week
            </button>
          )}
        </div>
      </section>

      {/* LIVE DAILY & WEEKLY NUTRITION SUMMARY BAR */}
      <NutritionSummaryBar
        planner={planner}
        daysOfWeek={DAYS_OF_WEEK}
        mealSlots={MEAL_SLOTS}
      />

      {totalPlannedCount === 0 && (
        <EmptyState
          className="planner-empty-state"
          icon={<FaCalendarAlt />}
          title="Your week is unplanned"
          description="Choose a meal slot below to add a recipe, or use Auto-Plan Week to fill your schedule."
        />
      )}

      {/* =========================
          WEEK VIEW FILTER BAR
      ========================= */}
      <div className="planner-day-filter-bar" role="tablist" aria-label="Filter visible planner days">
        <div className="day-filter-group">
          {WEEK_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={dayViewScope === f.id}
              className={`day-filter-pill ${dayViewScope === f.id ? "active" : ""}`}
              onClick={() => setDayViewScope(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="day-filter-group quick-days">
          {DAYS_OF_WEEK.map((day) => {
            const count = MEAL_SLOTS.filter((slot) => !!planner[day]?.[slot]).length;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={dayViewScope === day}
                className={`day-filter-pill compact ${dayViewScope === day ? "active" : ""}`}
                onClick={() =>
                  setDayViewScope((prev) => (prev === day ? "ALL" : day))
                }
                title={`Focus on ${day}`}
              >
                <span>{day.slice(0, 3)}</span>
                {count > 0 && <span className="day-pill-dot">{count}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* =========================
          WEEKLY PLANNER GRID
      ========================= */}
      <AnimatePresence mode="wait">
        <motion.section
          key={dayViewScope}
          className={`weekly-planner-grid ${
            visibleDays.length <= 2 ? "compact-scope" : ""
          }`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {visibleDays.map((day) => {
            const dayMeals = planner[day] || EMPTY_DAY_MEALS;
            const dayMealCount = MEAL_SLOTS.filter((slot) => !!dayMeals[slot]).length;
            const hasAnyMeal = dayMealCount > 0;
            const dayCalories = MEAL_SLOTS.reduce((sum, slot) => {
              const m = dayMeals[slot];
              return m ? sum + getRecipeMetadata(m).calories : sum;
            }, 0);

            return (
              <div className="planner-day-column" key={day}>
                <div className="day-column-header">
                  <div>
                    <h3>{day}</h3>
                    <div className="day-meta-chips">
                      <span className="day-count-chip">
                        {dayMealCount}/3 meals
                      </span>
                      {dayCalories > 0 && (
                        <span className="day-kcal-chip">{dayCalories} kcal</span>
                      )}
                    </div>
                  </div>
                  {hasAnyMeal && (
                    <button
                      type="button"
                      className="clear-day-btn"
                      onClick={() => clearDay(day)}
                      title={`Clear all meals for ${day}`}
                      aria-label={`Clear all meals for ${day}`}
                    >
                      <FaTrash aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="day-slots-container">
                  {MEAL_SLOTS.map((slot) => {
                    const meal = dayMeals[slot];

                    return (
                      <div
                        key={slot}
                        className={`meal-slot-box ${meal ? "has-meal" : "empty"}`}
                      >
                        <div className="slot-header">
                          <span className="slot-badge">
                            {slot === "Breakfast" && "🍳 "}
                            {slot === "Lunch" && "🥗 "}
                            {slot === "Dinner" && "🍲 "}
                            {slot}
                          </span>

                          {meal && (
                            <motion.button
                              type="button"
                              className="remove-slot-btn"
                              whileTap={{ scale: 0.88 }}
                              onClick={() => removeMeal(day, slot)}
                              title={`Remove ${slot} meal`}
                              aria-label={`Remove ${meal.strMeal} from ${day} ${slot}`}
                            >
                              ×
                            </motion.button>
                          )}
                        </div>

                        <AnimatePresence mode="wait">
                          {meal ? (
                            <motion.div
                              key={meal.idMeal}
                              className="slot-meal-content"
                              initial={{ opacity: 0, scale: 0.97 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.96 }}
                              transition={{ duration: 0.18 }}
                            >
                              <Link
                                to={`/recipe/${meal.idMeal}`}
                                className="slot-meal-thumb-link"
                                aria-label={`View ${meal.strMeal}`}
                              >
                                <img
                                  src={meal.strMealThumb}
                                  alt={meal.strMeal}
                                  loading="lazy"
                                />
                              </Link>
                              <div className="slot-meal-info">
                                <h4 title={meal.strMeal}>{meal.strMeal}</h4>
                                <span className="slot-meal-category">
                                  {meal.strCategory || "Recipe"} •{" "}
                                  {getRecipeMetadata(meal).calories} kcal
                                </span>
                                <div className="slot-footer-links">
                                  <Link
                                    to={`/recipe/${meal.idMeal}`}
                                    className="slot-view-btn"
                                  >
                                    View
                                  </Link>
                                  <button
                                    type="button"
                                    className="slot-change-btn"
                                    onClick={() => setActiveSlotTarget({ day, slot })}
                                  >
                                    Swap
                                  </button>
                                </div>
                              </div>
                            </motion.div>
                          ) : (
                            <motion.button
                              key="empty-slot"
                              type="button"
                              className="add-slot-meal-btn"
                              whileTap={{ scale: 0.98 }}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.15 }}
                              onClick={() => setActiveSlotTarget({ day, slot })}
                            >
                              <FaPlus aria-hidden="true" /> Add {slot}
                            </motion.button>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </motion.section>
      </AnimatePresence>

      {/* =========================
          RECIPE SELECTOR MODAL
      ========================= */}
      <AnimatePresence>
        {activeSlotTarget && (
          <motion.div
            className="planner-modal-overlay"
            onClick={() => setActiveSlotTarget(null)}
            variants={modalBackdropVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <motion.div
              className="planner-modal recipe-picker-modal"
              role="dialog"
              aria-modal="true"
              aria-label={`Choose recipe for ${activeSlotTarget.day} ${activeSlotTarget.slot}`}
              onClick={(e) => e.stopPropagation()}
              variants={modalPanelVariants}
              initial="hidden"
              animate="visible"
              exit="exit"
            >
              <button
                type="button"
                className="planner-close"
                aria-label="Close modal"
                onClick={() => setActiveSlotTarget(null)}
              >
                ×
              </button>

            <h2>
              Choose Recipe for {activeSlotTarget.day} {activeSlotTarget.slot}
            </h2>
            <p>Select from your saved favorites or search all recipes:</p>

            {/* TAB SELECTOR */}
            <div className="modal-tabs">
              <button
                type="button"
                className={`modal-tab ${modalTab === "favorites" ? "active" : ""}`}
                onClick={() => setModalTab("favorites")}
              >
                <FaHeart /> My Favorites ({favoriteRecipes.length})
              </button>
              <button
                type="button"
                className={`modal-tab ${modalTab === "search" ? "active" : ""}`}
                onClick={() => setModalTab("search")}
              >
                <FaSearch /> Search Recipes
              </button>
            </div>

            {/* TAB CONTENT: FAVORITES */}
            {modalTab === "favorites" && (
              <div className="modal-tab-body">
                {favoritesLoading ? (
                  <LoadingStatus className="modal-loader">
                    Loading favorites...
                  </LoadingStatus>
                ) : favoriteRecipes.length === 0 ? (
                  favoritesError ? (
                    <RequestError
                      message={favoritesError}
                      onRetry={() =>
                        setFavoritesRetryCount((count) => count + 1)
                      }
                    />
                  ) : (
                  <EmptyState
                    className="modal-empty-state"
                    title="No saved favorites yet"
                    description="Save recipes to your favorites, or search for a recipe to plan a meal."
                  >
                    <button
                      type="button"
                      className="btn-switch-tab"
                      onClick={() => setModalTab("search")}
                    >
                      Search for recipes instead &rarr;
                    </button>
                  </EmptyState>
                  )
                ) : (
                  <>
                    {favoritesError && (
                      <RequestError
                        message={favoritesError}
                        onRetry={() =>
                          setFavoritesRetryCount((count) => count + 1)
                        }
                      />
                    )}
                    <div className="modal-recipes-list">
                      {favoriteRecipes.map((recipe) => (
                        <button
                          key={recipe.idMeal}
                          type="button"
                          className="modal-recipe-item"
                          onClick={() => handleSelectRecipeForSlot(recipe)}
                        >
                          <img
                            src={recipe.strMealThumb}
                            alt={recipe.strMeal}
                            loading="lazy"
                          />
                          <div className="modal-item-info">
                            <h4>{recipe.strMeal}</h4>
                            <span>
                              {recipe.strCategory} • {recipe.strArea || "Global"}
                            </span>
                          </div>
                          <span className="select-badge">Select &rarr;</span>
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* TAB CONTENT: SEARCH */}
            {modalTab === "search" && (
              <div className="modal-tab-body">
                <form onSubmit={handleModalSearch} className="modal-search-form">
                  <input
                    type="text"
                    aria-label="Search recipes to add to planner"
                    aria-describedby={
                      searchValidation ? "planner-search-validation" : undefined
                    }
                    aria-invalid={searchValidation ? true : undefined}
                    placeholder="Search e.g. Salmon, Curry, Pasta, Tacos..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setSearchValidation("");
                    }}
                    autoFocus
                  />
                  <button type="submit">Search</button>
                </form>
                {searchValidation && (
                  <p
                    id="planner-search-validation"
                    role="status"
                    className="search-validation"
                  >
                    {searchValidation}
                  </p>
                )}

                {searchLoading ? (
                  <LoadingStatus className="modal-loader">
                    Searching recipes...
                  </LoadingStatus>
                ) : searchError ? (
                  <RequestError
                    message={searchError}
                    onRetry={() => handleModalSearch()}
                  />
                ) : searchResults.length > 0 ? (
                  <div className="modal-recipes-list">
                    {searchResults.map((recipe) => (
                      <button
                        key={recipe.idMeal}
                        type="button"
                        className="modal-recipe-item"
                        onClick={() => handleSelectRecipeForSlot(recipe)}
                      >
                        <img
                          src={recipe.strMealThumb}
                          alt={recipe.strMeal}
                          loading="lazy"
                        />
                        <div className="modal-item-info">
                          <h4>{recipe.strMeal}</h4>
                          <span>
                            {recipe.strCategory} • {recipe.strArea || "Global"}
                          </span>
                        </div>
                        <span className="select-badge">Select &rarr;</span>
                      </button>
                    ))}
                  </div>
                ) : (
                  <EmptyState
                    className="modal-empty-state"
                    title="Find a recipe to plan"
                    description="Type a dish or ingredient name above and press Search."
                  />
                )}
              </div>
            )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};

export default MealPlanner;