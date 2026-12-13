import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import { selectIsFavorite, toggleFavorite } from "../store/favoritesSlice";
import { getRecipeMetadata } from "../utils/recipeMeta";
import { EASE_OUT, panelFadeVariants } from "../utils/motionVariants";
import { useToast } from "../context/ToastContext";
import {
  filterMealsByCategory,
  getRandomMeal as fetchRandomMeal,
  lookupMeal,
} from "../api/mealDb";
import PlannerModal from "../components/PlannerModal";
import RequestError from "../components/RequestError";
import {
  FaDice,
  FaHeart,
  FaRegHeart,
  FaCalendarPlus,
  FaUtensils,
  FaGlobeAmericas,
  FaRedoAlt,
  FaFire,
  FaClock,
} from "react-icons/fa";
import "../styles/surpriseMe.css";

const SURPRISE_CATEGORIES = [
  "Any",
  "Vegetarian",
  "Chicken",
  "Beef",
  "Pasta",
  "Seafood",
  "Dessert",
  "Breakfast",
];

const SurpriseMe = () => {
  const [meal, setMeal] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectedPreference, setSelectedPreference] = useState("Any");
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [isRolling, setIsRolling] = useState(false);
  const requestInFlightRef = useRef(false);

  const dispatch = useDispatch();
  const favorite = useSelector((state) =>
    selectIsFavorite(state, meal?.idMeal)
  );
  const { addToast } = useToast();

  async function getRandomMeal() {
    if (requestInFlightRef.current) return;
    requestInFlightRef.current = true;
    setLoading(true);
    setIsRolling(true);
    setError("");
    setMeal(null);

    try {
      let data = null;

      if (selectedPreference === "Any") {
        data = await fetchRandomMeal({
          errorMessage: "Failed to fetch random meal",
        });
      } else {
        // Fetch category list and pick random from it
        const catData = await filterMealsByCategory(selectedPreference, {
          errorMessage: "Failed to fetch category meals",
        });

        if (catData.meals && catData.meals.length > 0) {
          const randomIndex = Math.floor(Math.random() * catData.meals.length);
          const picked = catData.meals[randomIndex];

          // Fetch full details
          data = await lookupMeal(picked.idMeal);
        }
      }

      // Add a slight animation delay for the rolling effect
      setTimeout(() => {
        if (!data || !data.meals || data.meals.length === 0) {
          setError("No meal was found. Try another category or spin again.");
        } else {
          setMeal(data.meals[0]);
          addToast("🎉 Found your mystery dish!", "success");
        }
        setLoading(false);
        setIsRolling(false);
        requestInFlightRef.current = false;
      }, 650);
    } catch (err) {
      console.error(err);
      setError("Couldn't load a surprise meal. Check your connection and try again.");
      setLoading(false);
      setIsRolling(false);
      requestInFlightRef.current = false;
    }
  }

  // Extract key ingredients for preview
  const keyIngredients = meal
    ? Array.from({ length: 20 }, (_, i) => meal[`strIngredient${i + 1}`])
        .filter((ing) => ing && ing.trim())
        .slice(0, 6)
    : [];

  const mealMeta = meal ? getRecipeMetadata(meal) : null;

  const handleToggleFavorite = () => {
    dispatch(toggleFavorite(meal));
    addToast(
      favorite
        ? `Removed "${meal.strMeal}" from Favorites`
        : `Added "${meal.strMeal}" to Favorites! ❤️`,
      favorite ? "info" : "heart"
    );
  };

  return (
    <main className="surprise-page">
      {/* HEADER */}
      <motion.section
        className="surprise-header"
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: EASE_OUT }}
      >
        <p className="surprise-small-title">FEELING ADVENTUROUS?</p>
        <h1>🎲 Culinary Roulette</h1>
        <p>
          Can&apos;t decide what to cook? Let CookFusion spin the wheel and pick an exciting mystery recipe for you!
        </p>

        {/* PREFERENCE FILTER */}
        <div className="surprise-filter-container">
          <span className="surprise-filter-label">Choose your mood or category:</span>
          <div className="surprise-vibe-chips" role="group" aria-label="Meal preference filter">
            {SURPRISE_CATEGORIES.map((cat) => (
              <button
                type="button"
                key={cat}
                aria-pressed={selectedPreference === cat}
                className={`vibe-chip ${selectedPreference === cat ? "active" : ""}`}
                onClick={() => setSelectedPreference(cat)}
              >
                {cat === "Any" && "✨ "}
                {cat === "Vegetarian" && "🥗 "}
                {cat === "Chicken" && "🍗 "}
                {cat === "Beef" && "🥩 "}
                {cat === "Pasta" && "🍝 "}
                {cat === "Seafood" && "🐟 "}
                {cat === "Dessert" && "🍰 "}
                {cat === "Breakfast" && "🥞 "}
                {cat}
              </button>
            ))}
          </div>
        </div>

        <motion.button
          type="button"
          className={`surprise-btn-primary ${isRolling ? "rolling" : ""}`}
          onClick={getRandomMeal}
          disabled={loading}
          whileTap={{ scale: 0.97 }}
        >
          <FaDice className={`dice-icon ${isRolling ? "spin-animation" : ""}`} aria-hidden="true" />
          <span>{loading ? "Spinning the Wheel..." : "Spin Mystery Recipe!"}</span>
        </motion.button>
      </motion.section>

      {/* ERROR */}
      {error && (
        <RequestError
          message={error}
          onRetry={getRandomMeal}
          className="surprise-error-box"
        />
      )}

      {/* RESULT OR INITIAL STATE */}
      <AnimatePresence mode="wait">
        {!loading && meal ? (
          <motion.section
            key={meal.idMeal}
            className="surprise-result-card"
            initial={{ opacity: 0, y: 14, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          >
            <div className="surprise-image-wrapper">
              <img src={meal.strMealThumb} alt={meal.strMeal} />
              <motion.button
                type="button"
                className={`surprise-fav-overlay ${favorite ? "active" : ""}`}
                whileTap={{ scale: 0.9 }}
                onClick={handleToggleFavorite}
                title={favorite ? "Remove from Favorites" : "Add to Favorites"}
                aria-label={favorite ? `Remove ${meal.strMeal} from Favorites` : `Add ${meal.strMeal} to Favorites`}
                aria-pressed={favorite}
              >
                {favorite ? <FaHeart aria-hidden="true" /> : <FaRegHeart aria-hidden="true" />}
              </motion.button>
              <span className="surprise-category-pill">{meal.strCategory}</span>
            </div>

            <div className="surprise-content-details">
              <span className="mystery-reveal-tag">🎉 TODAY&apos;S CHEF RECOMMENDATION</span>
              <h2>{meal.strMeal}</h2>

              <div className="surprise-meta-badges">
                {meal.strArea && (
                  <span className="meta-badge">
                    <FaGlobeAmericas aria-hidden="true" /> {meal.strArea} Cuisine
                  </span>
                )}
                {meal.strCategory && (
                  <span className="meta-badge">
                    <FaUtensils aria-hidden="true" /> {meal.strCategory}
                  </span>
                )}
                {mealMeta && (
                  <>
                    <span className="meta-badge">
                      <FaClock aria-hidden="true" /> {mealMeta.prepTime} mins
                    </span>
                    <span className="meta-badge highlight">
                      <FaFire aria-hidden="true" /> {mealMeta.calories} kcal
                    </span>
                  </>
                )}
              </div>

              {/* KEY INGREDIENTS PREVIEW */}
              <div className="key-ingredients-preview">
                <span className="preview-label">Key Ingredients:</span>
                <div className="ingredients-pill-list">
                  {keyIngredients.map((ing, i) => (
                    <span key={i} className="ing-mini-pill">
                      {ing}
                    </span>
                  ))}
                  {keyIngredients.length >= 6 && (
                    <span className="ing-mini-pill more">+ more</span>
                  )}
                </div>
              </div>

              {/* ACTION BUTTONS */}
              <div className="surprise-actions-row">
                <Link
                  to={`/recipe/${meal.idMeal}`}
                  className="btn-cook-now"
                >
                  Cook This Recipe &rarr;
                </Link>
                <button
                  type="button"
                  className="btn-surprise-plan"
                  onClick={() => setShowPlanModal(true)}
                >
                  <FaCalendarPlus aria-hidden="true" /> Add to Planner
                </button>
                <button
                  type="button"
                  className="btn-spin-again"
                  onClick={getRandomMeal}
                >
                  <FaRedoAlt aria-hidden="true" /> Spin Again
                </button>
              </div>
            </div>
          </motion.section>
        ) : !loading && !meal && !error ? (
          <motion.div
            key="surprise-intro"
            className="surprise-intro-box"
            variants={panelFadeVariants}
            initial="hidden"
            animate="visible"
            exit="exit"
          >
            <div className="surprise-intro-emoji" aria-hidden="true">🍳</div>
            <h3>Ready for a culinary adventure?</h3>
            <p>
              Choose your category filter above and hit <strong>&ldquo;Spin Mystery Recipe!&rdquo;</strong> to discover something sensational!
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* PLANNER MODAL */}
      <AnimatePresence>
        {showPlanModal && meal && (
          <PlannerModal
            recipe={meal}
            onClose={() => setShowPlanModal(false)}
          />
        )}
      </AnimatePresence>
    </main>
  );
};

export default SurpriseMe;