<script>
  export let label = "Button";
  export let fullWidth = false;
  export let disabled = false;
</script>

<button 
  on:click 
  {disabled}
  class:full-width={fullWidth}
>
  {label}
</button>

<style>
  button {
    padding: 12px 24px;
    background-color: var(--color-green);
    color: white;
    border: none;
    border-radius: 24px;
    font-size: 16px;
    font-weight: 300;
    cursor: pointer;
    transition: background-color 0.2s;
  }

  button:hover:not(:disabled) {
    background-color: var(--color-dark-green);
  }

  button:disabled {
    background-color: var(--color-dark-grey);
    cursor: not-allowed;
  }

  button.full-width {
    width: 100%;
  }
</style>
