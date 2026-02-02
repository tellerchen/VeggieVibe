<script>
  import { onMount } from "svelte";
  import Header from "./components/Header.svelte";
  import ConvertPage from "./routes/ConvertPage.svelte";
  import RecipePage from "./routes/RecipePage.svelte";
  import ProfilePage from "./routes/ProfilePage.svelte";
  import FavoritesPage from "./routes/FavoritesPage.svelte";
  import { currentRoute, routeHistory, recipeResult, substitutionText, substitutionExplanation, variantLoadingState } from "./stores/variantsStore.js";

  onMount(() => {
    const unsubscribe = currentRoute.subscribe((route) => {
      let history = [];
      routeHistory.subscribe(h => history = h)();
      
      if (history[history.length - 1] !== route) {
        routeHistory.set([...history, route]);
      }
    });
    return unsubscribe;
  });
</script>

<Header />

<main class="page">
  {#if $currentRoute === "/convert"}
    <ConvertPage />
  {:else if $currentRoute === "/recipe"}
    <RecipePage />
  {:else if $currentRoute === "/profile"}
    <ProfilePage />
  {:else if $currentRoute === "/favorites"}
    <FavoritesPage />
  {/if}
</main>

<style>
  .page {
    width: 100%;
    display: grid;
    gap: 18px;
    align-items: start;
    justify-items: center;
    margin-top: 20px;
  }
</style>
