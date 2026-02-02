<script>
  import { favorites, removeFavorite } from "../stores/favoritesStore.js";
  import { currentRoute, recipeResult, substitutionText, substitutionName, substitutionExplanation, variantLoadingState } from "../stores/variantsStore.js";
  import cross from "../assets/cross.svg";

  function handleRecipeClick(recipe) {
    recipeResult.set(recipe);
    substitutionText.set(recipe.substitution || '');
    substitutionName.set(recipe.substitution_name || '');
    substitutionExplanation.set(recipe.substitution_explanation || '');
    variantLoadingState.set([false, false, false]);
    currentRoute.set("/recipe");
  }

  function handleRemoveFavorite(e, recipeTitle) {
    e.stopPropagation();
    removeFavorite(recipeTitle);
  }
</script>

<section class="favorites-page">
  <div class="favorites-container">
    <h1>Meine Merkliste</h1>
    
    {#if $favorites && $favorites.length > 0}
      <div class="favorites-grid">
        {#each $favorites as recipe (recipe.title)}
          <div 
            class="recipe-card" 
            role="button"
            tabindex="0"
            on:click={() => handleRecipeClick(recipe)}
            on:keydown={(e) => e.key === 'Enter' && handleRecipeClick(recipe)}
          >
            <div class="recipe-card-header">
              <h2 class="recipe-card-title">{recipe.title}</h2>
              <button 
                class="remove-btn" 
                on:click={(e) => handleRemoveFavorite(e, recipe.title)}
                title="Aus Merkliste entfernen"
              >
                <img src={cross} alt="Entfernen" class="cross-icon" />
              </button>
            </div>
            {#if recipe.ingredients && recipe.ingredients.length > 0}
              <p class="recipe-ingredients">
                {recipe.ingredients.slice(0, 3).map(ing => typeof ing === 'string' ? ing : ing.ingredient).join(', ')}
                {#if recipe.ingredients.length > 3}
                  ...
                {/if}
              </p>
            {/if}
          </div>
        {/each}
      </div>
    {:else}
      <div class="empty-state">
        <p>Du hast noch keine Rezepte gespeichert.</p>
        <p class="hint">Füge Rezepte zu deiner Merkliste hinzu, um sie später zu finden!</p>
      </div>
    {/if}
  </div>
</section>

<style>
  .favorites-page {
    width: 100%;
    display: flex;
    justify-content: center;
    padding: 20px 11px 20px 11px;
    box-sizing: border-box;
    align-items: flex-start;
    margin-top: 43px;
  }

  .favorites-container {
    max-width: 600px;
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    box-sizing: border-box;
    gap: 30px;
  }

  h1 {
    font-size: 2rem;
    margin-bottom: 20px;
    color: var(--color-black);
    font-weight: 700;
    text-align: left;
  }

  .favorites-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 12px;
    width: 100%;
  }

  .recipe-card {
    width: 100%;
    background: var(--color-green);
    border-radius: 20px;
    padding: 20px;
    cursor: pointer;
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
    transition: transform 0.2s, box-shadow 0.2s;
    border: 2px solid transparent;
    position: relative;
    box-sizing: border-box;
  }

  .recipe-card:hover {
    transform: scale(0.98);
    box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08);
  }

  .recipe-card-header {
    margin-bottom: 12px;
  }

  .recipe-card-title {
    font-size: 1.25rem;
    color: var(--color-white);
    margin: 0 0 8px 0;
    text-align: left;
    font-weight: 500;
  }

  .remove-btn {
    position: absolute;
    top: 12px;
    right: 12px;
    background: none;
    border: none;
    color: var(--color-white);
    width: 18px;
    height: 18px;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: opacity 0.2s;
    cursor: pointer;
    padding: 0;
    opacity: 0.6;
  }

  .remove-btn:hover {
    opacity: 1;
  }

  .cross-icon {
    width: 100%;
    height: 100%;
  }

  .recipe-ingredients {
    color: var(--color-white);
    line-height: 1.4;
    font-size: 0.85rem;
    font-weight: 300;
    text-align: left;
    margin: 0;
  }

  .empty-state {
    color: var(--color-medium-grey);
  }

  .empty-state p {
    margin: 10px 0;
    font-size: 1.1rem;
  }

  .hint {
    color: var(--color-medium-grey);
  }
</style>
