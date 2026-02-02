<script>
  import PrimaryButton from "./PrimaryButton.svelte";
  import { onMount } from 'svelte';
  import { currentRoute, allVariants, activeVariantIndex, recipeResult, substitutionText, substitutionName, substitutionExplanation, variantLoadingState } from "../stores/variantsStore.js";
  import { profile } from "../stores/profileStore.js";

  let my_message = "";
  let isLoading = false;
  let progress = 0;
  let progressTimer;

  onMount(() => {
    // Lese Route aus Hash
    const hash = window.location.hash.slice(1) || '/convert';
    currentRoute.set(hash);

    // Höre auf Hash-Änderungen
    const handleHashChange = () => {
      const newHash = window.location.hash.slice(1) || '/convert';
      currentRoute.set(newHash);
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  });

  async function sendMessage() {
    isLoading = true;
    progress = 0;
    variantLoadingState.set([true, true, true]); // Alle laden

    clearInterval(progressTimer);
    progressTimer = setInterval(() => {
      progress = Math.min(progress + 1, 20); // Nur bis 20%, der Rest kommt vom Stream
    }, 200);

    try {
      const SERVER_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';
      const response = await fetch(`${SERVER_URL}/convert/all`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          recipeUrl: my_message,
          excludedIngredients: $profile.excludedIngredients
        }),
      });

      // Zur Recipe Seite navigieren
      currentRoute.set("/recipe");
      allVariants.set([{}, {}, {}]); // Initiale leere Varianten

      // SSE EventSource für Streaming
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || ''; // Keep incomplete line

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            try {
              const event = JSON.parse(line.slice(6));
              
              if (event.type === 'variant') {
                // Neue Variante empfangen
                allVariants.update(variants => {
                  const updated = [...variants];
                  updated[event.index] = event.data;
                  return updated;
                });

                // Update loading state
                variantLoadingState.update(state => {
                  state[event.index] = false;
                  return state;
                });

                // Wenn erste Variante, zur Anzeige setzen
                if (event.index === 0) {
                  activeVariantIndex.set(0);
                  recipeResult.set(event.data);
                  substitutionText.set(event.data.substitution || '');
                  substitutionName.set(event.data.substitution_name || '');
                  substitutionExplanation.set(event.data.substitution_explanation || '');
                  progress = 50;
                }
              } else if (event.type === 'complete') {
                progress = 100;
              } else if (event.type === 'error') {
                console.error("Stream Error:", event.message);
                alert(`Fehler: ${event.message}`);
              }
            } catch (e) {
              console.error("Failed to parse event:", e);
            }
          }
        }
      }
    } catch (error) {
      console.error("Error posting to convert endpoint:", error);
      alert('Fehler bei der Verbindung zum Server');
    } finally {
      clearInterval(progressTimer);
      isLoading = false;
    }
  }
</script>

<section class="hero">
  <div class="sellie_convert" aria-hidden="true">
    <img 
      src={isLoading ? "/src/assets/sellie_eating_bg.gif" : "/src/assets/sellie_waving_bg.gif"} 
      alt="Sellie Mascot" 
    />
  </div>

  <div class="hero__content">
    <h1>Mach dein Gericht vegetarisch!</h1>

    <input
      type="text"
      placeholder="Hier den Link von deinem Rezept einfügen"
      bind:value={my_message}
    />

    <PrimaryButton 
      label={isLoading ? "konvertiere..." : "umwandeln"} 
      disabled={isLoading}
      on:click={sendMessage} 
    />
  </div>
</section>

<style>
  .hero {
    padding-top: 90px;
    margin-top: -70px;
  }

  .sellie_convert {
    margin-top: -20px;
  }

  h1 {
    text-align: left;
    font-weight: 700;
  }
</style>
