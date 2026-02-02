import { writable } from "svelte/store";

const STORAGE_KEY_FAVORITES = "veggie_vibe_favorites";

function loadFavorites() {
    const stored = localStorage.getItem(STORAGE_KEY_FAVORITES);
    return stored ? JSON.parse(stored) : [];
}

export const favorites = writable(loadFavorites());

export function addFavorite(recipe) {
    favorites.update(favs => {
        const recipeId = recipe.title; // Nutze den Titel als ID
        if (!favs.some(fav => fav.title === recipeId)) {
            const updatedFavs = [...favs, recipe];
            localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(updatedFavs));
            return updatedFavs;
        }
        return favs;
    });
}

export function removeFavorite(recipeTitle) {
    favorites.update(favs => {
        const updatedFavs = favs.filter(fav => fav.title !== recipeTitle);
        localStorage.setItem(STORAGE_KEY_FAVORITES, JSON.stringify(updatedFavs));
        return updatedFavs;
    });
}

export function isFavorite(recipeTitle) {
    let result = false;
    favorites.subscribe(favs => {
        result = favs.some(fav => fav.title === recipeTitle);
    })();
    return result;
}
