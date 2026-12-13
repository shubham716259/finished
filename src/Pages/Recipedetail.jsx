import { useCallback, useEffect, useState, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import RecipeCard from "../components/Recipecard";
import FridgeMatcher from "../components/FridgeMatcher";
import LoadingStatus from "../components/LoadingStatus";
import RequestError from "../components/RequestError";
import SearchInput from "../components/SearchInput";
import EmptyState from "../components/EmptyState";
import {
  filterMealsByArea,
  filterMealsByCategory,
  filterMealsByIngredient,
  searchMealsByName,
} from "../api/mealDb";
import { getRecipeMetadata } from "../utils/recipeMeta";
import { panelFadeVariants } from "../utils/motionVariants";
import { FaSearch, FaFilter, FaGlobeAmericas, FaUtensils, FaPepperHot, FaLayerGroup, FaRedoAlt, FaSnowflake } from "react-icons/fa";
import "../styles/recipe.css";

const CATEGORIES = [
  "All",
  "Beef",
  "Breakfast",
  "Chicken",
  "Dessert",
  "Lamb",
  "Miscellaneous",
  "Pasta",
  "Pork",
  "Seafood",
  "Side",
  "Starter",
  "Vegan",
  "Vegetarian",
];

const CUISINES = [
  "All",
  "American",
  "British",
  "Canadian",
  "Chinese",
  "Croatian",
  "Dutch",
  "Egyptian",
  "Filipino",
  "French",
  "Greek",
  "Indian",
  "Irish",
  "Italian",
  "Jamaican",
  "Japanese",
  "Kenyan",
  "Malaysian",
  "Mexican",
  "Moroccan",
  "Polish",
  "Portuguese",
  "Russian",
  "Spanish",
  "Thai",
  "Tunisian",
  "Turkish",
  "Ukrainian",
  "Vietnamese",
];

const POPULAR_INGREDIENTS = [
  "Chicken",
  "Beef",
  "Tomato",
  "Cheese",
  "Garlic",
  "Potato",
  "Salmon",
  "Egg",
  "Onion",
  "Lemon",
  "Pasta",
  "Rice",
  "Mushroom",
  "Pork",
  "Avocado",
];

const Recipes = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuickFilter = searchParams.get("quickFilter") || "";

  const [recipes, setRecipes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchValidation, setSearchValidation] = useState("");
  const [retryAction, setRetryAction] = useState(null);

  // Search modes: 'name' | 'ingredient' | 'cuisine' | 'category' | 'fridge'
  const [searchMode, setSearchMode] = useState("name");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [selectedCuisine, setSelectedCuisine] = useState("All");
  const [selectedIngredient, setSelectedIngredient] = useState("");
  const [activeQuickFilter, setActiveQuickFilter] = useState(initialQuickFilter);
  const [sortBy, setSortBy] = useState("featured");

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(12);
  const [viewMode, setViewMode] = useState("paged"); // 'paged' | 'infinite'
  const [infiniteLimit, setInfiniteLimit] = useState(12);

  const gridRef = useRef(null);
  const requestIdRef = useRef(0);
  const retryInProgressRef = useRef(false);

  const loadInitialRecipes = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    setRetryAction(null);
    try {
      // Fetch diverse categories to build an impressive initial pool
      const initialCategories = ["Chicken", "Beef", "Pasta", "Vegetarian", "Seafood", "Dessert"];
      const responses = await Promise.all(
        initialCategories.map((cat) =>
          filterMealsByCategory(cat)
        )
      );

      if (requestId !== requestIdRef.current) return;

      const allMeals = responses.flatMap((data) => data.meals || []);
      const uniqueMeals = Array.from(
        new Map(allMeals.map((meal) => [meal.idMeal, meal])).values()
      );

      setRecipes(uniqueMeals);
      setCurrentPage(1);
      setInfiniteLimit(12);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error(err);
      setError("Couldn't load recipes. Check your connection and try again.");
      setRetryAction(() => loadInitialRecipes);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        retryInProgressRef.current = false;
      }
    }
  }, []);

  useEffect(() => {
    const qf = searchParams.get("quickFilter") || "";

    const runInitialLoad = async () => {
      setActiveQuickFilter(qf);
      if (qf === "indian") {
        await handleCuisineSelect("Indian");
        return;
      }
      if (qf === "italian") {
        await handleCuisineSelect("Italian");
        return;
      }
      if (qf === "vegetarian") {
        await handleCategorySelect("Vegetarian");
        return;
      }
      if (qf === "desserts") {
        await handleCategorySelect("Dessert");
        return;
      }
      if (qf === "quick" || qf === "high-protein") {
        const requestId = ++requestIdRef.current;
        setLoading(true);
        setError("");
        try {
          const cats =
            qf === "high-protein"
              ? ["Chicken", "Beef", "Seafood", "Lamb"]
              : ["Breakfast", "Pasta", "Seafood", "Vegetarian", "Starter"];
          const responses = await Promise.all(
            cats.map((cat) =>
              filterMealsByCategory(cat).then((d) =>
                (d.meals || []).map((m) => ({ strCategory: cat, ...m }))
              )
            )
          );
          if (requestId !== requestIdRef.current) return;
          const all = responses.flat();
          const unique = Array.from(
            new Map(all.map((m) => [m.idMeal, m])).values()
          );
          const filtered = unique.filter((meal) => {
            const meta = getRecipeMetadata(meal);
            return qf === "quick" ? meta.isQuick : meta.isHighProtein;
          });
          setRecipes(filtered);
        } catch (err) {
          if (requestId !== requestIdRef.current) return;
          console.error(err);
          setError("Couldn't load filtered recipes. Check your connection and try again.");
        } finally {
          if (requestId === requestIdRef.current) {
            setLoading(false);
          }
        }
        return;
      }

      loadInitialRecipes();
    };

    const timeoutId = setTimeout(runInitialLoad, 0);
    return () => {
      clearTimeout(timeoutId);
      requestIdRef.current += 1;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, loadInitialRecipes]);

  // Handle Search submit
  async function handleSearch(e) {
    if (e) e.preventDefault();
    const query = searchQuery.trim();

    if (!query) {
      requestIdRef.current += 1;
      setLoading(false);
      setError("");
      setRetryAction(null);
      setSearchValidation("Enter a search term, or choose a category or ingredient filter.");
      return;
    }

    setSearchValidation("");
    setSelectedCategory(
      searchMode === "category"
        ? CATEGORIES.find((category) => category.toLowerCase() === query.toLowerCase()) || "All"
        : "All"
    );
    setSelectedCuisine(
      searchMode === "cuisine"
        ? CUISINES.find((cuisine) => cuisine.toLowerCase() === query.toLowerCase()) || "All"
        : "All"
    );
    setSelectedIngredient(searchMode === "ingredient" ? query : "");
    setActiveQuickFilter("");
    setCurrentPage(1);
    setInfiniteLimit(12);

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    setRetryAction(null);

    try {
      let data;
      if (searchMode === "name") {
        data = await searchMealsByName(query);
      } else if (searchMode === "ingredient") {
        data = await filterMealsByIngredient(query.toLowerCase());
      } else if (searchMode === "cuisine") {
        data = await filterMealsByArea(query);
      } else if (searchMode === "category") {
        data = await filterMealsByCategory(query);
      }

      if (requestId !== requestIdRef.current) return;

      if (!data.meals || data.meals.length === 0) {
        setRecipes([]);
      } else {
        setRecipes(data.meals);
      }
      setCurrentPage(1);
      setInfiniteLimit(12);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error(err);
      setError("Couldn't load search results. Check your connection and try again.");
      setRetryAction(() => () => handleSearch());
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        retryInProgressRef.current = false;
      }
    }
  }

  // Handle Category selection
  async function handleCategorySelect(category) {
    setSelectedCategory(category);
    setSelectedCuisine("All");
    setSelectedIngredient("");
    setActiveQuickFilter("");
    setSearchQuery("");
    setSearchMode("name");
    setSearchValidation("");
    setCurrentPage(1);
    setInfiniteLimit(12);

    if (category === "All") {
      loadInitialRecipes();
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    setRetryAction(null);
    try {
      const data = await filterMealsByCategory(category);
      if (requestId !== requestIdRef.current) return;
      setRecipes(data.meals || []);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error(err);
      setError(`Couldn't load ${category} recipes. Check your connection and try again.`);
      setRetryAction(() => () => handleCategorySelect(category));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        retryInProgressRef.current = false;
      }
    }
  }

  // Handle Cuisine selection
  async function handleCuisineSelect(cuisine) {
    setSelectedCuisine(cuisine);
    setSelectedCategory("All");
    setSelectedIngredient("");
    setActiveQuickFilter("");
    setSearchQuery("");
    setSearchMode("name");
    setSearchValidation("");
    setCurrentPage(1);
    setInfiniteLimit(12);

    if (cuisine === "All") {
      loadInitialRecipes();
      return;
    }

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    setRetryAction(null);
    try {
      const data = await filterMealsByArea(cuisine);
      if (requestId !== requestIdRef.current) return;
      setRecipes(data.meals || []);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error(err);
      setError(`Couldn't load ${cuisine} recipes. Check your connection and try again.`);
      setRetryAction(() => () => handleCuisineSelect(cuisine));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        retryInProgressRef.current = false;
      }
    }
  }

  // Handle Quick Ingredient chip
  async function handleIngredientSelect(ingredient) {
    setSelectedIngredient(ingredient);
    setSelectedCategory("All");
    setSelectedCuisine("All");
    setSearchQuery(ingredient);
    setSearchMode("ingredient");
    setSearchValidation("");
    setCurrentPage(1);
    setInfiniteLimit(12);

    const requestId = ++requestIdRef.current;
    setLoading(true);
    setError("");
    setRetryAction(null);
    try {
      const data = await filterMealsByIngredient(ingredient.toLowerCase());
      if (requestId !== requestIdRef.current) return;
      setRecipes(data.meals || []);
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      console.error(err);
      setError(`Couldn't load recipes with ${ingredient}. Check your connection and try again.`);
      setRetryAction(() => () => handleIngredientSelect(ingredient));
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
        retryInProgressRef.current = false;
      }
    }
  }

  function handleRetry() {
    if (loading || retryInProgressRef.current || !retryAction) return;
    retryInProgressRef.current = true;
    retryAction();
  }

  function handleSortChange(value) {
    setSortBy(value);
    setCurrentPage(1);
    setInfiniteLimit(12);
  }

  // Reset all filters
  function handleResetFilters() {
    setSearchQuery("");
    setSelectedCategory("All");
    setSelectedCuisine("All");
    setSelectedIngredient("");
    setActiveQuickFilter("");
    if (searchParams.get("quickFilter")) {
      setSearchParams({});
    }
    setSearchMode("name");
    setSortBy("featured");
    setItemsPerPage(12);
    setCurrentPage(1);
    setInfiniteLimit(12);
    setViewMode("paged");
    setSearchValidation("");
    loadInitialRecipes();
  }

  // Sorted and filtered list
  const processedRecipes = useMemo(() => {
    let result = [...recipes];

    if (sortBy === "az" || sortBy === "za") {
      const direction = sortBy === "az" ? 1 : -1;
      result.sort((a, b) => {
        const nameOrder = a.strMeal.localeCompare(b.strMeal, "en", {
          sensitivity: "base",
          numeric: true,
        });
        if (nameOrder !== 0) return nameOrder * direction;
        if (a.idMeal < b.idMeal) return -1;
        if (a.idMeal > b.idMeal) return 1;
        return 0;
      });
    }

    return result;
  }, [recipes, sortBy]);

  // Paginated slices
  const totalPages = Math.ceil(processedRecipes.length / itemsPerPage) || 1;

  const displayedRecipes = useMemo(() => {
    if (viewMode === "infinite") {
      return processedRecipes.slice(0, infiniteLimit);
    }
    const startIndex = (currentPage - 1) * itemsPerPage;
    return processedRecipes.slice(startIndex, startIndex + itemsPerPage);
  }, [processedRecipes, currentPage, itemsPerPage, viewMode, infiniteLimit]);

  const handlePageChange = (page) => {
    setCurrentPage(page);
    if (gridRef.current) {
      gridRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleLoadMore = () => {
    setInfiniteLimit((prev) => prev + 12);
  };

  const startRange =
    processedRecipes.length === 0
      ? 0
      : viewMode === "infinite"
      ? 1
      : (currentPage - 1) * itemsPerPage + 1;
  const endRange =
    viewMode === "infinite"
      ? Math.min(infiniteLimit, processedRecipes.length)
      : Math.min(currentPage * itemsPerPage, processedRecipes.length);

  return (
    <main className="recipes-page">
      {/* =========================
          HERO HEADER
      ========================= */}
      <section className="recipes-header">
        <p className="recipes-small-title">CULINARY DISCOVERY</p>
        <h1>Explore Delicious Recipes</h1>
        <p className="recipes-description">
          Find your next favorite meal from thousands of international cuisines, ingredients, and categories.
        </p>
      </section>

      {/* =========================
          SEARCH MODE TABS
      ========================= */}
      <div className="search-mode-tabs-container">
        <div className="search-mode-tabs">
          <button
            type="button"
            className={`mode-tab ${searchMode === "name" ? "active" : ""}`}
            onClick={() => setSearchMode("name")}
          >
            <FaSearch /> By Recipe Name
          </button>
          <button
            type="button"
            className={`mode-tab ${searchMode === "ingredient" ? "active" : ""}`}
            onClick={() => setSearchMode("ingredient")}
          >
            <FaPepperHot /> By Main Ingredient
          </button>
          <button
            type="button"
            className={`mode-tab ${searchMode === "cuisine" ? "active" : ""}`}
            onClick={() => setSearchMode("cuisine")}
          >
            <FaGlobeAmericas /> By Cuisine / Area
          </button>
          <button
            type="button"
            className={`mode-tab ${searchMode === "category" ? "active" : ""}`}
            onClick={() => setSearchMode("category")}
          >
            <FaUtensils /> By Category
          </button>
          <button
            type="button"
            className={`mode-tab mode-tab-fridge ${searchMode === "fridge" ? "active" : ""}`}
            onClick={() => setSearchMode("fridge")}
          >
            <FaSnowflake /> Cook With What You Have
          </button>
        </div>
      </div>

      <AnimatePresence mode="wait">
        {searchMode === "fridge" ? (
          <motion.div
            key="fridge-mode"
            variants={panelFadeVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <FridgeMatcher />
          </motion.div>
        ) : (
          <motion.div
            key="browse-mode"
            variants={panelFadeVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >

      {/* =========================
          SEARCH FORM & CONTROLS
      ========================= */}
      <div className="search-controls-wrapper">
        <form className="recipe-search-enhanced" onSubmit={handleSearch}>
          <SearchInput
            wrapperClassName="search-input-group"
            iconClassName="search-input-icon"
            ariaLabel="Search recipes"
            ariaDescribedBy={
              searchValidation ? "recipe-search-validation" : undefined
            }
            ariaInvalid={searchValidation ? true : undefined}
            placeholder={
              searchMode === "name"
                ? "Search by recipe name (e.g. Pasta, Curry, Pie, Burger)..."
                : searchMode === "ingredient"
                ? "Search by ingredient (e.g. Chicken, Garlic, Avocado, Cheese)..."
                : searchMode === "cuisine"
                ? "Search by cuisine (e.g. Italian, Mexican, Indian, Japanese)..."
                : "Search by category (e.g. Seafood, Dessert, Vegetarian)..."
            }
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchValidation("");
            }}
            onClear={() => {
              handleResetFilters();
              setSearchValidation("");
            }}
          />
          <button type="submit" className="search-submit-btn">
            Search
          </button>
        </form>
        {searchValidation && (
          <p id="recipe-search-validation" role="status" className="search-validation">
            {searchValidation}
          </p>
        )}

        {/* Secondary dropdowns */}
        <div className="filter-dropdowns-row">
          <div className="dropdown-wrapper">
            <label htmlFor="filter-cuisine-select">
              <FaGlobeAmericas aria-hidden="true" /> Cuisine / Area:
            </label>
            <select
              id="filter-cuisine-select"
              value={selectedCuisine}
              onChange={(e) => handleCuisineSelect(e.target.value)}
            >
              {CUISINES.map((c) => (
                <option key={c} value={c}>
                  {c === "All" ? "🌍 All Cuisines" : `${c} Cuisine`}
                </option>
              ))}
            </select>
          </div>

          <div className="dropdown-wrapper">
            <label htmlFor="filter-sort-select">
              <FaLayerGroup aria-hidden="true" /> Sort By:
            </label>
            <select
              id="filter-sort-select"
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value)}
            >
              <option value="featured">Source order</option>
              <option value="az">Name: A to Z</option>
              <option value="za">Name: Z to A</option>
            </select>
          </div>

          <div className="dropdown-wrapper">
            <label>
              <FaFilter /> View Style:
            </label>
            <div className="view-toggle-buttons">
              <button
                type="button"
                className={`toggle-btn ${viewMode === "paged" ? "active" : ""}`}
                onClick={() => setViewMode("paged")}
              >
                Pagination
              </button>
              <button
                type="button"
                className={`toggle-btn ${viewMode === "infinite" ? "active" : ""}`}
                onClick={() => setViewMode("infinite")}
              >
                Infinite Scroll
              </button>
            </div>
          </div>

          {(selectedCategory !== "All" ||
            selectedCuisine !== "All" ||
            selectedIngredient ||
            activeQuickFilter ||
            searchQuery ||
            searchMode !== "name" ||
            sortBy !== "featured" ||
            itemsPerPage !== 12 ||
            viewMode !== "paged" ||
            currentPage !== 1 ||
            infiniteLimit !== 12) && (
            <button
              type="button"
              className="reset-all-filters-btn"
              onClick={handleResetFilters}
              aria-label="Reset recipe search, filters, sorting, and pagination"
            >
              <FaRedoAlt aria-hidden="true" /> Reset Search &amp; Filters
            </button>
          )}
        </div>
      </div>

      {/* =========================
          POPULAR INGREDIENTS QUICK PILLS
      ========================= */}
      <div className="quick-tags-section">
        <span className="quick-tags-label">Popular Ingredients:</span>
        <div className="quick-tags-list">
          {POPULAR_INGREDIENTS.map((ing) => (
            <button
              key={ing}
              type="button"
              className={`quick-tag-chip ${selectedIngredient === ing ? "active" : ""}`}
              onClick={() => handleIngredientSelect(ing)}
            >
              {ing}
            </button>
          ))}
        </div>
      </div>

      {/* =========================
          CATEGORY TABS
      ========================= */}
      <div className="recipe-categories">
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            className={selectedCategory === cat ? "active" : ""}
            onClick={() => handleCategorySelect(cat)}
          >
            {cat === "All" && "✨ "}
            {cat === "Vegetarian" && "🥗 "}
            {cat === "Vegan" && "🌱 "}
            {cat === "Seafood" && "🐟 "}
            {cat === "Dessert" && "🍰 "}
            {cat === "Breakfast" && "🥞 "}
            {cat === "Pasta" && "🍝 "}
            {cat === "Chicken" && "🍗 "}
            {cat === "Beef" && "🥩 "}
            {cat}
          </button>
        ))}
      </div>

      {/* =========================
          RESULTS COUNT BAR
      ========================= */}
      <div className="results-status-bar" ref={gridRef}>
        <div className="results-summary-text">
          <span>
            {processedRecipes.length > 0 ? (
              <>
                Showing <strong>{startRange}–{endRange}</strong> of{" "}
                <strong>{processedRecipes.length}</strong> recipes
              </>
            ) : (
              <>
                Found <strong>0</strong> recipes
              </>
            )}
          </span>
          {(selectedCategory !== "All" ||
            selectedCuisine !== "All" ||
            selectedIngredient ||
            activeQuickFilter) && (
            <span className="results-active-context">
              {selectedCategory !== "All" && ` • ${selectedCategory}`}
              {selectedCuisine !== "All" && ` • ${selectedCuisine} Cuisine`}
              {selectedIngredient && ` • ${selectedIngredient}`}
              {activeQuickFilter === "quick" && " • Quick < 20m"}
              {activeQuickFilter === "high-protein" && " • High-Protein"}
            </span>
          )}
        </div>

        {viewMode === "paged" && processedRecipes.length > 0 && (
          <div className="items-per-page-selector">
            <span>Show:</span>
            {[8, 12, 24, 36].map((size) => (
              <button
                key={size}
                type="button"
                className={itemsPerPage === size ? "active" : ""}
                onClick={() => {
                  setItemsPerPage(size);
                  setCurrentPage(1);
                }}
              >
                {size}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* =========================
          LOADING STATE
      ========================= */}
      {loading && (
        <LoadingStatus
          className="recipe-grid skeleton-grid"
          ariaLabel="Loading recipes"
        >
          {Array.from({ length: itemsPerPage }).map((_, i) => (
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
      )}

      {/* =========================
          ERROR STATE
      ========================= */}
      {!loading && error && (
        <RequestError
          message={error}
          onRetry={handleRetry}
          className="recipe-status error"
        />
      )}

      {/* =========================
          RECIPES GRID
      ========================= */}
      {!loading && !error && (
        <>
          {displayedRecipes.length > 0 ? (
            <motion.section
              key={`${selectedCategory}-${selectedCuisine}-${selectedIngredient}-${activeQuickFilter}-${sortBy}-${currentPage}`}
              className="recipe-grid"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.2 }}
            >
              {displayedRecipes.map((recipe, idx) => (
                <RecipeCard key={recipe.idMeal} recipe={recipe} index={idx} />
              ))}
            </motion.section>
          ) : (
            <EmptyState
              className="no-recipes-found-box"
              icon="🍳"
              iconClassName="empty-emoji"
              title="No matching recipes found"
              titleAs="h3"
              description="Try refining your search term, picking a different category, or clearing your filters."
            >
              <button type="button" className="btn-explore-reset" onClick={handleResetFilters}>
                Browse All Recipes
              </button>
            </EmptyState>
          )}

          {/* =========================
              PAGINATION CONTROLS
          ========================= */}
          {viewMode === "paged" && totalPages > 1 && (
            <div className="pagination-container">
              <button
                type="button"
                className="page-btn nav-btn"
                disabled={currentPage === 1}
                onClick={() => handlePageChange(currentPage - 1)}
                aria-label="Previous Page"
              >
                &larr; Prev
              </button>

              {Array.from({ length: totalPages }).map((_, idx) => {
                const pageNum = idx + 1;
                // Show condensed page numbers for large page counts
                if (
                  pageNum === 1 ||
                  pageNum === totalPages ||
                  (pageNum >= currentPage - 2 && pageNum <= currentPage + 2)
                ) {
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      className={`page-btn ${currentPage === pageNum ? "active" : ""}`}
                      onClick={() => handlePageChange(pageNum)}
                    >
                      {pageNum}
                    </button>
                  );
                }
                if (
                  (pageNum === 2 && currentPage > 4) ||
                  (pageNum === totalPages - 1 && currentPage < totalPages - 3)
                ) {
                  return (
                    <span key={pageNum} className="pagination-dots">
                      ...
                    </span>
                  );
                }
                return null;
              })}

              <button
                type="button"
                className="page-btn nav-btn"
                disabled={currentPage === totalPages}
                onClick={() => handlePageChange(currentPage + 1)}
                aria-label="Next Page"
              >
                Next &rarr;
              </button>
            </div>
          )}

          {/* =========================
              INFINITE SCROLL / LOAD MORE
          ========================= */}
          {viewMode === "infinite" && infiniteLimit < processedRecipes.length && (
            <div className="load-more-container">
              <button type="button" className="btn-load-more" onClick={handleLoadMore}>
                Load More Recipes ({processedRecipes.length - infiniteLimit} remaining)
              </button>
            </div>
          )}
        </>
      )}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
};

export default Recipes;