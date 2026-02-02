import { writable } from "svelte/store";

const STORAGE_KEY_NAME = "veggie_vibe_profile_name";
const STORAGE_KEY_EXCLUDED = "veggie_vibe_excluded_ingredients";
const STORAGE_KEY_NUTRITION_FOCUS = "veggie_vibe_nutrition_focus";

// Helper Funktionen für localStorage
function loadName() {
    return localStorage.getItem(STORAGE_KEY_NAME) || "Guest";
}

function loadExcludedIngredients() {
    const stored = localStorage.getItem(STORAGE_KEY_EXCLUDED);
    return stored ? JSON.parse(stored) : [];
}

function loadNutritionFocus() {
    return localStorage.getItem(STORAGE_KEY_NUTRITION_FOCUS) || null;
}

// Profile mit Daten aus localStorage initialisieren
const profile = writable({
    name: loadName(),
    allergies: [],
    dietaryRestrictions: [],
    excludedIngredients: loadExcludedIngredients(),
    nutritionFocus: loadNutritionFocus(),
    preferences: {}
});

// Login State
export const isLoggedIn = writable(false);

export function setProfile(newProfile) {
    profile.set(newProfile);
}

export function updateProfile(updates) {
    profile.update(current => ({ ...current, ...updates }));
}

export function getProfile() {
    return profile;
}

export function login(name) {
    isLoggedIn.set(true);
    localStorage.setItem(STORAGE_KEY_NAME, name);
    profile.update(current => ({ ...current, name }));
}

export function addExcludedIngredient(ingredient) {
    profile.update(current => {
        if (!current.excludedIngredients.includes(ingredient)) {
            const updated = [...current.excludedIngredients, ingredient];
            localStorage.setItem(STORAGE_KEY_EXCLUDED, JSON.stringify(updated));
            return { ...current, excludedIngredients: updated };
        }
        return current;
    });
}

export function removeExcludedIngredient(ingredient) {
    profile.update(current => {
        const updated = current.excludedIngredients.filter(item => item !== ingredient);
        localStorage.setItem(STORAGE_KEY_EXCLUDED, JSON.stringify(updated));
        return { ...current, excludedIngredients: updated };
    });
}

export function setNutritionFocus(focus) {
    localStorage.setItem(STORAGE_KEY_NUTRITION_FOCUS, focus);
    profile.update(current => ({ ...current, nutritionFocus: focus }));
}

export function logout() {
    isLoggedIn.set(false);
    localStorage.removeItem(STORAGE_KEY_NAME);
    localStorage.removeItem(STORAGE_KEY_EXCLUDED);
    localStorage.removeItem(STORAGE_KEY_NUTRITION_FOCUS);
    profile.set({
        name: "Guest",
        allergies: [],
        dietaryRestrictions: [],
        excludedIngredients: [],
        nutritionFocus: null,
        preferences: {}
    });
}

export { profile };

