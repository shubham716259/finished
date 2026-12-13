import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  FaUtensils,
  FaCalendarAlt,
  FaShoppingCart,
  FaArrowRight,
  FaDice,
} from "react-icons/fa";
import {
  cardEntranceProps,
  EASE_OUT,
  heroContainerVariants,
  heroItemVariants,
} from "../utils/motionVariants";

const ABOUT_FEATURES = [
  {
    icon: FaUtensils,
    title: "Multi-Filter Discovery",
    description:
      "Search international recipes by dish name, primary ingredient, cuisine origin, meal category, or what's currently sitting in your fridge.",
    link: "/recipes",
    cta: "Open Recipe Explorer",
  },
  {
    icon: FaCalendarAlt,
    title: "Weekly Meal Planner",
    description:
      "Schedule breakfast, lunch, and dinner from Monday to Sunday with live daily & weekly nutrition tracking or 1-click Auto-Plan.",
    link: "/planner",
    cta: "Open Meal Planner",
  },
  {
    icon: FaShoppingCart,
    title: "Smart Grocery Lists",
    description:
      "Automatically extract and merge duplicate ingredients from planned meals, organized by supermarket aisle and ready for WhatsApp or print.",
    link: "/shopping",
    cta: "View Shopping List",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Discover or Match",
    description:
      "Browse curated carousels, spin Culinary Roulette when undecided, or match ingredients directly from your pantry.",
  },
  {
    step: "02",
    title: "Scale & Cook Hands-Free",
    description:
      "Scale servings (1x, 2x, 4x), switch Metric/Imperial units, and launch distraction-free Cooking Mode with clickable step timers.",
  },
  {
    step: "03",
    title: "Plan & Shop Smarter",
    description:
      "Slot meals across your week, track calories and macros live, and check off auto-merged ingredients aisle by aisle.",
  },
];

const About = () => {
  return (
    <main className="about-page">
      <div className="about-container">
        <motion.section
          className="about-header"
          variants={heroContainerVariants}
          initial="hidden"
          animate="visible"
        >
          <motion.p className="about-eyebrow" variants={heroItemVariants}>
            ABOUT COOKFUSION
          </motion.p>
          <motion.h1 variants={heroItemVariants}>
            Your Ultimate Culinary Companion
          </motion.h1>
          <motion.p className="about-description" variants={heroItemVariants}>
            CookFusion empowers home chefs, food lovers, and busy households to
            discover global recipes, organize weekly meals seamlessly, and
            generate organized grocery lists in seconds.
          </motion.p>
        </motion.section>

        <section
          className="about-features-grid"
          aria-label="Core CookFusion capabilities"
        >
          {ABOUT_FEATURES.map(({ icon: Icon, title, description, link, cta }, idx) => (
            <motion.article
              key={title}
              className="about-feature-card"
              {...cardEntranceProps(idx)}
              whileHover={{ y: -4, transition: { duration: 0.2, ease: EASE_OUT } }}
            >
              <div className="about-feature-icon" aria-hidden="true">
                <Icon />
              </div>
              <h2>{title}</h2>
              <p>{description}</p>
              <Link to={link} className="about-card-link">
                <span>{cta}</span>
                <FaArrowRight aria-hidden="true" />
              </Link>
            </motion.article>
          ))}
        </section>

        <section className="about-workflow-section" aria-label="How CookFusion works">
          <div className="about-workflow-header">
            <span className="about-eyebrow">WORKFLOW</span>
            <h2>From Craving to Dinner Table</h2>
          </div>

          <div className="about-workflow-grid">
            {WORKFLOW_STEPS.map(({ step, title, description }, idx) => (
              <motion.div
                key={step}
                className="about-workflow-card"
                {...cardEntranceProps(idx + 1)}
              >
                <span className="workflow-step-num">{step}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <div className="about-cta-wrap">
          <Link to="/recipes" className="explore-btn">
            <span>Start Exploring Recipes</span>
            <FaArrowRight aria-hidden="true" />
          </Link>
          <Link to="/surprise" className="about-secondary-btn">
            <FaDice aria-hidden="true" />
            <span>Try Surprise Me</span>
          </Link>
        </div>
      </div>
    </main>
  );
};

export default About;
