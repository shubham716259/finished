# CookFusion

CookFusion is a dark-mode React & Vite single-page web application for discovering recipes, matching meals to ingredients in your fridge, cooking distraction-free with step timers, planning weekly meals with live nutrition summaries, and generating categorized grocery lists. It fetches recipe data from [TheMealDB](https://www.themealdb.com/) and persists favorites, meal plans, shopping-list state, and local account sessions in the browser's `localStorage`.

---

## Features

- **Home Discovery & Quick Filters**
  - Full-screen hero showcase with quick navigation to recipe discovery and meal planning.
  - Clickable quick-filter chips (`All`, `Quick < 20m`, `High-Protein`, `Vegetarian`, `Indian`, `Italian`, `Desserts`) and curated **Trending This Week** and **Quick 20-Minute Meals** discovery sections.
- **Recipe Explorer & Fridge Ingredient Matcher ("Cook With What You Have")**
  - Search and filter recipes by name, ingredient, cuisine/area, or category, with sorting and paged/load-more browsing.
  - Interactive ingredient tag matcher that ranks recipes by ingredient match percentage and highlights missing ingredients.
- **Recipe Detail & Distraction-Free Cooking Mode**
  - Dynamic **Serving Size Scaler** (`1x`, `2x`, `4x`) and **Metric / Imperial** unit conversion for ingredient quantities.
  - Full-screen **Cooking Mode** with large high-contrast typography, step progress indicators, and clickable inline step timers auto-detected from recipe instructions.
- **Smart Weekly Meal Planner**
  - Plan **Breakfast**, **Lunch**, and **Dinner** across a 7-day week with week navigation, day/period filters, and one-click **Auto-Plan** for empty slots.
  - Live **Daily & Weekly Nutrition Summary Bar** tracking Calories, Protein, Carbs, and Fat as meals are added or removed.
- **Auto-Categorized Shopping List**
  - Automatically merges duplicate ingredients across planned meals and groups items by grocery aisle (`Produce`, `Meat & Seafood`, `Dairy & Eggs`, `Spices & Condiments`, `Grains & Pantry`).
  - Supports custom items, check-off tracking, print view, and one-click **Copy List for WhatsApp / Clipboard**.
- **Favorites, Surprise Me & Local Authentication**
  - Save and manage favorite recipes via Redux Toolkit (`favoritesSlice`) backed by `localStorage`.
  - **Surprise Me** random recipe generator with optional meal preference filtering.
  - Local **Sign Up**, **Sign In**, and **Forgot Password** flows with an optional Google OAuth integration (`@react-oauth/google`) and an in-app account chooser fallback.

---

## Tech Stack

- **Frontend:** React 19, Vite 8, React Router DOM 7
- **State Management:** Redux Toolkit (`@reduxjs/toolkit`, `react-redux`) + React Context (`AuthContext`, `PlannerContext`, `ToastContext`)
- **Animations & Icons:** Framer Motion (`framer-motion` with `prefers-reduced-motion` support), React Icons (`react-icons`)
- **Authentication:** LocalStorage auth + `@react-oauth/google`
- **API:** TheMealDB REST API (`https://www.themealdb.com/api/json/v1/1`)
- **Styling:** Modular plain CSS (`src/styles/`) with dark obsidian/charcoal surfaces and `#FF7A00` warm orange accents

---

## Prerequisites

- **Node.js** `^20.19.0` or `>=22.12.0`
- **npm**
- An active internet connection for fetching live recipes from TheMealDB API.

---

## Getting Started

1. **Install dependencies**

   From the project directory (`finished-main/`):

   ```sh
   npm ci
   ```

   *(Or `npm install` if you prefer updating/installing directly.)*

2. **Configure environment variables (optional)**

   The app runs out of the box without a `.env` file. If you want to connect your own Google OAuth client, copy `.env.example` to `.env.local` and set:

   | Variable | Required | Purpose |
   | --- | --- | --- |
   | `VITE_GOOGLE_CLIENT_ID` | No | Google Cloud OAuth 2.0 Client ID used by `GoogleOAuthProvider` and `GoogleSignInButton`. |

   Make sure `http://localhost:5173` is listed under **Authorized JavaScript origins** in your Google Cloud Console credentials. When `VITE_GOOGLE_CLIENT_ID` is unconfigured (or contains the placeholder/default `apps.googleusercontent.com` check configured in `src/App.jsx`), sign-in uses the built-in in-app Google account chooser fallback.

3. **Start the development server**

   ```sh
   npm run dev
   ```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite development server |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run lint` | Runs ESLint across the project |
| `npm run preview` | Previews the production build locally |

---

## Project Structure

```text
src/
├── api/            # TheMealDB API client (mealDb.js)
├── components/     # Reusable UI & feature components (Hero, HomeDiscovery, FridgeMatcher, CookingModeModal, NutritionSummaryBar, Navbar, Recipecard, etc.)
├── context/        # AuthContext, PlannerContext, ToastContext
├── Layouts/        # Mainlayout and AuthoLayout route wrappers
├── Pages/          # Route pages (Home, Recipedetail, detail, Mealplanner, ShoppingList, favourites, Supriseme, About, Login, Signup, ForgotPassword, NotFound)
├── store/          # Redux store and favoritesSlice
├── styles/         # Modular CSS files for pages and components
└── utils/          # Helper utilities (fridgeMatcher, motionVariants, recipeMeta, shoppingListUtils, timerParser, unitScaling)
```

---

## Contributors

Thanks to everyone who has contributed to this project!

The contributor list below is generated automatically from the
repository's GitHub contribution history.

[![Contributors](https://contrib.rocks/image?repo=shubham716259/finished)](https://github.com/shubham716259/finished/graphs/contributors)

### Core Contributors

- [shubham716259](https://github.com/shubham716259)
- [shivamsingla115](https://github.com/shivamsingla115)
- [Dhawal0809](https://github.com/Dhawal0809)

> The contributor image updates automatically as GitHub recognizes new contributions.

## Acknowledgements

Thank you to all contributors for their time, effort, and support in
improving this project.
