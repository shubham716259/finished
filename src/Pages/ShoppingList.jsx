import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { usePlanner } from "../context/PlannerContext";
import { EASE_OUT } from "../utils/motionVariants";
import { useToast } from "../context/ToastContext";
import EmptyState from "../components/EmptyState";
import LoadingStatus from "../components/LoadingStatus";
import RequestError from "../components/RequestError";
import { lookupMeal } from "../api/mealDb";
import {
  AISLE_ORDER,
  categorizeGroceryAisle,
  formatShoppingListForClipboard,
  mergeShoppingItems,
} from "../utils/shoppingListUtils";
import {
  FaCheck,
  FaTrash,
  FaCopy,
  FaPrint,
  FaPlus,
  FaLayerGroup,
  FaUtensils,
  FaCalendarAlt,
  FaWhatsapp,
} from "react-icons/fa";
import "../styles/shoppingList.css";

const ShoppingList = () => {
  const { planner, getPlannedRecipes } = usePlanner();
  const { addToast } = useToast();

  const [loading, setLoading] = useState(true);
  const [loadingError, setLoadingError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [plannerIngredients, setPlannerIngredients] = useState([]);
  const [customItems, setCustomItems] = useState(() => {
    try {
      const saved = localStorage.getItem("customShoppingItems");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [checkedMap, setCheckedMap] = useState(() => {
    try {
      const saved = localStorage.getItem("shoppingChecked");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [newItemText, setNewItemText] = useState("");
  const [newItemQty, setNewItemQty] = useState("");
  const [groupBy, setGroupBy] = useState("department"); // 'department' | 'recipe'

  // Sync checkedMap to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("shoppingChecked", JSON.stringify(checkedMap));
    } catch (e) {
      console.error(e);
    }
  }, [checkedMap]);

  // Sync custom items to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("customShoppingItems", JSON.stringify(customItems));
    } catch (e) {
      console.error(e);
    }
  }, [customItems]);

  // Load and extract ingredients from all planned recipes
  useEffect(() => {
    async function extractPlannerIngredients() {
      setLoading(true);
      setLoadingError("");
      try {
        const plannedRecipes = getPlannedRecipes();

        if (plannedRecipes.length === 0) {
          setPlannerIngredients([]);
          setLoadingError("");
          setLoading(false);
          return;
        }

        // Fetch full details if recipes in planner only have id/name/thumb
        let requestFailed = false;
        const detailedMeals = await Promise.all(
          plannedRecipes.map(async (recipe) => {
            if (recipe.strIngredient1) {
              return recipe;
            }
            try {
              const data = await lookupMeal(recipe.idMeal);
              if (data.meals?.[0]) return data.meals[0];
              requestFailed = true;
              return null;
            } catch (err) {
              console.error(`Failed to load ingredients for ${recipe.strMeal}:`, err);
              requestFailed = true;
              return null;
            }
          })
        );

        const extracted = [];
        detailedMeals.forEach((meal) => {
          if (!meal) return;
          for (let i = 1; i <= 20; i++) {
            const ing = meal[`strIngredient${i}`];
            const mea = meal[`strMeasure${i}`];
            if (ing && ing.trim()) {
              extracted.push({
                id: `planner-${meal.idMeal}-${i}`,
                ingredient: ing.trim(),
                measure: mea ? mea.trim() : "",
                recipe: meal.strMeal,
                category: categorizeGroceryAisle(ing.trim()),
                isCustom: false,
              });
            }
          }
        });

        setPlannerIngredients(extracted);
        if (requestFailed) {
          setLoadingError(
            "Some planned recipes couldn't be loaded. Check your connection and try again."
          );
        }
      } catch (err) {
        console.error("Failed to extract shopping list:", err);
        setLoadingError(
          "Couldn't compile ingredients from your planner. Check your connection and try again."
        );
      } finally {
        setLoading(false);
      }
    }

    extractPlannerIngredients();
  }, [planner, getPlannedRecipes, retryCount]);

  // Combine & auto-merge duplicate planner and custom items (summing quantities)
  const rawCombinedCount = plannerIngredients.length + customItems.length;

  const allItems = useMemo(() => {
    const formattedCustom = customItems.map((item) => ({
      ...item,
      category: categorizeGroceryAisle(item.ingredient),
      isCustom: true,
    }));
    return mergeShoppingItems([...plannerIngredients, ...formattedCustom]);
  }, [plannerIngredients, customItems]);

  // Toggle item check
  const toggleCheck = (id) => {
    setCheckedMap((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Add custom grocery item
  const handleAddCustomItem = (e) => {
    e.preventDefault();
    if (!newItemText.trim()) return;

    const newItem = {
      id: `custom-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      ingredient: newItemText.trim(),
      measure: newItemQty.trim(),
      recipe: "Custom Item",
      checked: false,
    };

    setCustomItems((prev) => [newItem, ...prev]);
    setNewItemText("");
    setNewItemQty("");
    addToast(`Added "${newItem.ingredient}" to shopping list! 🛒`, "cart");
  };

  // Remove custom item (supports merged customIds)
  const handleRemoveCustomItem = (item) => {
    const idsToRemove = new Set(item.customIds?.length ? item.customIds : [item.id]);
    setCustomItems((prev) => prev.filter((c) => !idsToRemove.has(c.id)));
  };

  // Clear checked items
  const handleClearChecked = () => {
    const checkedCustomIds = new Set();
    allItems.forEach((item) => {
      if (checkedMap[item.id] && item.customIds?.length) {
        item.customIds.forEach((cid) => checkedCustomIds.add(cid));
      }
    });
    setCheckedMap({});
    if (checkedCustomIds.size > 0) {
      setCustomItems((prev) => prev.filter((item) => !checkedCustomIds.has(item.id)));
    }
    addToast("Checked items cleared", "info");
  };

  // Clear all items
  const handleClearAll = () => {
    setCheckedMap({});
    setCustomItems([]);
    addToast("Custom shopping items cleared", "info");
  };

  // Copy list formatted for WhatsApp / Clipboard
  const handleCopyToClipboard = async () => {
    if (allItems.length === 0) return;
    const text = formatShoppingListForClipboard(allItems, checkedMap, groupBy);
    try {
      await navigator.clipboard.writeText(text);
      addToast("Copied grocery list for WhatsApp / Clipboard! 📋", "success");
    } catch {
      addToast("Could not access clipboard. Please copy manually.", "error");
    }
  };

  const handlePrint = () => {
    window.print();
  };

  // Grouped items ordered by grocery aisle
  const groupedItems = useMemo(() => {
    const groups = {};

    if (groupBy === "department") {
      AISLE_ORDER.forEach((aisle) => {
        groups[aisle] = [];
      });
      allItems.forEach((item) => {
        const key = item.category || "🌾 Grains & Pantry";
        if (!groups[key]) groups[key] = [];
        groups[key].push(item);
      });
      // Remove empty aisles
      Object.keys(groups).forEach((k) => {
        if (groups[k].length === 0) delete groups[k];
      });
    } else {
      allItems.forEach((item) => {
        const key = item.recipes?.[0] || item.recipe || "Custom Items";
        if (!groups[key]) groups[key] = [];
        groups[key].push(item);
      });
    }

    return groups;
  }, [allItems, groupBy]);

  const totalItemsCount = allItems.length;
  const checkedCount = allItems.filter((i) => checkedMap[i.id]).length;
  const progressPercent =
    totalItemsCount > 0 ? Math.round((checkedCount / totalItemsCount) * 100) : 0;

  if (loading) {
    return (
      <main className="shopping-page">
        <LoadingStatus
          className="shopping-loading"
          spinnerClassName="shopping-loader"
          ariaLabel="Compiling your weekly grocery list"
        >
          <p>Compiling your weekly grocery list...</p>
        </LoadingStatus>
      </main>
    );
  }

  return (
    <main className="shopping-page">
      {/* =========================
          HEADER
      ========================= */}
      <section className="shopping-header">
        <p className="shopping-small-title">AUTO-COMPILED GROCERY RUN</p>
        <h1>🛒 Smart Shopping List</h1>
        <p>
          Ingredients from your weekly meal planner, neatly organized and ready for the market.
        </p>

        {/* PROGRESS BAR */}
        {totalItemsCount > 0 && (
          <div className="shopping-progress-wrapper">
            <div className="progress-info-row">
              <span>
                <strong>{checkedCount}</strong> of <strong>{totalItemsCount}</strong> items checked
                {rawCombinedCount > totalItemsCount && (
                  <span className="merged-savings-pill">
                    ✨ Merged {rawCombinedCount - totalItemsCount} duplicate{" "}
                    {rawCombinedCount - totalItemsCount === 1 ? "item" : "items"}
                  </span>
                )}
              </span>
              <span className="progress-percentage">{progressPercent}% Ready</span>
            </div>
            <div className="progress-track">
              <div
                className="progress-fill"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* ACTIONS TOOLBAR */}
        {totalItemsCount > 0 && (
          <div className="shopping-toolbar-row">
            <div className="group-toggle-group">
              <label>Group by:</label>
              <button
                type="button"
                className={`toggle-pill ${groupBy === "department" ? "active" : ""}`}
                onClick={() => setGroupBy("department")}
              >
                <FaLayerGroup /> Grocery Aisle
              </button>
              <button
                type="button"
                className={`toggle-pill ${groupBy === "recipe" ? "active" : ""}`}
                onClick={() => setGroupBy("recipe")}
              >
                <FaUtensils /> Recipe
              </button>
            </div>

            <div className="toolbar-action-buttons">
              <button
                type="button"
                className="action-btn copy-whatsapp-btn"
                onClick={handleCopyToClipboard}
                title="Copy formatted list for WhatsApp / Clipboard"
              >
                <FaWhatsapp /> <FaCopy /> Copy List for WhatsApp / Clipboard
              </button>
              <button
                type="button"
                className="action-btn print-btn"
                onClick={handlePrint}
                title="Print Grocery List"
              >
                <FaPrint /> Print
              </button>
              {checkedCount > 0 && (
                <button
                  type="button"
                  className="action-btn clear-checked-btn"
                  onClick={handleClearChecked}
                >
                  Clear Checked
                </button>
              )}
              <button
                type="button"
                className="action-btn clear-all-btn"
                onClick={handleClearAll}
              >
                <FaTrash /> Clear Custom
              </button>
            </div>
          </div>
        )}
      </section>

      {loadingError && (
        <RequestError
          message={loadingError}
          onRetry={() => setRetryCount((count) => count + 1)}
          className="shopping-load-error"
        />
      )}

      {/* =========================
          CUSTOM ITEM INPUT FORM
      ========================= */}
      <section className="add-custom-item-section">
        <form onSubmit={handleAddCustomItem} className="custom-item-form">
          <input
            type="text"
            aria-label="Extra grocery item name"
            className="input-item-name"
            placeholder="+ Add extra item (e.g. Olive Oil, Milk, Paper towels)..."
            value={newItemText}
            onChange={(e) => setNewItemText(e.target.value)}
          />
          <input
            type="text"
            aria-label="Extra grocery item quantity"
            className="input-item-qty"
            placeholder="Quantity (optional)"
            value={newItemQty}
            onChange={(e) => setNewItemQty(e.target.value)}
          />
          <button type="submit" className="btn-add-item">
            <FaPlus aria-hidden="true" /> Add Item
          </button>
        </form>
      </section>

      {/* =========================
          ITEMS LIST / EMPTY
      ========================= */}
      {totalItemsCount === 0 && !loadingError ? (
        <EmptyState
          className="shopping-empty-box"
          icon="🛒"
          iconClassName="shopping-empty-icon"
          title="Your Shopping List is Empty"
          description="Add meals to your Weekly Meal Planner or add custom grocery items above to automatically generate your shopping list."
        >
          <div className="empty-action-links">
            <Link to="/planner" className="btn-go-planner">
              <FaCalendarAlt /> Go to Meal Planner
            </Link>
            <Link to="/recipes" className="btn-browse-recipes">
              Explore Recipes &rarr;
            </Link>
          </div>
        </EmptyState>
      ) : (
        <section className="shopping-categories-container">
          {Object.entries(groupedItems).map(([groupTitle, items], groupIdx) => {
            const groupCheckedCount = items.filter((i) => checkedMap[i.id]).length;
            const isGroupComplete = items.length > 0 && groupCheckedCount === items.length;

            return (
              <motion.div
                className={`shopping-category-card ${isGroupComplete ? "aisle-complete" : ""}`}
                key={groupTitle}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(groupIdx * 0.04, 0.2), ease: EASE_OUT }}
              >
                <h3 className="category-title">
                  <span>{groupTitle}</span>
                  <span className={`category-count ${isGroupComplete ? "done" : ""}`}>
                    {groupCheckedCount}/{items.length} checked
                  </span>
                </h3>

                <div className="items-list-grid">
                  <AnimatePresence initial={false}>
                    {items.map((item) => {
                      const isChecked = !!checkedMap[item.id];

                      return (
                        <motion.div
                          key={item.id}
                          layout="position"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96 }}
                          transition={{ duration: 0.16, ease: EASE_OUT }}
                          className={`shopping-item-card ${isChecked ? "checked" : ""}`}
                        >
                          <button
                            type="button"
                            className="shopping-item-toggle"
                            aria-pressed={isChecked}
                            aria-label={`${isChecked ? "Uncheck" : "Check off"} ${item.ingredient}${
                              item.measure ? `, ${item.measure}` : ""
                            }`}
                            onClick={() => toggleCheck(item.id)}
                          >
                            <span className="custom-checkbox" aria-hidden="true">
                              <AnimatePresence mode="wait">
                                {isChecked && (
                                  <motion.span
                                    key="check-icon"
                                    initial={{ scale: 0.5, opacity: 0 }}
                                    animate={{ scale: 1, opacity: 1 }}
                                    exit={{ scale: 0.5, opacity: 0 }}
                                    transition={{ duration: 0.14 }}
                                    className="checkbox-tick"
                                  >
                                    <FaCheck />
                                  </motion.span>
                                )}
                              </AnimatePresence>
                            </span>

                            <span className="item-details">
                              <span className="item-name-row">
                                <span className="item-name">{item.ingredient}</span>
                                {item.mergedCount > 1 && (
                                  <span className="merged-count-badge">
                                    Merged ×{item.mergedCount}
                                  </span>
                                )}
                              </span>
                              {item.measure && (
                                <span className="item-measure">{item.measure}</span>
                              )}
                              <small className="item-source">From {item.recipe}</small>
                            </span>
                          </button>

                          {item.isCustom && (
                            <button
                              type="button"
                              className="btn-delete-custom"
                              onClick={() => handleRemoveCustomItem(item)}
                              title={`Remove ${item.ingredient}`}
                              aria-label={`Remove custom item ${item.ingredient}`}
                            >
                              ×
                            </button>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </motion.div>
            );
          })}
        </section>
      )}
    </main>
  );
};

export default ShoppingList;