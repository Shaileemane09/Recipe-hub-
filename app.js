// ============================================
// Recipe Book Application
// ============================================

class RecipeBook {
  constructor() {
    this.recipes = [];
    this.currentFilter = "all";
    this.editingRecipeId = null;
    this.db = null;

    // Initialize the app
    this.init();
  }

  init() {
    // Initialize Firebase
    this.initFirebase();

    // Load recipes
    this.loadRecipes();

    // Setup event listeners
    this.setupEventListeners();
  }

  // ============================================
  // Firebase Initialization
  // ============================================
  initFirebase() {
    if (typeof firebase !== "undefined" && window.firebaseConfig) {
      try {
        firebase.initializeApp(window.firebaseConfig);
        this.db = firebase.firestore();
        console.log("Firebase initialized successfully");
      } catch (error) {
        console.warn(
          "Firebase initialization failed, falling back to localStorage:",
          error,
        );
        this.db = null;
      }
    } else {
      console.warn("Firebase not configured, using localStorage");
      this.db = null;
    }
  }

  // ============================================
  // Data Management
  // ============================================
  async loadRecipes() {
    try {
      if (this.db) {
        // Load from Firebase
        const snapshot = await this.db
          .collection("recipes")
          .orderBy("createdAt", "desc")
          .get();
        this.recipes = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
      } else {
        // Load from localStorage
        const stored = localStorage.getItem("recipes");
        this.recipes = stored ? JSON.parse(stored) : [];
      }

      this.displayRecipes();
    } catch (error) {
      console.error("Error loading recipes:", error);
      this.showToast("Error loading recipes");
      // Fallback to localStorage
      const stored = localStorage.getItem("recipes");
      this.recipes = stored ? JSON.parse(stored) : [];
      this.displayRecipes();
    }
  }

  async saveRecipe(recipe) {
    try {
      if (this.db) {
        // Save to Firebase
        if (recipe.id) {
          // Update existing
          await this.db
            .collection("recipes")
            .doc(recipe.id)
            .update({
              ...recipe,
              updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            });
        } else {
          // Create new
          const docRef = await this.db.collection("recipes").add({
            ...recipe,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          });
          recipe.id = docRef.id;
        }
      } else {
        // Save to localStorage
        if (!recipe.id) {
          recipe.id = Date.now().toString();
          recipe.createdAt = new Date().toISOString();
        }
        recipe.updatedAt = new Date().toISOString();

        const index = this.recipes.findIndex((r) => r.id === recipe.id);
        if (index !== -1) {
          this.recipes[index] = recipe;
        } else {
          this.recipes.unshift(recipe);
        }

        localStorage.setItem("recipes", JSON.stringify(this.recipes));
      }

      await this.loadRecipes();
      return true;
    } catch (error) {
      console.error("Error saving recipe:", error);
      this.showToast("Error saving recipe");
      return false;
    }
  }

  async deleteRecipe(id) {
    try {
      if (this.db) {
        // Delete from Firebase
        await this.db.collection("recipes").doc(id).delete();
      } else {
        // Delete from localStorage
        this.recipes = this.recipes.filter((r) => r.id !== id);
        localStorage.setItem("recipes", JSON.stringify(this.recipes));
      }

      await this.loadRecipes();
      return true;
    } catch (error) {
      console.error("Error deleting recipe:", error);
      this.showToast("Error deleting recipe");
      return false;
    }
  }

