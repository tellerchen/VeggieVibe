<script>
  /**
   * @typedef {Object} NutritionData
   * @property {number} protein
   * @property {number} iron
   * @property {number} fiber
   */

  /** @type {NutritionData | null} */
  export let original = null;
  
  /** @type {NutritionData | null} */
  export let vegetarian = null;
  
  /** @type {number} */
  export let servings = 1; // Anzahl der Portionen (optional)

  // Maximalwerte für 100%
  const MAX_VALUES = {
    protein: 55,    // g
    iron: 14,       // mg
    fiber: 30       // g
  };

  /**
   * Berechnet Prozent für Balkenbreite
   */
  function getPercentage(value, nutrient) {
    const percentage = (value / MAX_VALUES[nutrient]) * 100;
    return Math.min(percentage, 100); // Cap bei 100%
  }

  /**
   * Formatiert Nährwert mit Einheit
   */
  function formatValue(value, nutrient) {
    if (value === null || value === undefined) return '-- g';
    const unit = nutrient === 'iron' ? 'mg' : 'g';
    return `${value.toFixed(1)} ${unit}`;
  }
</script>

<div class="nutrition-comparison">
  <h2>Nährstoffe Vergleich</h2>
  <p class="subtitle">
    Durchschnittliche Richtwerte<br>
    <span class="subtitle-highlight">pro Tag{servings > 1 ? ` | pro Portion (${servings} Portionen)` : ''}</span>
  </p>

  {#if !original || !vegetarian}
    <div class="loading">
      <p>Nährstoffdaten werden geladen...</p>
    </div>
  {:else}
    <!-- Protein -->
    <div class="nutrient-block">
      <h3>Protein</h3>
      
      <div class="nutrient-row">
        <div class="row-header">
          <span class="label">Vegetarisch</span>
          <span class="value value--protein">{formatValue(vegetarian.protein, 'protein')}</span>
        </div>
        <div class="bar-container">
          <div 
            class="bar bar--protein" 
            style="width: {getPercentage(vegetarian.protein, 'protein')}%;"
          ></div>
        </div>
      </div>

      <div class="nutrient-row original">
        <div class="row-header">
          <span class="label">Originalrezept</span>
          <span class="value value--protein-light">{formatValue(original.protein, 'protein')}</span>
        </div>
        <div class="bar-container">
          <div 
            class="bar bar--protein-light" 
            style="width: {getPercentage(original.protein, 'protein')}%;"
          ></div>
        </div>
      </div>
    </div>

    <!-- Eisen -->
    <div class="nutrient-block">
      <h3>Eisen</h3>
      
      <div class="nutrient-row">
        <div class="row-header">
          <span class="label">Vegetarisch</span>
          <span class="value value--iron">{formatValue(vegetarian.iron, 'iron')}</span>
        </div>
        <div class="bar-container">
          <div 
            class="bar bar--iron" 
            style="width: {getPercentage(vegetarian.iron, 'iron')}%;"
          ></div>
        </div>
      </div>

      <div class="nutrient-row original">
        <div class="row-header">
          <span class="label">Originalrezept</span>
          <span class="value value--iron-light">{formatValue(original.iron, 'iron')}</span>
        </div>
        <div class="bar-container">
          <div 
            class="bar bar--iron-light" 
            style="width: {getPercentage(original.iron, 'iron')}%;"
          ></div>
        </div>
      </div>
    </div>

    <!-- Ballaststoffe -->
    <div class="nutrient-block">
      <h3>Ballaststoffe</h3>
      
      <div class="nutrient-row">
        <div class="row-header">
          <span class="label">Vegetarisch</span>
          <span class="value value--fiber">{formatValue(vegetarian.fiber, 'fiber')}</span>
        </div>
        <div class="bar-container">
          <div 
            class="bar bar--fiber" 
            style="width: {getPercentage(vegetarian.fiber, 'fiber')}%;"
          ></div>
        </div>
      </div>

      <div class="nutrient-row original">
        <div class="row-header">
          <span class="label">Originalrezept</span>
          <span class="value value--fiber-light">{formatValue(original.fiber, 'fiber')}</span>
        </div>
        <div class="bar-container">
          <div 
            class="bar bar--fiber-light" 
            style="width: {getPercentage(original.fiber, 'fiber')}%;"
          ></div>
        </div>
      </div>
    </div>
  {/if}
</div>

<style>
  .nutrition-comparison {
    background: var(--color-light-green);
    border-radius: 20px;
    padding: 20px 16px;
    margin: 20px 0 0 0;
  }

  h2 {
    font-size: 1.1rem;
    font-weight: 600;
    margin: 0 0 12px 8px;
    color: var(--color-black);
  }

  .subtitle {
    font-size: 0.875rem;
    color: var(--color-black);
    margin: 0 0 24px 8px;
    line-height: 1.4;
    font-weight: 300;
  }

  .subtitle-highlight {
    font-weight: 300;
  }

  .loading {
    text-align: center;
    padding: 40px 0;
    color: #666;
  }

  .nutrient-block {
    margin-bottom: 48px;
    padding: 0 8px;
  }

  .nutrient-block:last-child {
    margin-bottom: 0;
  }

  .nutrient-block h3 {
    font-size: 1rem;
    font-weight: 500;
    margin: 0 0 12px 0;
    color: var(--color-black);
  }

  .nutrient-row {
    margin-bottom: 12px;
  }

  .row-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 6px;
  }

  .label {
    font-size: 0.75rem;
    font-weight: 300;
    color: var(--color-black);
  }

  .nutrient-row:not(.original) .label {
    font-weight: 500;
  }

  .nutrient-row.original .label {
    color: #999;
  }

  .value {
    font-size: 0.75rem;
    font-weight: 300;
  }

  .bar-container {
    width: 100%;
    height: 8px;
    background: #CECECE;
    border-radius: 4px;
    overflow: hidden;
    position: relative;
  }

  .bar {
    height: 100%;
    border-radius: 4px;
    transition: width 0.6s ease-out;
  }

  /* Nährstoff-spezifische Farben */
  .value--protein { color: var(--color-protein); }
  .value--protein-light { color: var(--color-protein-light); }
  .value--iron { color: var(--color-iron); }
  .value--iron-light { color: var(--color-iron-light); }
  .value--fiber { color: var(--color-fiber); }
  .value--fiber-light { color: var(--color-fiber-light); }

  .bar--protein { background-color: var(--color-protein); }
  .bar--protein-light { background-color: var(--color-protein-light); }
  .bar--iron { background-color: var(--color-iron); }
  .bar--iron-light { background-color: var(--color-iron-light); }
  .bar--fiber { background-color: var(--color-fiber); }
  .bar--fiber-light { background-color: var(--color-fiber-light); }
</style>
