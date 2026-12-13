import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  filterMealsByArea,
  filterMealsByCategory,
  searchMealsByName,
} from "../api/mealDb";
import { getRecipeMetadata } from "../utils/recipeMeta";
import { panelFadeVariants } from "../utils/motionVariants";
import RecipeCard from "./Recipecard";
import LoadingStatus from "./LoadingStatus";
import RequestError from "./RequestError";
import {
  FaArrowRight,
  FaBolt,
  FaChevronLeft,
  FaChevronRight,
  FaFire,
} from "react-icons/fa";
import "../styles/homeDiscovery.css";

const HOME_QUICK_FILTERS = [
  { id: "all", label: "All", icon: "✨" },
  { id: "quick", label: "Quick < 20m", icon: "⚡" },
  { id: "high-protein", label: "High-Protein", icon: "💪" },
  { id: "vegetarian", label: "Vegetarian", icon: "🥗" },
  { id: "indian", label: "Indian", icon: "🍛" },
  { id: "italian", label: "Italian", icon: "🍝" },
  { id: "desserts", label: "Desserts", icon: "🍰" },
];

const tagFallback = (meals = [], extra = {}) =>
  (meals || []).map((meal) => ({ ...extra, ...meal }));

const HomeDiscovery = () => {
  const [pool, setPool] = useState([]);
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const trendingTrackRef = useRef(null);
  const quickTrackRef = useRef(null);

  const loadDiscoveryRecipes = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [
        chickenRes,
        pastaRes,
        eggRes,
        indianRes,
        italianRes,
        vegRes,
        dessertRes,
        seafoodRes,
      ] = await Promise.all([
        searchMealsByName("chicken"),
        searchMealsByName("pasta"),
        searchMealsByName("egg"),
        filterMealsByArea("Indian"),
        filterMealsByArea("Italian"),
        filterMealsByCategory("Vegetarian"),
        filterMealsByCategory("Dessert"),
        filterMealsByCategory("Seafood"),
      ]);

      const merged = [
        ...(chickenRes.meals || []),
        ...(pastaRes.meals || []),
        ...(eggRes.meals || []),
        ...tagFallback(indianRes.meals, { strArea: "Indian" }),
        ...tagFallback(italianRes.meals, { strArea: "Italian" }),
        ...tagFallback(vegRes.meals, { strCategory: "Vegetarian" }),
        ...tagFallback(dessertRes.meals, { strCategory: "Dessert" }),
        ...tagFallback(seafoodRes.meals, { strCategory: "Seafood" }),
      ];

      // Deduplicate while preserving richer objects (those with strInstructions)
      const byId = new Map();
      merged.forEach((meal) => {
        if (!meal?.idMeal) return;
        const existing = byId.get(meal.idMeal);
        if (!existing) {
          byId.set(meal.idMeal, meal);
        } else {
          byId.set(meal.idMeal, {
            ...existing,
            ...meal,
            strCategory: meal.strCategory || existing.strCategory,
            strArea: meal.strArea || existing.strArea,
          });
        }
      });

      setPool(Array.from(byId.values()));
    } catch (err) {
      console.error("Failed to load discovery recipes", err);
      setError("Couldn't load featured recipes right now. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadDiscoveryRecipes, 0);
    return () => clearTimeout(timer);
  }, [loadDiscoveryRecipes]);

  const enrichedPool = useMemo(
    () =>
      pool.map((meal) => ({
        meal,
        meta: getRecipeMetadata(meal),
      })),
    [pool]
  );

  const trendingRecipes = useMemo(() => {
    // Showcase diverse international picks with rich metadata first
    return enrichedPool
      .filter(({ meal }) => meal.strMealThumb)
      .slice(0, 10)
      .map(({ meal }) => meal);
  }, [enrichedPool]);

  const quickRecipes = useMemo(() => {
    return enrichedPool
      .filter(({ meta }) => meta.isQuick)
      .slice(0, 10)
      .map(({ meal }) => meal);
  }, [enrichedPool]);

  const filteredRecipes = useMemo(() => {
    if (activeFilter === "all") return [];

    return enrichedPool
      .filter(({ meal, meta }) => {
        if (activeFilter === "quick") return meta.isQuick;
        if (activeFilter === "high-protein") return meta.isHighProtein;
        if (activeFilter === "vegetarian") {
          return (
            meta.isVegetarian ||
            meal.strCategory === "Vegetarian" ||
            meal.strCategory === "Vegan"
          );
        }
        if (activeFilter === "indian") return meal.strArea === "Indian";
        if (activeFilter === "italian") return meal.strArea === "Italian";
        if (activeFilter === "desserts") return meal.strCategory === "Dessert";
        return true;
      })
      .map(({ meal }) => meal);
  }, [enrichedPool, activeFilter]);

  const scrollTrack = (ref, direction) => {
    if (!ref.current) return;
    const distance = ref.current.clientWidth * 0.78;
    ref.current.scrollBy({
      left: direction === "left" ? -distance : distance,
      behavior: "smooth",
    });
  };

  const activeFilterMeta = HOME_QUICK_FILTERS.find((f) => f.id === activeFilter);

  return (
    <section className="home-discovery" id="discover">
      <div className="home-discovery-inner">
        {/* QUICK-FILTER PILL BAR */}
        <div className="discovery-filter-header">
          <div>
            <p className="discovery-eyebrow">CURATED FOR YOUR CRAVINGS</p>
            <h2 className="discovery-heading">Explore by Mood &amp; Cuisine</h2>
          </div>
          <Link to="/recipes" className="discovery-all-link">
            Open Full Explorer <FaArrowRight aria-hidden="true" />
          </Link>
        </div>

        <div
          className="quick-filter-pill-bar"
          role="tablist"
          aria-label="Quick recipe filters"
        >
          {HOME_QUICK_FILTERS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              role="tab"
              aria-selected={activeFilter === chip.id}
              className={`quick-filter-pill ${
                activeFilter === chip.id ? "active" : ""
              }`}
              onClick={() => setActiveFilter(chip.id)}
            >
              <span aria-hidden="true">{chip.icon}</span>
              <span>{chip.label}</span>
            </button>
          ))}
        </div>

        {loading && (
          <LoadingStatus
            className="discovery-loading"
            ariaLabel="Loading curated recipes"
          >
            <p>Curating trending and quick meals...</p>
          </LoadingStatus>
        )}

        {!loading && error && (
          <RequestError
            message={error}
            onRetry={loadDiscoveryRecipes}
            className="discovery-error"
          />
        )}

        {!loading && !error && (
          <AnimatePresence mode="wait">
            {activeFilter !== "all" ? (
              <motion.div
                key={`filtered-${activeFilter}`}
                className="discovery-section"
                variants={panelFadeVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                <div className="section-title-row">
                  <div>
                    <h3>
                      {activeFilterMeta?.icon} {activeFilterMeta?.label} Picks
                    </h3>
                    <p className="section-subtitle">
                      Showing {filteredRecipes.length} curated recipes matching{" "}
                      <strong>{activeFilterMeta?.label}</strong>
                    </p>
                  </div>
                  <div className="section-actions-group">
                    <button
                      type="button"
                      className="btn-clear-chip"
                      onClick={() => setActiveFilter("all")}
                    >
                      Show Featured Carousels
                    </button>
                    <Link
                      to={`/recipes?quickFilter=${encodeURIComponent(activeFilter)}`}
                      className="btn-route-filtered"
                    >
                      Filter in Recipes <FaArrowRight aria-hidden="true" />
                    </Link>
                  </div>
                </div>

                <div className="discovery-grid">
                  {filteredRecipes.slice(0, 12).map((recipe, idx) => (
                    <RecipeCard key={recipe.idMeal} recipe={recipe} index={idx} />
                  ))}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="featured-all"
                variants={panelFadeVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
              >
                {/* TRENDING THIS WEEK CAROUSEL */}
                <div className="discovery-section">
                  <div className="section-title-row">
                    <div>
                      <h3>
                        <FaFire className="title-accent-icon" aria-hidden="true" />{" "}
                        Trending This Week
                      </h3>
                      <p className="section-subtitle">
                        Chef-loved dishes and community favorites across global cuisines
                      </p>
                    </div>
                    <div className="carousel-nav-controls">
                      <button
                        type="button"
                        className="carousel-arrow-btn"
                        aria-label="Scroll Trending recipes left"
                        onClick={() => scrollTrack(trendingTrackRef, "left")}
                      >
                        <FaChevronLeft />
                      </button>
                      <button
                        type="button"
                        className="carousel-arrow-btn"
                        aria-label="Scroll Trending recipes right"
                        onClick={() => scrollTrack(trendingTrackRef, "right")}
                      >
                        <FaChevronRight />
                      </button>
                    </div>
                  </div>

                  <div className="discovery-carousel" ref={trendingTrackRef}>
                    {trendingRecipes.map((recipe, idx) => (
                      <div className="carousel-card-slot" key={recipe.idMeal}>
                        <RecipeCard recipe={recipe} index={idx} />
                      </div>
                    ))}
                  </div>
                </div>

                {/* QUICK 20-MINUTE MEALS CAROUSEL */}
                <div className="discovery-section">
                  <div className="section-title-row">
                    <div>
                      <h3>
                        <FaBolt className="title-accent-icon" aria-hidden="true" />{" "}
                        Quick 20-Minute Meals
                      </h3>
                      <p className="section-subtitle">
                        Fast, flavorful weeknight dinners ready in 20 minutes or less
                      </p>
                    </div>
                    <div className="carousel-nav-controls">
                      <Link
                        to="/recipes?quickFilter=quick"
                        className="btn-route-filtered"
                      >
                        See All Quick Meals <FaArrowRight aria-hidden="true" />
                      </Link>
                      <button
                        type="button"
                        className="carousel-arrow-btn"
                        aria-label="Scroll Quick 20-minute meals left"
                        onClick={() => scrollTrack(quickTrackRef, "left")}
                      >
                        <FaChevronLeft />
                      </button>
                      <button
                        type="button"
                        className="carousel-arrow-btn"
                        aria-label="Scroll Quick 20-minute meals right"
                        onClick={() => scrollTrack(quickTrackRef, "right")}
                      >
                        <FaChevronRight />
                      </button>
                    </div>
                  </div>

                  <div className="discovery-carousel" ref={quickTrackRef}>
                    {quickRecipes.map((recipe, idx) => (
                      <div className="carousel-card-slot" key={recipe.idMeal}>
                        <RecipeCard recipe={recipe} index={idx} />
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    </section>
  );
};

export default HomeDiscovery;
