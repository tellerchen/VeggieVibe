<script>
  import { createEventDispatcher } from "svelte";
  import checkmark from "../assets/check.svg";

  const dispatch = createEventDispatcher();

  export let label = "";
  export let isSelected = false;

  function handleClick() {
    dispatch("toggle", { selected: !isSelected });
  }
</script>

<button 
  class="pill"
  class:selected={isSelected}
  on:click={handleClick}
>
  <span class="label">{label}</span>
</button>

<style>
  .pill {
    height: 40px;
    padding: 0 24px;
    border: 1px solid var(--color-orange);
    border-radius: 20px;
    background-color: transparent;
    color: var(--color-orange);
    font-size: 0.875rem;
    font-weight: 400;
    cursor: pointer;
    transition: all 0.2s ease;
    white-space: nowrap;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .pill.selected {
    background-color: var(--color-orange);
    color: var(--color-white);
    border: 1px solid var(--color-orange);
  }

  .pill:hover {
    border-color: var(--color-orange);
  }

  .pill.selected:hover {
    opacity: 0.8;
  }

  .label {
    text-align: center;
  }
</style>