  // ============================================
  // Event Listeners
  // ============================================
  setupEventListeners() {
    // Add Recipe Button
    document.getElementById("addRecipeBtn").addEventListener("click", () => {
      this.openAddRecipeModal();
    });

    // Close Modal Buttons
    document.getElementById("closeModal").addEventListener("click", () => {
      this.closeModal("recipeModal");
    });

    document
      .getElementById("closeDetailModal")
      .addEventListener("click", () => {
        this.closeModal("detailModal");
      });

    // Cancel Button
    document.getElementById("cancelBtn").addEventListener("click", () => {
      this.closeModal("recipeModal");
    });

    // Recipe Form Submit
    document.getElementById("recipeForm").addEventListener("submit", (e) => {
      e.preventDefault();
      this.handleFormSubmit();
    });

    // Search Input
    const searchInput = document.getElementById("searchInput");
    searchInput.addEventListener("input", (e) => {
      this.handleSearch(e.target.value);
    });

    // Clear Search Button
    document.getElementById("clearSearch").addEventListener("click", () => {
      searchInput.value = "";
      this.handleSearch("");
    });

    // Filter Buttons
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        this.handleFilter(e.target.dataset.filter);
      });
    });

    // Image URL Preview
    document.getElementById("imageUrl").addEventListener("input", (e) => {
      this.previewImage(e.target.value);
    });

    // Close modals on outside click
    window.addEventListener("click", (e) => {
      if (e.target.classList.contains("modal")) {
        this.closeModal(e.target.id);
      }
    });

    // Close modals on escape key
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        this.closeModal("recipeModal");
        this.closeModal("detailModal");
      }
    });
  }

  // ============================================
  // Display Functions
  // ============================================
  displayRecipes() {
    const grid = document.getElementById("recipeGrid");
    const emptyState = document.getElementById("emptyState");
    const noResults = document.getElementById("noResults");

    // Get filtered recipes
    let filteredRecipes = this.recipes;

    // Apply category filter
    if (this.currentFilter !== "all") {
      filteredRecipes = filteredRecipes.filter(
        (r) => r.category === this.currentFilter,
      );
    }

    // Hide all states
    grid.style.display = "grid";
    emptyState.style.display = "none";
    noResults.style.display = "none";

    // Show appropriate state
    if (this.recipes.length === 0) {
      grid.style.display = "none";
      emptyState.style.display = "block";
      return;
    }

    if (filteredRecipes.length === 0) {
      grid.style.display = "none";
      noResults.style.display = "block";
      return;
    }

    // Display recipes
    grid.innerHTML = filteredRecipes
      .map((recipe) => this.createRecipeCard(recipe))
      .join("");

    // Add event listeners to cards
    this.attachCardEventListeners();
  }

  createRecipeCard(recipe) {
    const totalTime = parseInt(recipe.prepTime) + parseInt(recipe.cookTime);

    return `
            <div class="recipe-card" data-id="${recipe.id}">
                <img src="${recipe.imageUrl}" alt="${recipe.name}" class="recipe-image" onerror="this.src='https://via.placeholder.com/400x250/ff6b6b/ffffff?text=Recipe+Image'">
                <div class="recipe-content">
                    <span class="recipe-category">${recipe.category}</span>
                    <h3 class="recipe-title">${recipe.name}</h3>
                    <div class="recipe-meta">
                        <span><i class="fas fa-clock"></i> ${totalTime} min</span>
                        <span><i class="fas fa-users"></i> ${recipe.servings} servings</span>
                    </div>
                    <div class="recipe-actions">
                        <button class="action-btn edit-btn" onclick="recipeBook.editRecipe('${recipe.id}'); event.stopPropagation();">
                            <i class="fas fa-edit"></i> Edit
                        </button>
                        <button class="action-btn delete-btn" onclick="recipeBook.confirmDelete('${recipe.id}'); event.stopPropagation();">
                            <i class="fas fa-trash"></i> Delete
                        </button>
                    </div>
                </div>
            </div>
        `;
  }

  attachCardEventListeners() {
    document.querySelectorAll(".recipe-card").forEach((card) => {
      card.addEventListener("click", (e) => {
        if (!e.target.closest(".recipe-actions")) {
          this.viewRecipeDetails(card.dataset.id);
        }
      });
    });
  }

  // ============================================
  // Modal Functions
  // ============================================
  openAddRecipeModal() {
    this.editingRecipeId = null;
    document.getElementById("modalTitle").innerHTML =
      '<i class="fas fa-plus"></i> Add New Recipe';
    document.getElementById("recipeForm").reset();
    document.getElementById("imagePreview").style.display = "none";
    this.openModal("recipeModal");
  }

  openModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.add("show");
    document.body.style.overflow = "hidden";
  }

  closeModal(modalId) {
    const modal = document.getElementById(modalId);
    modal.classList.remove("show");
    document.body.style.overflow = "auto";
  }

  // ============================================
  // Form Handling
  // ============================================
  async handleFormSubmit() {
    const recipe = {
      name: document.getElementById("recipeName").value.trim(),
      category: document.getElementById("recipeCategory").value,
      prepTime: document.getElementById("prepTime").value,
      cookTime: document.getElementById("cookTime").value,
      servings: document.getElementById("servings").value,
      ingredients: document
        .getElementById("ingredients")
        .value.trim()
        .split("\n")
        .filter((i) => i.trim()),
      instructions: document
        .getElementById("instructions")
        .value.trim()
        .split("\n")
        .filter((i) => i.trim()),
      imageUrl: document.getElementById("imageUrl").value.trim(),
    };

    // Validation
    if (!this.validateRecipe(recipe)) {
      return;
    }

    // Add ID if editing
    if (this.editingRecipeId) {
      recipe.id = this.editingRecipeId;
    }

    // Save recipe
    const success = await this.saveRecipe(recipe);

    if (success) {
      this.closeModal("recipeModal");
      this.showToast(
        this.editingRecipeId
          ? "Recipe updated successfully!"
          : "Recipe added successfully!",
      );
      this.editingRecipeId = null;
    }
  }

  validateRecipe(recipe) {
    if (!recipe.name || recipe.name.length < 3) {
      this.showToast("Recipe name must be at least 3 characters");
      return false;
    }

    if (!recipe.category) {
      this.showToast("Please select a category");
      return false;
    }

    if (recipe.ingredients.length === 0) {
      this.showToast("Please add at least one ingredient");
      return false;
    }

    if (recipe.instructions.length === 0) {
      this.showToast("Please add at least one instruction step");
      return false;
    }

    if (!recipe.imageUrl || !this.isValidUrl(recipe.imageUrl)) {
      this.showToast("Please provide a valid image URL");
      return false;
    }

    return true;
  }

  isValidUrl(string) {
    try {
      new URL(string);
      return true;
    } catch (_) {
      return false;
    }
  }

  previewImage(url) {
    const preview = document.getElementById("imagePreview");
    const img = document.getElementById("previewImg");

    if (url && this.isValidUrl(url)) {
      img.src = url;
      preview.style.display = "block";
    } else {
      preview.style.display = "none";
    }
  }

  // ============================================
  // Edit & Delete Functions
  // ============================================
  editRecipe(id) {
    const recipe = this.recipes.find((r) => r.id === id);
    if (!recipe) return;

    this.editingRecipeId = id;

    document.getElementById("modalTitle").innerHTML =
      '<i class="fas fa-edit"></i> Edit Recipe';
    document.getElementById("recipeName").value = recipe.name;
    document.getElementById("recipeCategory").value = recipe.category;
    document.getElementById("prepTime").value = recipe.prepTime;
    document.getElementById("cookTime").value = recipe.cookTime;
    document.getElementById("servings").value = recipe.servings;
    document.getElementById("ingredients").value =
      recipe.ingredients.join("\n");
    document.getElementById("instructions").value =
      recipe.instructions.join("\n");
    document.getElementById("imageUrl").value = recipe.imageUrl;

    this.previewImage(recipe.imageUrl);
    this.openModal("recipeModal");
  }

  confirmDelete(id) {
    const recipe = this.recipes.find((r) => r.id === id);
    if (!recipe) return;

    if (confirm(`Are you sure you want to delete "${recipe.name}"?`)) {
      this.deleteRecipe(id);
      this.showToast("Recipe deleted successfully!");
    }
  }

  // ============================================
  // Recipe Details View
  // ============================================
  viewRecipeDetails(id) {
    const recipe = this.recipes.find((r) => r.id === id);
    if (!recipe) return;

    const totalTime = parseInt(recipe.prepTime) + parseInt(recipe.cookTime);

    const detailHTML = `
            <div class="detail-header">
                <img src="${recipe.imageUrl}" alt="${recipe.name}" class="detail-image" onerror="this.src='https://via.placeholder.com/900x400/ff6b6b/ffffff?text=Recipe+Image'">
                <span class="recipe-category">${recipe.category}</span>
                <h2 class="recipe-title" style="font-size: 2.5rem; margin-top: 1rem;">${recipe.name}</h2>
                <div class="detail-meta">
                    <div class="meta-item">
                        <i class="fas fa-clock"></i>
                        <span>Prep: ${recipe.prepTime} min</span>
                    </div>
                    <div class="meta-item">
                        <i class="fas fa-fire"></i>
                        <span>Cook: ${recipe.cookTime} min</span>
                    </div>
                    <div class="meta-item">
                        <i class="fas fa-hourglass-half"></i>
                        <span>Total: ${totalTime} min</span>
                    </div>
                    <div class="meta-item">
                        <i class="fas fa-users"></i>
                        <span>${recipe.servings} servings</span>
                    </div>
                </div>
            </div>

            <div class="detail-section">
                <h3><i class="fas fa-list"></i> Ingredients</h3>
                <ul class="ingredients-list">
                    ${recipe.ingredients.map((ingredient) => `<li>${ingredient}</li>`).join("")}
                </ul>
            </div>

            <div class="detail-section">
                <h3><i class="fas fa-clipboard-list"></i> Instructions</h3>
                <ol class="instructions-list">
                    ${recipe.instructions.map((instruction) => `<li>${instruction}</li>`).join("")}
                </ol>
            </div>
        `;

    document.getElementById("detailTitle").textContent = recipe.name;
    document.getElementById("recipeDetail").innerHTML = detailHTML;
    this.openModal("detailModal");
  }

  // ============================================
  // Search & Filter Functions
  // ============================================
  handleSearch(query) {
    const clearBtn = document.getElementById("clearSearch");
    clearBtn.style.display = query ? "block" : "none";

    const grid = document.getElementById("recipeGrid");
    const noResults = document.getElementById("noResults");

    if (!query) {
      this.displayRecipes();
      return;
    }

    const searchTerm = query.toLowerCase();
    let filteredRecipes = this.recipes.filter((recipe) => {
      return (
        recipe.name.toLowerCase().includes(searchTerm) ||
        recipe.category.toLowerCase().includes(searchTerm) ||
        recipe.ingredients.some((i) => i.toLowerCase().includes(searchTerm))
      );
    });

    // Apply category filter
    if (this.currentFilter !== "all") {
      filteredRecipes = filteredRecipes.filter(
        (r) => r.category === this.currentFilter,
      );
    }

    if (filteredRecipes.length === 0) {
      grid.style.display = "none";
      noResults.style.display = "block";
    } else {
      grid.style.display = "grid";
      noResults.style.display = "none";
      grid.innerHTML = filteredRecipes
        .map((recipe) => this.createRecipeCard(recipe))
        .join("");
      this.attachCardEventListeners();
    }
  }

  handleFilter(filter) {
    this.currentFilter = filter;

    // Update active button
    document.querySelectorAll(".filter-btn").forEach((btn) => {
      btn.classList.remove("active");
      if (btn.dataset.filter === filter) {
        btn.classList.add("active");
      }
    });

    // Reset search and display
    document.getElementById("searchInput").value = "";
    document.getElementById("clearSearch").style.display = "none";
    this.displayRecipes();
  }

  // ============================================
  // Toast Notification
  // ============================================
  showToast(message) {
    const toast = document.getElementById("toast");
    const toastMessage = document.getElementById("toastMessage");

    toastMessage.textContent = message;
    toast.classList.add("show");

    setTimeout(() => {
      toast.classList.remove("show");
    }, 3000);
  }
}

// ============================================
// Initialize App
// ============================================
let recipeBook;

document.addEventListener("DOMContentLoaded", () => {
  recipeBook = new RecipeBook();
});
