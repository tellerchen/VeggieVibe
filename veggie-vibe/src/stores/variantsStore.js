import { writable } from 'svelte/store';

/**
 * @typedef {Object} RecipeData
 * @property {string} title
 * @property {Array} ingredients
 * @property {Array} original_ingredients
 * @property {Array} steps
 * @property {number} [servings]
 * @property {number} [portions]
 * @property {string} [substitution]
 * @property {string} [substitution_name]
 * @property {string} [substitution_explanation]
 */

function createRouteStore() {
  const { subscribe, set } = writable('/convert');

  return {
    subscribe,
    set: (route) => {
      set(route);
      if (typeof window !== 'undefined') {
        window.location.hash = route;
      }
    }
  };
}

export const currentRoute = createRouteStore();

// Store um die komplette Route-History zu tracken
export const routeHistory = writable(['/convert']);

// Array mit 3 Varianten speichern: [variant1, variant2, variant3]
export const allVariants = writable([]);

// Aktiver Variant Index (0, 1 oder 2)
export const activeVariantIndex = writable(0);

// Legacy - wird jetzt aus allVariants[activeVariantIndex] berechnet
/** @type {import('svelte/store').Writable<RecipeData>} */
export const recipeResult = writable({});
export const substitutionText = writable('');
export const substitutionName = writable('');
export const substitutionExplanation = writable('');

// Progressive Loading State für Varianten
// loadingState[i] = true wenn Variante i noch lädt, false wenn fertig
export const variantLoadingState = writable([true, true, true]);
