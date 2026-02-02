<script>
  import PrimaryButton from "./PrimaryButton.svelte";
  import { login } from "../stores/profileStore.js";
  import { currentRoute } from "../stores/variantsStore.js";

  let username = "";
  let password = "";
  let showModal = false;

  export function openModal() {
    showModal = true;
  }

  function closeModal() {
    showModal = false;
    username = "";
    password = "";
  }

  function handleLogin() {
    if (username.trim()) {
      login(username);
      currentRoute.set("/profile");
      closeModal();
    }
  }

  function handleKeypress(e) {
    if (e.key === "Enter") {
      handleLogin();
    }
  }
</script>

{#if showModal}
  <div class="modal-overlay" on:click={closeModal}>
    <div class="modal" on:click|stopPropagation>
      <button class="close-btn" on:click={closeModal}>×</button>
      
      <div class="modal-content">
        <h2>Hallöchen!</h2>
        <p>Bitte melde dich an, um fortzufahren</p>
        
        <div class="form-group">
          <input
            type="text"
            placeholder="Benutzername"
            bind:value={username}
            on:keypress={handleKeypress}
          />
        </div>
        
        <div class="form-group">
          <input
            type="password"
            placeholder="Passwort"
            bind:value={password}
            on:keypress={handleKeypress}
          />
        </div>
        
        <PrimaryButton label="Anmelden" fullWidth on:click={handleLogin} />
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-overlay {
    position: fixed;
    top: 0;
    left: 0;
    right: 0;
    bottom: 0;
    background-color: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
  }

  .modal {
    background: white;
    border-radius: 16px;
    padding: 30px;
    max-width: 400px;
    width: calc(100% - 40px);
    margin: 0 20px;
    box-shadow: 0 10px 40px rgba(0, 0, 0, 0.2);
    position: relative;
  }

  @media (min-width: 768px) {
    .modal {
      width: 85%;
      margin: 0 auto;
    }
  }

  .close-btn {
    position: absolute;
    top: 10px;
    right: 15px;
    background: none;
    border: none;
    font-size: 28px;
    font-weight: 300;
    color: var(--color-medium-grey);
    padding: 0;
    width: auto;
    height: auto;
    display: block;
    cursor: pointer;
  }

  .close-btn:hover {
    color: var(--color-black);
  }

  .modal-content {
    text-align: center;
  }

  h2 {
    margin: 0 0 4px 0;
    padding-left: 10px;
    font-size: 24px;
    color: var(--color-black);
    text-align: left;
  }

  p {
    margin: 0 0 28px 0;
    padding-left: 10px;
    color: var(--color-medium-grey);
    font-size: 14px;
    font-weight: 300;
    text-align: left;
  }

  .form-group {
    margin-bottom: 10px;
  }

  .form-group:last-of-type {
    margin-bottom: 24px;
  }

  input {
    width: 100%;
    padding: 12px 16px;
    border: 2px solid transparent;
    border-radius: 50px;
    background-color: var(--color-light-grey);
    font-size: 14px;
    color: var(--color-black);
    box-sizing: border-box;
    transition: border-color 0.2s;
  }

  input:focus {
    outline: none;
    border-color: var(--color-green);
  }

  input::placeholder {
    color: var(--color-medium-grey);
  }
</style>
