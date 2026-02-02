<script>
  import { allVariants, activeVariantIndex, recipeResult, substitutionText, substitutionName, substitutionExplanation, variantLoadingState } from "../stores/variantsStore.js";

  function switchVariant(variantIndex) {
    activeVariantIndex.set(variantIndex);
    
    // Update die Display-Stores mit der neuen Variante
    const variant = $allVariants[variantIndex];
    if (variant) {
      recipeResult.set(variant);
      substitutionText.set(variant.substitution || '');
      substitutionName.set(variant.substitution_name || '');
      substitutionExplanation.set(variant.substitution_explanation || '');
    }

    // Smooth scroll nach oben
    window.scrollTo({
      top: 0,
      behavior: 'smooth'
    });
  }
</script>

<div class="alternatives-section">
  <h3 class="alternatives-title">Lust auf was anderes?</h3>
  <p class="alternatives-subtitle">Wähle eine andere Basis für dein Rezept</p>
  
  <div class="variants-container">
    <button 
      class="variant-button" 
      class:active={$activeVariantIndex === 0}
      on:click={() => switchVariant(0)}
      disabled={$variantLoadingState[0]}
    >
      {$variantLoadingState[0] ? 'lädt...' : ($allVariants[0]?.substitution_name || 'Variante 1')}
    </button>
    <button 
      class="variant-button" 
      class:active={$activeVariantIndex === 1}
      on:click={() => switchVariant(1)}
      disabled={$variantLoadingState[1]}
    >
      {$variantLoadingState[1] ? 'lädt...' : ($allVariants[1]?.substitution_name || 'Variante 2')}
    </button>
    <button 
      class="variant-button" 
      class:active={$activeVariantIndex === 2}
      on:click={() => switchVariant(2)}
      disabled={$variantLoadingState[2]}
    >
      {$variantLoadingState[2] ? 'lädt...' : ($allVariants[2]?.substitution_name || 'Variante 3')}
    </button>
  </div>
</div>

<style>
  .alternatives-section {
    padding: 80px 40px 80px 40px;
  }

  .variant-button {
    background: var(--color-light-grey);
    color: var(--color-dark-grey);
    outline: none;
    border: none;
    font-weight: 300;
    padding: 12px 24px;
    font-size: 16px;
    cursor: pointer;
  }

  .variant-button.active {
    background: var(--color-orange);
    color: var(--color-white);
  }

  .variant-button:disabled {
    opacity: 0.5;
    cursor: not-allowed;
  }
</style>
