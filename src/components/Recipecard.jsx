import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { AnimatePresence, motion } from "framer-motion";
import { selectIsFavorite, toggleFavorite } from "../store/favoritesSlice";
import { useToast } from "../context/ToastContext";
import { getRecipeMetadata } from "../utils/recipeMeta";
import { cardEntranceProps, EASE_OUT } from "../utils/motionVariants";
import PlannerModal from "./PlannerModal";
import {
  FaHeart,
  FaRegHeart,
  FaCalendarPlus,
  FaUtensils,
  FaClock,
  FaFire,
} from "react-icons/fa";
import "../styles/recipe.css";

const RecipeCard = ({ recipe, matchInfo = null, index = 0 }) => {
  const dispatch = useDispatch();
  const favorite = useSelector((state) =>
    selectIsFavorite(state, recipe?.idMeal)
  );
  const { addToast } = useToast();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);

  const meta = useMemo(() => getRecipeMetadata(recipe), [recipe]);

  if (!recipe) return null;

  const recipeUrl = `/recipe/${recipe.idMeal}`;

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
    <>
      <motion.article
        className="recipe-card"
        data-id={recipe.idMeal}
        {...cardEntranceProps(index)}
        whileHover={{ y: -4, transition: { duration: 0.2, ease: EASE_OUT } }}
      >
        {/* IMAGE CONTAINER */}
        <div className="recipe-image">
          {!imageLoaded && <div className="image-skeleton-shimmer" />}

          <Link
            to={recipeUrl}
            className="recipe-image-link"
            aria-label={`View recipe for ${recipe.strMeal}`}
          >
            <img
              src={recipe.strMealThumb}
              alt={recipe.strMeal}
              loading="lazy"
              onLoad={() => setImageLoaded(true)}
              className={imageLoaded ? "loaded" : "loading"}
            />
          </Link>

          {/* BADGES */}
          <div className="card-top-badges">
            {recipe.strCategory && (
              <span className="card-category-pill">{recipe.strCategory}</span>
            )}
            {recipe.strArea && (
              <span className="card-cuisine-pill">🌍 {recipe.strArea}</span>
            )}
          </div>

          {matchInfo && (
            <div className="card-match-badge">
              <span>{matchInfo.matchPercentage}% Match</span>
              <small>
                {matchInfo.matchedCount}/{matchInfo.totalCount}
              </small>
            </div>
          )}

          {/* ACTION OVERLAYS */}
          <div className="card-floating-actions">
            <motion.button
              type="button"
              className="quick-plan-btn"
              title="Add to Weekly Meal Plan"
              aria-label={`Add ${recipe.strMeal} to Weekly Meal Plan`}
              whileTap={{ scale: 0.9 }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setShowPlanModal(true);
              }}
            >
              <FaCalendarPlus aria-hidden="true" />
            </motion.button>

            <motion.button
              type="button"
              className={`favorite-btn ${favorite ? "favorite-active" : ""}`}
              whileTap={{ scale: 0.88 }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                handleToggleFavorite();
              }}
              title={favorite ? "Remove from Favorites" : "Add to Favorites"}
              aria-label={
                favorite
                  ? `Remove ${recipe.strMeal} from Favorites`
                  : `Add ${recipe.strMeal} to Favorites`
              }
              aria-pressed={favorite}
            >
              {favorite ? (
                <FaHeart aria-hidden="true" />
              ) : (
                <FaRegHeart aria-hidden="true" />
              )}
            </motion.button>
          </div>
        </div>

        {/* CONTENT */}
        <div className="recipe-content">
          <div className="recipe-header-row">
            <span className="recipe-category-tag">
              {recipe.strCategory || "Chef's Special"}
            </span>
          </div>

          <h2 title={recipe.strMeal}>
            <Link to={recipeUrl} className="recipe-title-link">
              {recipe.strMeal}
            </Link>
          </h2>

          <div className="recipe-meta-pills">
            <span className="meta-mini-chip" title="Estimated prep & cook time">
              <FaClock aria-hidden="true" /> {meta.prepTime}m
            </span>
            <span className="meta-mini-chip" title="Estimated calories per serving">
              <FaFire aria-hidden="true" /> {meta.calories} kcal
            </span>
            <span
              className={`card-difficulty-pill difficulty-${meta.difficulty.toLowerCase()}`}
            >
              {meta.difficulty}
            </span>
          </div>

          <div className="recipe-info">
            <span>
              <FaUtensils
                style={{ marginRight: "6px", opacity: 0.7 }}
                aria-hidden="true"
              />
              {recipe.strArea ? `${recipe.strArea} Dish` : "Delicious Meal"}
            </span>
          </div>

          {matchInfo && (
            <div className="card-match-details">
              <div className="match-progress-track">
                <div
                  className="match-progress-fill"
                  style={{ width: `${matchInfo.matchPercentage}%` }}
                />
              </div>
              <p className="match-summary-text">
                <strong>
                  {matchInfo.matchedCount}/{matchInfo.totalCount}
                </strong>{" "}
                ingredients matched
              </p>
              {matchInfo.missingIngredients.length > 0 ? (
                <div className="missing-ingredients-wrap">
                  <span className="missing-label">Missing:</span>
                  <div className="missing-chips">
                    {matchInfo.missingIngredients.slice(0, 3).map((ing) => (
                      <span key={ing} className="missing-chip">
                        {ing}
                      </span>
                    ))}
                    {matchInfo.missingIngredients.length > 3 && (
                      <span className="missing-chip more">
                        +{matchInfo.missingIngredients.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <span className="all-matched-pill">
                  ✓ You have all ingredients!
                </span>
              )}
            </div>
          )}

          {/* BUTTONS */}
          <div className="card-footer-buttons">
            <Link to={recipeUrl} className="view-recipe-btn">
              View Recipe &rarr;
            </Link>
          </div>
        </div>
      </motion.article>

      <AnimatePresence>
        {showPlanModal && (
          <PlannerModal
            recipe={recipe}
            onClose={() => setShowPlanModal(false)}
          />
        )}
      </AnimatePresence>
    </>
  );
};

export default RecipeCard;
