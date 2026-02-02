<script>
  import { currentRoute, recipeResult, substitutionText, substitutionName, substitutionExplanation, allVariants, activeVariantIndex, variantLoadingState } from "../stores/variantsStore.js";
  import { addFavorite, removeFavorite, favorites } from "../stores/favoritesStore.js";
  import { nutritionStore } from "../stores/nutritionStore.js";
  import AlternativeRecipes from "./AlternativeRecipes.svelte";
  import NutritionComparison from "./NutritionComparison.svelte";
  import infoIcon from "../assets/info.png";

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

  function switchVariant(index) {
    activeVariantIndex.set(index);
    const variants = [];
    allVariants.subscribe(v => variants.push(...v))();
    if (variants[index]) {
      recipeResult.set(variants[index]);
      substitutionText.set(variants[index].substitution || '');
      substitutionName.set(variants[index].substitution_name || '');
      substitutionExplanation.set(variants[index].substitution_explanation || '');
    }
  }

  function isSubstitutedIngredient(ingredient) {
    if (!$substitutionName) return false;
    const ingredientText = typeof ingredient === 'string' ? ingredient : ingredient.ingredient || '';
    return ingredientText.toLowerCase().includes($substitutionName.toLowerCase());
  }

  function toggleFavorite() {
    if (isRecipeFavorite) {
      removeFavorite($recipeResult.title);
    } else {
      addFavorite($recipeResult);
    }
  }

  let isRecipeFavorite;
  $: isRecipeFavorite = $favorites.some(fav => fav.title === $recipeResult.title);

  // Cache für Original-Nährstoffe (darf sich nicht ändern!)
  let cachedOriginalNutrition = null;
  let lastRecipeTitle = null;

  // Nährstoffdaten laden, wenn sich das Rezept ändert
  $: if ($recipeResult && $recipeResult.ingredients && $recipeResult.original_ingredients) {
    loadNutritionData();
  }

  async function loadNutritionData() {
    // Extrahiere Original-Zutaten mit Mengen
    const originalIngredients = extractIngredients($recipeResult.original_ingredients || []);
    
    // Extrahiere vegetarische Zutaten mit Mengen
    const vegetarianIngredients = extractIngredients($recipeResult.ingredients || []);

    // Extrahiere Portionsanzahl aus dem Rezept (default: 4)
    const servings = $recipeResult.servings || $recipeResult.portions || 4;

    // ✨ NEU: Cache Original-Nährstoffe nur beim ersten Laden (neues Rezept)
    const currentRecipeTitle = $recipeResult.title;
    const isNewRecipe = currentRecipeTitle !== lastRecipeTitle;
    
    if (isNewRecipe) {
      cachedOriginalNutrition = null;
      lastRecipeTitle = currentRecipeTitle;
    }

    if (originalIngredients.length > 0 && vegetarianIngredients.length > 0) {
      try {
        // Wenn wir bereits Original-Nährstoffe haben (gecacht), nutze diese
        if (cachedOriginalNutrition) {
          // Berechne nur vegetarische Nährstoffe
          const SERVER_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
          const response = await fetch(`${SERVER_URL}/api/nutrition/calculate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              ingredients: vegetarianIngredients,
              servings
            })
          });
          
          if (response.ok) {
            const data = await response.json();
            // Update Store mit gecachten Original-Werten + neuen vegetarischen Werten
            nutritionStore.set({
              original: cachedOriginalNutrition,
              vegetarian: data.nutrition,
              servings: servings,
              loading: false,
              error: null
            });
          }
        } else {
          // Erstes Mal: Berechne beide und cache Original
          await nutritionStore.loadComparison(originalIngredients, vegetarianIngredients, servings);
          
          // Cache die Original-Werte
          nutritionStore.subscribe(state => {
            if (state.original && !cachedOriginalNutrition) {
              cachedOriginalNutrition = { ...state.original };
            }
          })();
        }
      } catch (error) {
        console.error('Fehler beim Laden der Nährstoffdaten:', error);
      }
    }
  }

  /**
   * Extrahiert Zutaten mit Mengen aus Rezept-Format
   * Versucht Mengen in Gramm zu parsen
   */
  function extractIngredients(ingredients) {
    // Gewürze ohne Nährwert-Impact ignorieren
    const ignoredIngredients = ['salz', 'pfeffer', 'salz und pfeffer', 'salt', 'pepper'];
    
    return ingredients.map(ing => {
      let name = '';
      let amount = 100; // Default Fallback
      
      // Fall 1: Strukturiertes Objekt mit amount und ingredient Feldern
      if (typeof ing === 'object' && ing !== null) {
        name = ing.ingredient || '';
        const amountStr = ing.amount || '';
        
        // Prüfe ob Gewürz ohne Menge
        if (!amountStr && ignoredIngredients.some(spice => name.toLowerCase().includes(spice))) {
          return null;
        }
        
        // Parse amount (kann "500 g", "150g", "1.5 kg" etc. sein)
        if (amountStr) {
          const amountMatch = String(amountStr).match(/([\d.,]+)\s*(g|kg|ml|l|gramm)?/i);
          if (amountMatch) {
            amount = parseFloat(amountMatch[1].replace(',', '.'));
            const unit = amountMatch[2] ? amountMatch[2].toLowerCase() : '';
            
            // Konvertiere zu Gramm
            if (unit === 'kg') {
              amount *= 1000;
            } else if (unit === 'l') {
              amount *= 1000;
            }
          }
        }
      } 
      // Fall 2: String-Format (z.B. "200 g Mehl")
      else if (typeof ing === 'string') {
        const text = ing;
        const match = text.match(/^([\d.,]+)\s*(g|kg|ml|l|gramm)?\s+(.+)/i);
        
        if (match) {
          amount = parseFloat(match[1].replace(',', '.'));
          const unit = match[2] ? match[2].toLowerCase() : '';
          name = match[3];

          // Konvertiere zu Gramm
          if (unit === 'kg') amount *= 1000;
          else if (unit === 'l') amount *= 1000;
        } else {
          name = text;
          
          // Prüfe ob Gewürz
          if (ignoredIngredients.some(spice => name.toLowerCase().includes(spice))) {
            return null;
          }
        }
      }

      return { name: name.trim(), amount };
    }).filter(ing => ing !== null && ing.name && ing.name.length > 0);
  }
</script>

<div class="recipe-page">
  <img src="/src/assets/sellie_presenting_bg.gif" alt="Sellie kocht" class="recipe-gif" />
  
  <div class="recipe-wrapper">
    <div class="recipe-content">
      <!-- Recipe Title -->
      {#if $recipeResult.title}
        <div class="recipe-header">
          <h1 class="recipe-title">{$recipeResult.title}</h1>
          <button class="favorite-btn" on:click={toggleFavorite} class:is-favorite={isRecipeFavorite}>
            <img src={isRecipeFavorite ? "/src/assets/heart_filled.svg" : "/src/assets/heart_outline.svg"} alt="Zu Favoriten hinzufügen" />
          </button>
        </div>
      {/if}

      <!-- Substitution Info -->
      {#if $substitutionText}
        <p class="substitution-text">{$substitutionText}</p>
      {/if}

      <!-- Substitution Explanation Box -->
      {#if $substitutionExplanation}
        <div class="explanation-box">
          <div class="explanation-header">
            <img src={infoIcon} alt="Info" class="info-icon" />
            <h3>Warum {$substitutionName}?</h3>
          </div>
          <p>{$substitutionExplanation}</p>
        </div>
      {/if}

      <!-- Recipe Info Box (Ingredients + Steps) -->
      <div class="recipe-info-box">
        <!-- Ingredients Section -->
        {#if $recipeResult.ingredients && $recipeResult.ingredients.length > 0}
          <section class="recipe-section">
            <h2>Zutaten</h2>
            <ul class="ingredients-list">
              {#each $recipeResult.ingredients as ingredient}
                {#if typeof ingredient === 'string'}
                  <li class:substituted={isSubstitutedIngredient(ingredient)}>{ingredient}</li>
                {:else}
                  <li class:substituted={isSubstitutedIngredient(ingredient)}>
                    {ingredient.amount ? ingredient.amount + ' ' : ''}{ingredient.ingredient}
                  </li>
                {/if}
              {/each}
            </ul>
          </section>
        {/if}

        <!-- Steps Section -->
        {#if $recipeResult.steps && $recipeResult.steps.length > 0}
          <section class="recipe-section">
            <h2>Zubereitung</h2>
            <ol class="steps-list">
              {#each $recipeResult.steps as step, index}
                <li><span class="step-number">{index + 1}</span>{step}</li>
              {/each}
            </ol>
          </section>
        {/if}
      </div>

      <!-- Nutrition Comparison -->
      {#if $nutritionStore.original && $nutritionStore.vegetarian}
        <NutritionComparison 
          original={$nutritionStore.original} 
          vegetarian={$nutritionStore.vegetarian}
          servings={$nutritionStore.servings}
        />
      {/if}
    </div>
  </div>

  <div class="alternatives-wrapper">
    <AlternativeRecipes />
  </div>
</div>

<style>
  .recipe-page {
    width: 100%;
    display: flex;
    flex-direction: column;
    padding-top: 10px;
  }

  .recipe-gif {
    width: 143px;
    height: auto;
    display: block;
    margin: 20px auto 0 auto;
  }

  .recipe-wrapper {
    width: 100vw;
    margin-left: calc(50% - 50vw);
    background: var(--color-green);
    padding: 30px 11px 30px 11px;
    margin-top: 0;
    display: flex;
    justify-content: center;
    box-sizing: border-box;
    border-radius: 25px;
  }

  .alternatives-wrapper {
    width: 100vw;
    margin-left: calc(50% - 50vw);
    background: var(--color-white);
    padding: 0;
    display: flex;
    justify-content: center;
    box-sizing: border-box;
  }

  .recipe-content {
    max-width: 600px;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .recipe-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    width: 100%;
    gap: 15px;
    position: relative;
  }

  .recipe-title {
    flex: 1;
    color: var(--color-white);
    font-size: 1.875rem;
    font-weight: 500;
    margin: 0;
    margin-left: 18px;
    padding-right: 50px;
    margin-top: 20px;
    line-height: 1.3;
  }

  .favorite-btn {
    position: absolute;
    top: -15px;
    right: 0;
    background: none;
    border: none;
    cursor: pointer;
    padding: 8px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.2s;
  }

  .favorite-btn:hover {
    transform: scale(1.1);
  }

  .favorite-btn img {
    width: 32px;
    height: 32px;
    opacity: 1;
    color: var(--color-white);
    filter: brightness(0) invert(1);
    transition: opacity 0.2s;
  }

  .favorite-btn.is-favorite img {
    opacity: 1;
  }

  .substitution-text {
    color: var(--color-white);
    font-size: 0.9rem;
    margin: 0;
    margin-left: 18px;
  }

  .explanation-box {
    background: var(--color-light-orange);
    border-radius: 20px;
    padding: 20px 16px;
    display: grid;
    grid-template-columns: auto 1fr;
    grid-template-rows: auto auto;
    gap: 12px 12px;
    row-gap: 6px;
  }

  .explanation-header {
    grid-column: 2;
    grid-row: 1;
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: 0;
  }

  .explanation-header h3 {
    margin: 0;
    font-size: 1rem;
    font-weight: 600;
  }

  .info-icon {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    grid-row: 1;
    grid-column: 1;
    align-self: center;
    margin-left: -16px;
  }

  .explanation-box p {
    margin: 0;
    font-size: 0.9375rem;
    font-weight: 300;
    line-height: 1.4;
    grid-column: 2;
    grid-row: 2;
    margin-left: 36px;
  }

  .recipe-info-box {
    background: var(--color-light-green);
    border-radius: 20px;
    padding: 20px 16px;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .recipe-section {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .recipe-info-box > .recipe-section:nth-child(2) {
    margin-top: 45px;
  }

  .recipe-section h2 {
    font-size: 1.1rem;
    font-weight: 600;
    margin: 0;
    margin-left: 8px;
    color: var(--color-black);
  }

  .ingredients-list,
  .steps-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .ingredients-list li,
  .steps-list li {
    color: var(--color-black);
    font-size: 0.9375rem;
    font-weight: 300;
    line-height: 1.4;
  }

  .steps-list li {
    hyphens: auto;
    word-break: break-word;
    overflow-wrap: break-word;
  }

  .ingredients-list li {
    padding-bottom: 8px;
    border-bottom: 1px solid rgba(0, 0, 0, 0.15);
  }

  .ingredients-list li:last-child {
    border-bottom: none;
  }

  .ingredients-list li.substituted {
    text-decoration: none;
    font-weight: 600;
    color: var(--color-green);
  }

  .step-number {
    font-weight: 600;
    margin-right: 8px;
  }
</style>
