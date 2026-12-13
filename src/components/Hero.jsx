import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { FaArrowRight, FaChevronDown } from "react-icons/fa";
import { heroContainerVariants, heroItemVariants } from "../utils/motionVariants";
import "../styles/hero.css";

const Hero = () => {
  return (
    <section className="hero" aria-label="Welcome to CookFusion">
      <motion.div
        className="hero-content"
        variants={heroContainerVariants}
        initial="hidden"
        animate="visible"
      >
        <motion.div className="welcome" variants={heroItemVariants}>
          CULINARY DISCOVERY &amp; MEAL PLANNING
        </motion.div>

        <motion.h1 variants={heroItemVariants}>CookFusion</motion.h1>

        <motion.h2 variants={heroItemVariants}>
          Your Ultimate Recipe Discovery
          <br />
          &amp; Smart Food Planner
        </motion.h2>

        <motion.p variants={heroItemVariants}>
          Discover delicious recipes from around the world, match what&apos;s in
          your fridge, and organize effortless weekly meal plans &amp; grocery runs.
        </motion.p>

        <motion.div className="hero-cta-group" variants={heroItemVariants}>
          <motion.div whileHover={{ y: -2 }} whileTap={{ scale: 0.98 }}>
            <Link to="/recipes" className="explore-btn">
              <span>Explore Recipes</span>
              <FaArrowRight aria-hidden="true" />
            </Link>
          </motion.div>

          <motion.a
            href="#discover"
            className="hero-secondary-btn"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.98 }}
          >
            <span>Browse Featured</span>
            <FaChevronDown aria-hidden="true" />
          </motion.a>
        </motion.div>
      </motion.div>
    </section>
  );
};

export default Hero;
