<script>
  import { profile, addExcludedIngredient, removeExcludedIngredient, setNutritionFocus } from "../stores/profileStore.js";
  import Pill from "../components/Pill.svelte";
  import sellie from "../assets/sellie_kissing_bg.webp";

  // Liste der verfügbaren Zutaten
  const ingredients = [
    "Pilze",
    "Tofu",
    "Sellerie",
    "Kichererbsen",
    "Blumenkohl",
    "Kohl",
    "Seitan",
    "Linsen"
  ];

  // Ernährungs-Fokus Optionen
  const nutritionOptions = [
    { value: "protein", label: "Energie (Protein)" },
    { value: "iron", label: "Konzentration (Eisen)" },
    { value: "fiber", label: "Lange Sättigung (Ballaststoffe)" }
  ];

  let customIngredient = "";

  function handlePillChange(ingredient, isSelected) {
    if (isSelected) {
      addExcludedIngredient(ingredient);
    } else {
      removeExcludedIngredient(ingredient);
    }
  }

  function isPillSelected(ingredient) {
    return $profile.excludedIngredients.includes(ingredient);
  }

  function addCustomIngredient() {
    if (customIngredient.trim()) {
      addExcludedIngredient(customIngredient.trim());
      customIngredient = "";
    }
  }

  function handleKeypress(e) {
    if (e.key === "Enter") {
      addCustomIngredient();
    }
  }

  function selectNutritionFocus(focus) {
    if ($profile.nutritionFocus === focus) {
      setNutritionFocus(null);
    } else {
      setNutritionFocus(focus);
    }
  }
</script>

<div class="profile-page">
  <div class="profile-header">
    <img src={sellie} alt="Sellie waving" class="sellie-image" />
    <h1>{$profile.name}</h1>
  </div>
  
  <div class="beige-wrapper">
    <div class="beige-content">
      <div class="card">
      <div class="card-header">
        <h2>Was magst du nicht?</h2>
        <p class="card-subtitle">Wähle deine Zutaten aus, die im Rezept ausgeschlossen werden sollen</p>
      </div>
      
      <div class="pills-container">
        {#each ingredients as ingredient (ingredient)}
          <Pill 
            label={ingredient}
            isSelected={isPillSelected(ingredient)}
            on:toggle={(e) => {
              handlePillChange(ingredient, e.detail.selected);
            }}
          />
        {/each}
        {#each $profile.excludedIngredients as excluded (excluded)}
          {#if !ingredients.includes(excluded)}
            <Pill 
              label={excluded}
              isSelected={true}
              on:toggle={(e) => {
                if (!e.detail.selected) {
                  removeExcludedIngredient(excluded);
                }
              }}
            />
          {/if}
        {/each}
      </div>

      <div class="custom-input-group">
        <input
          type="text"
          placeholder="Sojahack, Rettich"
          bind:value={customIngredient}
          on:keydown={handleKeypress}
        />
        {#if customIngredient.trim()}
          <button class="add-btn" on:click={addCustomIngredient} title="Hinzufügen">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          </button>
        {/if}
      </div>
    </div>

    <!-- Nutrition Focus Card -->
    <div class="card">
      <div class="card-header">
        <h2>Was ist dir wichtig?</h2>
        <p class="card-subtitle">Wähle deinen Fokus für die vegetarischen Alternativen</p>
      </div>
      
      <div class="nutrition-options">
        {#each nutritionOptions as option (option.value)}
          <div class="nutrition-pill-wrapper">
            <Pill 
              label={option.label}
              isSelected={$profile.nutritionFocus === option.value}
              on:toggle={() => selectNutritionFocus(option.value)}
            />
          </div>
        {/each}
      </div>
    </div>
  </div>
</div>
</div>

<style>
  .profile-page {
    width: 100%;
    display: flex;
    flex-direction: column;
    padding-top: 10px;
  }

  h1 {
    font-size: 2rem;
    margin-bottom: 20px;
    color: var(--color-black);
    font-weight: 700;
    margin: 0;
    word-break: break-word;
    overflow-wrap: break-word;
    flex: 1;
    min-width: 0;
    text-align: left;
  }

  .profile-header {
    display: flex;
    align-items: flex-end;
    gap: 0;
    margin: 20px auto 20px auto;
    max-width: 600px;
    width: 100%;
    padding: 0 20px;
    box-sizing: border-box;
  }

  .sellie-image {
    width: 112px;
    height: 112px;
    object-fit: contain;
    flex-shrink: 0;
    image-rendering: smooth;
    margin-bottom: -20px;
  }

  .beige-wrapper {
    width: 100vw;
    margin-left: calc(50% - 50vw);
    background: #F0EBE0;
    padding: 30px 20px 80px 20px;
    margin-top: 0;
    margin-bottom: 0;
    display: flex;
    justify-content: center;
    box-sizing: border-box;
    border-radius: 25px 25px 0 0;
    min-height: 100vh;
    padding-bottom: 80px;
  }

  .beige-content {
    max-width: 600px;
    width: 100%;
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .card {
    width: 100%;
    background: var(--color-white);
    border-radius: 20px;
    padding: 24px;
    box-shadow: none;
    box-sizing: border-box;
    overflow: hidden;
  }

  .card-header {
    margin-bottom: 40px;
    text-align: left;
  }

  .card-header h2 {
    font-size: 1.25rem;
    color: var(--color-black);
    font-weight: 500;
    margin: 0 0 8px 0;
  }

  .card-subtitle {
    font-size: 0.85rem;
    color: var(--color-medium-grey);
    line-height: 1.4;
    margin: 0;
    font-weight: 300;
  }

  .pills-container {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    justify-content: flex-start;
    margin-bottom: 20px;
  }

  .custom-input-group {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    margin-top: 32px;
  }

  input {
    width: 100%;
    padding: 12px 16px;
    padding-right: 50px;
    border: 2px solid transparent;
    border-radius: 50px;
    background-color: var(--color-light-grey);
    font-size: 14px;
    color: var(--color-black);
    box-sizing: border-box;
    transition: border-color 0.2s;
    font-weight: 300;
  }

  input:focus {
    outline: none;
    border-color: var(--color-green);
    border-width: 2px;
  }

  input::placeholder {
    color: var(--color-medium-grey);
  }

  .add-btn {
    position: absolute;
    right: 10px;
    top: 50%;
    transform: translateY(-50%);
    background: none;
    border: none;
    padding: 8px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10;
    color: var(--color-dark-grey);
  }

  .add-btn:hover {
    opacity: 0.7;
  }

  .add-btn svg {
    width: 18px;
    height: 18px;
  }

  .nutrition-options {
    display: flex;
    flex-direction: column;
    gap: 12px;
    width: 100%;
  }

  .nutrition-pill-wrapper {
    width: 100%;
  }

  .nutrition-pill-wrapper :global(.pill) {
    width: 100%;
    justify-content: center;
  }
</style>
