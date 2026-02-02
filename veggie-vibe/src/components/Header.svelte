<script>
  import { profile, isLoggedIn } from "../stores/profileStore.js";
  import { currentRoute, routeHistory, recipeResult, substitutionText, substitutionName, substitutionExplanation, variantLoadingState } from "../stores/variantsStore.js";
  import { favorites } from "../stores/favoritesStore.js";
  import LoginModal from "./LoginModal.svelte";

  let loginModal;

  function handleProfileClick() {
    if (!$isLoggedIn) {
      loginModal.openModal();
    } else {
      currentRoute.set("/profile");
    }
  }

  function handleLogoClick() {
    currentRoute.set("/convert");
  }

  function handleFavoritesClick() {
    currentRoute.set("/favorites");
  }

  function goBack() {
    let history = [];
    routeHistory.subscribe(h => history = h)();
    
    if (history.length > 1) {
      const newHistory = history.slice(0, -1);
      const previousRoute = newHistory[newHistory.length - 1];
      
      routeHistory.set(newHistory);
      currentRoute.set(previousRoute);
      
      if (previousRoute !== "/recipe") {
        recipeResult.set({});
        substitutionText.set("");
        substitutionName.set("");
        substitutionExplanation.set("");
        variantLoadingState.set([true, true, true]);
      }
    }
  }
</script>

<header class="header">
  <div class="left-section">
    {#if $currentRoute !== "/convert"}
      <button class="back-arrow" on:click={goBack}>
        <img src="/src/assets/arrow_left.svg" alt="Zurück" />
      </button>
    {/if}
  </div>
  <div class="center-section">
    <div class="logo-container">
      <img src="/src/assets/logo_stroke.svg" alt="VeggieVibe Logo" class="logo" on:click={handleLogoClick} />
    </div>
  </div>
  <div class="right-section">
    <div class="right-icons">
      <div class="favorites-icon" class:active={$currentRoute === "/favorites"} on:click={handleFavoritesClick}>
        <img src={$currentRoute === "/favorites" ? "/src/assets/heart_filled.svg" : "/src/assets/heart_outline.svg"} alt="Favoriten" />
      </div>
      <div class="profile-icon" class:active={$currentRoute === "/profile"} on:click={handleProfileClick}>
        <img src={$currentRoute === "/profile" ? "/src/assets/profile_filled.svg" : "/src/assets/profile_outline.svg"} alt="Profil" />
      </div>
    </div>
  </div>
</header>

<LoginModal bind:this={loginModal} />

<style>
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    padding: 10px 20px;
    box-sizing: border-box;
    background-color: white;
    z-index: 100;
    transform: translateY(40px);
  }

  .left-section {
    flex: 1;
    display: flex;
    align-items: center;
  }

  .center-section {
    flex: 1;
    display: flex;
    justify-content: center;
    align-items: center;
  }

  .right-section {
    flex: 1;
    display: flex;
    justify-content: flex-end;
    align-items: center;
  }

  .logo-container {
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10;
  }

  .right-icons {
    display: flex;
    align-items: center;
    gap: 0;
    position: relative;
    z-index: 10;
  }

  .profile-icon {
    cursor: pointer;
    padding: 8px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-left: -8px;
  }

  .profile-icon img {
    width: 32px;
    height: 32px;
    transition: transform 0.3s ease;
  }

  .profile-icon:hover img,
  .profile-icon.active:hover img {
    transform: scale(1.1);
  }

  .favorites-icon {
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 8px;
    border-radius: 50%;
  }

  .favorites-icon img {
    width: 32px;
    height: 32px;
    transition: transform 0.3s ease;
  }

  .favorites-icon:hover img,
  .favorites-icon.active:hover img {
    transform: scale(1.1);
  }

  .logo {
    cursor: pointer;
  }

  .back-arrow {
    background: none;
    border: none;
    cursor: pointer;
    padding: 8px;
    vertical-align: middle;
    display: flex;
    align-items: center;
    justify-content: center;
    transform: translateY(-10px);
  }

  .back-arrow img {
    width: 40px;
    height: 40px;
    transition: transform 0.3s ease;
  }

  .back-arrow:hover img {
    transform: scale(1.2) rotate(-5deg);
  }

  @media (min-width: 768px) {
    .header {
      transform: translateY(10px);
    }
  }
</style>
