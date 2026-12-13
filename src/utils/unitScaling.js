/**
 * Ingredient quantity scaling (1x, 2x, 4x) & Metric / Imperial unit conversion.
 */

const UNICODE_FRACTIONS = {
  "¼": "1/4",
  "½": "1/2",
  "¾": "3/4",
  "⅓": "1/3",
  "⅔": "2/3",
  "⅛": "1/8",
  "⅜": "3/8",
  "⅝": "5/8",
  "⅞": "7/8",
};

const normalizeFractions = (text = "") => {
  let out = String(text);
  Object.entries(UNICODE_FRACTIONS).forEach(([sym, frac]) => {
    out = out.replaceAll(sym, ` ${frac}`);
  });
  return out.replace(/\s+/g, " ").trim();
};

export const formatQuantity = (num) => {
  if (!Number.isFinite(num) || num <= 0) return "";
  if (num >= 100) return String(Math.round(num));
  if (num >= 10) return String(Number(num.toFixed(1)));

  const whole = Math.floor(num);
  const rem = num - whole;
  const commonFractions = [
    { val: 0, label: "" },
    { val: 0.25, label: "1/4" },
    { val: 0.333, label: "1/3" },
    { val: 0.5, label: "1/2" },
    { val: 0.667, label: "2/3" },
    { val: 0.75, label: "3/4" },
  ];

  for (const frac of commonFractions) {
    if (Math.abs(rem - frac.val) < 0.04) {
      if (!frac.label) return String(whole);
      return whole > 0 ? `${whole} ${frac.label}` : frac.label;
    }
  }

  return String(Number(num.toFixed(2)));
};

const parseLeadingNumber = (str) => {
  const normalized = normalizeFractions(str);
  // Matches: "1 1/2", "1/2", "2.5", "2"
  const mixedMatch = normalized.match(/^(\d+)\s+(\d+)\/(\d+)\b(.*)$/);
  if (mixedMatch) {
    const value = Number(mixedMatch[1]) + Number(mixedMatch[2]) / Number(mixedMatch[3]);
    return { value, rest: mixedMatch[4].trim() };
  }

  const fracMatch = normalized.match(/^(\d+)\/(\d+)\b(.*)$/);
  if (fracMatch && Number(fracMatch[2]) !== 0) {
    const value = Number(fracMatch[1]) / Number(fracMatch[2]);
    return { value, rest: fracMatch[3].trim() };
  }

  const numMatch = normalized.match(/^(\d+(?:\.\d+)?)\s*(.*)$/);
  if (numMatch) {
    return { value: parseFloat(numMatch[1]), rest: numMatch[2].trim() };
  }

  return null;
};

const scaleNumbersInText = (measure, multiplier) => {
  if (!measure || !measure.trim()) return "";
  const normalized = normalizeFractions(measure);
  if (multiplier === 1) return normalized;

  // Handle mixed fraction like "1 1/2 cups" first
  const withMixed = normalized.replace(
    /(\d+)\s+(\d+)\/(\d+)/g,
    (_, w, n, d) => {
      const val = (Number(w) + Number(n) / Number(d)) * multiplier;
      return formatQuantity(val);
    }
  );

  if (withMixed !== normalized) {
    return withMixed;
  }

  return normalized.replace(/(\d+\/\d+|\d+\.\d+|\d+)/g, (match) => {
    if (match.includes("/")) {
      const [num, den] = match.split("/").map(Number);
      if (den) return formatQuantity((num / den) * multiplier);
    }
    return formatQuantity(parseFloat(match) * multiplier);
  });
};

const convertUnit = (value, unitRaw, targetSystem) => {
  const u = unitRaw.toLowerCase().replace(/\.$/, "");

  if (targetSystem === "metric") {
    if (u === "oz" || u === "ounce" || u === "ounces") {
      const grams = value * 28.35;
      return grams >= 1000
        ? `${formatQuantity(grams / 1000)} kg`
        : `${Math.round(grams / 5) * 5 || Math.round(grams)} g`;
    }
    if (u === "lb" || u === "lbs" || u === "pound" || u === "pounds") {
      const grams = value * 453.59;
      return grams >= 1000
        ? `${Number((grams / 1000).toFixed(2))} kg`
        : `${Math.round(grams / 5) * 5} g`;
    }
    if (u === "cup" || u === "cups") {
      const ml = value * 240;
      return ml >= 1000
        ? `${Number((ml / 1000).toFixed(2))} L`
        : `${Math.round(ml / 5) * 5} ml`;
    }
    if (u === "fl oz" || u === "fl.oz") {
      return `${Math.round(value * 30)} ml`;
    }
    if (u === "pint" || u === "pints" || u === "pt") {
      return `${Math.round(value * 473)} ml`;
    }
    if (u === "quart" || u === "quarts" || u === "qt") {
      return `${Number((value * 0.95).toFixed(2))} L`;
    }
    if (u === "tbsp" || u === "tbs" || u === "tablespoon" || u === "tablespoons") {
      return `${Math.round(value * 15)} ml`;
    }
    if (u === "tsp" || u === "teaspoon" || u === "teaspoons") {
      return `${Math.round(value * 5)} ml`;
    }
    return null;
  }

  if (targetSystem === "imperial") {
    if (u === "g" || u === "gram" || u === "grams") {
      const oz = value / 28.35;
      return oz >= 16
        ? `${Number((oz / 16).toFixed(2))} lb`
        : `${formatQuantity(oz)} oz`;
    }
    if (u === "kg" || u === "kilogram" || u === "kilograms") {
      return `${Number((value * 2.205).toFixed(2))} lb`;
    }
    if (u === "ml" || u === "milliliter" || u === "milliliters") {
      if (value >= 60) {
        return `${formatQuantity(value / 240)} cups`;
      }
      if (value >= 15) {
        return `${formatQuantity(value / 15)} tbsp`;
      }
      return `${formatQuantity(value / 5)} tsp`;
    }
    if (u === "l" || u === "liter" || u === "liters" || u === "litre" || u === "litres") {
      return `${formatQuantity(value * 4.227)} cups`;
    }
    return null;
  }

  return null;
};

/**
 * Scales an ingredient measure by `multiplier` (e.g. 1, 2, 4) and
 * converts between `"metric"` and `"imperial"` (or `"original"`).
 */
export const formatIngredientMeasure = (measure, multiplier = 1, unitSystem = "metric") => {
  if (!measure || !measure.trim()) return "";
  const scaled = scaleNumbersInText(measure, multiplier);

  if (unitSystem === "original") return scaled;

  const parsed = parseLeadingNumber(scaled);
  if (!parsed || !parsed.rest) return scaled;

  // Extract the leading unit word (including "fl oz")
  const unitMatch = parsed.rest.match(/^(fl\.?\s*oz|[a-zA-Z]+)(.*)$/);
  if (!unitMatch) return scaled;

  const unitWord = unitMatch[1].trim();
  const trailing = unitMatch[2] || "";
  const converted = convertUnit(parsed.value, unitWord, unitSystem);

  if (!converted) return scaled;
  return trailing ? `${converted}${trailing}` : converted;
};
