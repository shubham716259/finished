import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { getRecipeMetadata } from "../utils/recipeMeta";
import { EASE_OUT } from "../utils/motionVariants";
import { FaFire, FaDrumstickBite, FaBreadSlice, FaTint } from "react-icons/fa";

const NutritionSummaryBar = ({ planner, daysOfWeek, mealSlots }) => {
  const [selectedDay, setSelectedDay] = useState("WEEK");

  const summary = useMemo(() => {
    const perDay = {};
    const weekly = { calories: 0, protein: 0, carbs: 0, fat: 0, mealCount: 0 };

    daysOfWeek.forEach((day) => {
      const dayTotals = { calories: 0, protein: 0, carbs: 0, fat: 0, mealCount: 0 };
      mealSlots.forEach((slot) => {
        const meal = planner[day]?.[slot];
        if (!meal) return;
        const meta = getRecipeMetadata(meal);
        dayTotals.calories += meta.calories;
        dayTotals.protein += meta.protein;
        dayTotals.carbs += meta.carbs;
        dayTotals.fat += meta.fat;
        dayTotals.mealCount += 1;

        weekly.calories += meta.calories;
        weekly.protein += meta.protein;
        weekly.carbs += meta.carbs;
        weekly.fat += meta.fat;
        weekly.mealCount += 1;
      });
      perDay[day] = dayTotals;
    });

    const activeDays = daysOfWeek.filter((d) => perDay[d].mealCount > 0).length || 1;
    const dailyAvg = {
      calories: Math.round(weekly.calories / activeDays),
      protein: Math.round(weekly.protein / activeDays),
      carbs: Math.round(weekly.carbs / activeDays),
      fat: Math.round(weekly.fat / activeDays),
    };

    return { perDay, weekly, dailyAvg, activeDays };
  }, [planner, daysOfWeek, mealSlots]);

  const activeTotals =
    selectedDay === "WEEK"
      ? summary.weekly
      : summary.perDay[selectedDay] || { calories: 0, protein: 0, carbs: 0, fat: 0, mealCount: 0 };

  return (
    <section
      className="nutrition-summary-bar"
      aria-label="Daily and Weekly Nutrition Summary"
    >
      <div className="nutrition-bar-top">
        <div className="nutrition-bar-heading">
          <span className="nutrition-eyebrow">LIVE NUTRITION TRACKER</span>
          <h2>
            {selectedDay === "WEEK"
              ? "Weekly Nutrition Totals"
              : `${selectedDay} Nutrition Totals`}
          </h2>
          <p className="nutrition-avg-note">
            {summary.weekly.mealCount > 0 ? (
              <>
                Daily Avg across {summary.activeDays} active{" "}
                {summary.activeDays === 1 ? "day" : "days"}:{" "}
                <strong>{summary.dailyAvg.calories.toLocaleString()} kcal</strong> ·{" "}
                {summary.dailyAvg.protein}g P · {summary.dailyAvg.carbs}g C ·{" "}
                {summary.dailyAvg.fat}g F
              </>
            ) : (
              "Add meals to any day below to track live daily & weekly macros."
            )}
          </p>
        </div>

        <div
          className="nutrition-scope-pills"
          role="tablist"
          aria-label="Select nutrition view scope"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedDay === "WEEK"}
            className={`scope-pill ${selectedDay === "WEEK" ? "active" : ""}`}
            onClick={() => setSelectedDay("WEEK")}
          >
            Week Total
          </button>
          {daysOfWeek.map((day) => {
            const hasMeals = summary.perDay[day]?.mealCount > 0;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={selectedDay === day}
                className={`scope-pill ${selectedDay === day ? "active" : ""} ${
                  hasMeals ? "has-data" : ""
                }`}
                onClick={() => setSelectedDay(day)}
              >
                {day.slice(0, 3)}
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={selectedDay}
          className="nutrition-macros-grid"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: EASE_OUT }}
        >
          <div className="macro-metric-card calories">
            <div className="macro-icon-wrap" aria-hidden="true">
              <FaFire />
            </div>
            <div>
              <span className="macro-label">Total Calories</span>
              <strong className="macro-value">
                {activeTotals.calories.toLocaleString()} <span>kcal</span>
              </strong>
            </div>
          </div>

          <div className="macro-metric-card protein">
            <div className="macro-icon-wrap" aria-hidden="true">
              <FaDrumstickBite />
            </div>
            <div>
              <span className="macro-label">Protein</span>
              <strong className="macro-value">
                {activeTotals.protein.toLocaleString()} <span>g</span>
              </strong>
            </div>
          </div>

          <div className="macro-metric-card carbs">
            <div className="macro-icon-wrap" aria-hidden="true">
              <FaBreadSlice />
            </div>
            <div>
              <span className="macro-label">Carbohydrates</span>
              <strong className="macro-value">
                {activeTotals.carbs.toLocaleString()} <span>g</span>
              </strong>
            </div>
          </div>

          <div className="macro-metric-card fat">
            <div className="macro-icon-wrap" aria-hidden="true">
              <FaTint />
            </div>
            <div>
              <span className="macro-label">Healthy Fats</span>
              <strong className="macro-value">
                {activeTotals.fat.toLocaleString()} <span>g</span>
              </strong>
            </div>
          </div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
};

export default NutritionSummaryBar;
