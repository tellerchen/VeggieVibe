import { writable } from 'svelte/store';

const SERVER_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

// Store für Nährstoffdaten
function createNutritionStore() {
  const { subscribe, set, update } = writable({
    original: null,
    vegetarian: null,
    servings: null,
    loading: false,
    error: null
  });

  return {
    subscribe,
    set,  // Exportiere set für manuelles Update
    
    /**
     * Lädt Nährstoffvergleich für Original und vegetarisches Rezept
     * @param {Array} originalIngredients - [{ name, amount }]
     * @param {Array} vegetarianIngredients - [{ name, amount }]
     * @param {number} servings - Anzahl der Portionen (default: 4)
     */
    async loadComparison(originalIngredients, vegetarianIngredients, servings = 4) {
      update(state => ({ ...state, loading: true, error: null }));

      try {
        const response = await fetch(`${SERVER_URL}/api/nutrition/compare`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            originalIngredients,
            vegetarianIngredients,
            servings
          })
        });

        if (!response.ok) {
          throw new Error(`API Error: ${response.status}`);
        }

        const data = await response.json();
        
        update(state => ({
          ...state,
          original: data.original,
          vegetarian: data.vegetarian,
          servings: data.servings || servings,
          loading: false
        }));

        return data;

      } catch (error) {
        console.error('Fehler beim Laden der Nährstoffe:', error);
        update(state => ({
          ...state,
          loading: false,
          error: error.message
        }));
        throw error;
      }
    },

    /**
     * Reset Store
     */
    reset() {
      set({
        original: null,
        vegetarian: null,
        servings: null,
        loading: false,
        error: null
      });
    }
  };
}

export const nutritionStore = createNutritionStore();
