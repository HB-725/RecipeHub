// Shared utility functions for recipe management
class RecipeManager {
    constructor() {
        this.likedRecipeIds = new Set();
        this.currentRecipes = [];
        this.isUserAuthenticated = false;
    }

    // Initialize with authentication status
    init(isAuthenticated) {
        this.isUserAuthenticated = isAuthenticated;
        if (this.isUserAuthenticated) {
            this.loadUserLikedRecipes();
        }
    }

    // Utility function to display recipes in a container
    displayRecipes(recipes, container) {
        if (!recipes || recipes.length === 0) {
            container.innerHTML = this.getEmptyMessage('No recipes found. Try a different search term.');
            return;
        }
        
        const html = recipes.map(recipe => this.generateRecipeCardHTML(recipe)).join('');
        container.innerHTML = html;
        this.updateCurrentRecipes(recipes);
    }

    // Utility function to generate empty/message states
    getEmptyMessage(message, icon = 'fas fa-utensils', actionButton = null) {
        return `
            <div class="text-center py-5">
                <i class="${icon} fa-3x text-muted mb-3"></i>
                <p class="text-muted">${message}</p>
                ${actionButton || ''}
            </div>
        `;
    }

    // Generate recipe card HTML
    generateRecipeCardHTML(recipe) {
        const heartIcon = this.isUserAuthenticated ? 
            `<span class="heart-container">
                <i class="fas fa-heart heart-icon ${this.likedRecipeIds.has(recipe.id) ? 'liked' : 'text-muted'}" data-recipe-id="${recipe.id}"></i>
            </span>` : '';

        return `
            <div class="card mb-4 recipe-card" data-recipe-id="${recipe.id}">
                <div class="row g-0">
                    <div class="col-md-4">
                        <img src="${recipe.image}" class="img-fluid rounded-start h-100 recipe-image" alt="${recipe.name}">
                    </div>
                    <div class="col-md-8">
                        <div class="card-body h-100">
                            <div class="d-flex justify-content-between align-items-center mb-1">
                                <h5 class="card-title mb-0">${recipe.name}</h5>
                                ${heartIcon}
                            </div>
                            <p class="card-text mb-1">
                                <span class="badge bg-secondary me-2">${recipe.category}</span>
                                <span class="badge bg-info">${recipe.area}</span>
                            </p>
                            <p class="card-text recipe-instructions">
                                ${recipe.instructions || 'Click to view full recipe details'}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    // Show recipe details modal
    showRecipeDetails(recipeId) {
        const recipe = this.currentRecipes.find(r => r.id === recipeId);
        
        if (!recipe?.ingredients) {
            alert('Error loading recipe details. Please try again.');
            return;
        }

        this.showModal(recipe);
    }
    
    // Generic modal display function
    showModal(recipe) {
        // Remove existing modal
        document.getElementById('recipeModal')?.remove();
        
        const modalHtml = `
            <div class="modal fade" id="recipeModal" tabindex="-1">
                <div class="modal-dialog modal-lg">
                    <div class="modal-content">
                        <div class="modal-header">
                            <h5 class="modal-title">${recipe.name}</h5>
                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>
                        </div>
                        <div class="modal-body">
                            ${this.generateRecipeDetailsHTML(recipe)}
                        </div>
                    </div>
                </div>
            </div>
        `;
        
        document.body.insertAdjacentHTML('beforeend', modalHtml);
        new bootstrap.Modal(document.getElementById('recipeModal')).show();
    }

    // Generate recipe details HTML
    generateRecipeDetailsHTML(recipe) {
        const ingredientsList = recipe.ingredients.map(ing => 
            `<li>${ing.measure} ${ing.name}</li>`
        ).join('');
        
        return `
            <div class="row">
                <div class="col-md-6">
                    <img src="${recipe.image}" class="img-fluid rounded" alt="${recipe.name}">
                    <div class="mt-3">
                        <p><strong>Category:</strong> ${recipe.category}</p>
                        <p><strong>Cuisine:</strong> ${recipe.area}</p>
                    </div>
                </div>
                <div class="col-md-6">
                    <h6>Ingredients:</h6>
                    <ul class="list-unstyled">${ingredientsList}</ul>
                </div>
            </div>
            <div class="mt-4">
                <h6>Instructions:</h6>
                <p class="text-justify">${recipe.instructions}</p>
            </div>
        `;
    }

    // Unified heart toggle function
    toggleHeart(heartIcon, recipeId, onSuccess) {
        const recipe = this.currentRecipes.find(r => r.id === recipeId);
        if (!recipe) {
            alert('Recipe not found');
            return;
        }
        
        this.setElementState(heartIcon, true); // Disable
        
        fetch('/toggle-like/', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipe })
        })
        .then(response => response.json())
        .then(data => {
            if (data.error) throw new Error(data.error);
            
            this.updateHeartState(heartIcon, recipeId, data.liked);
            onSuccess?.(data.liked, recipeId);
            console.log(data.message);
        })
        .catch(error => {
            console.error('Error toggling like:', error);
            alert('Error updating favorite status. Please try again.');
        })
        .finally(() => this.setElementState(heartIcon, false)); // Re-enable
    }

    // Update heart visual state
    updateHeartState(heartIcon, recipeId, isLiked) {
        if (isLiked) {
            heartIcon.classList.add('liked');
            heartIcon.classList.remove('text-muted');
            this.likedRecipeIds.add(recipeId);
        } else {
            heartIcon.classList.remove('liked');
            heartIcon.classList.add('text-muted');
            this.likedRecipeIds.delete(recipeId);
        }
    }

    // Utility to enable/disable elements
    setElementState(element, disabled) {
        element.style.pointerEvents = disabled ? 'none' : 'auto';
    }

    // Load user's liked recipes
    async loadUserLikedRecipes() {
        try {
            const response = await fetch('/liked-recipes/');
            const data = await response.json();
            const recipeIds = data.recipes?.map(recipe => recipe.id) || [];
            this.likedRecipeIds = new Set(recipeIds);
            console.log('Loaded liked recipes:', this.likedRecipeIds);
            return data;
        } catch (error) {
            console.error('Error loading liked recipes:', error);
            throw error;
        }
    }

    // Setup unified event listeners
    setupEventListeners(container, customHeartCallback = null) {
        container.addEventListener('click', (e) => {
            const heartIcon = e.target.closest('.heart-icon');
            const recipeCard = e.target.closest('.recipe-card');
            
            if (heartIcon) {
                e.preventDefault();
                e.stopPropagation();
                const recipeId = heartIcon.getAttribute('data-recipe-id');
                this.toggleHeart(heartIcon, recipeId, customHeartCallback);
            } else if (recipeCard) {
                const recipeId = recipeCard.getAttribute('data-recipe-id');
                this.showRecipeDetails(recipeId);
            }
        });
    }

    // Data management methods
    updateCurrentRecipes(recipes) { this.currentRecipes = [...recipes]; }
    getCurrentRecipes() { return this.currentRecipes; }
    getLikedRecipeIds() { return this.likedRecipeIds; }
    isRecipeLiked(recipeId) { return this.likedRecipeIds.has(recipeId); }
}

// Utility functions for common UI patterns
class UIUtils {
    // Button loading state
    static setButtonLoading(button, isLoading, loadingText, originalText) {
        if (isLoading) {
            button.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>${loadingText}`;
            button.disabled = true;
        } else {
            button.innerHTML = originalText;
            button.disabled = false;
        }
    }

    // Fetch data with error handling
    static async fetchData(url, errorMessage = 'Error fetching data') {
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            return await response.json();
        } catch (error) {
            console.error(errorMessage, error);
            throw new Error(errorMessage);
        }
    }

    // Show different page states
    static showPageState(container, type, customContent = null) {
        const states = {
            'empty': {
                icon: 'fas fa-heart',
                title: 'No Liked Recipes Yet',
                message: 'Start exploring recipes and add some to your collection!',
                button: '<a href="/" class="btn btn-primary"><i class="fas fa-search me-2"></i>Discover Recipes</a>'
            },
            'error': {
                icon: 'fas fa-exclamation-circle',
                title: 'Error Loading Recipes',
                message: 'There was an error loading your recipe collection. Please try again.',
                button: '<button class="btn btn-primary" onclick="location.reload()"><i class="fas fa-refresh me-2"></i>Try Again</button>'
            },
            'login': {
                icon: 'fas fa-user',
                title: 'Login Required',
                message: 'Please log in to view your recipe collection.',
                button: '<a href="/login/" class="btn btn-primary"><i class="fas fa-sign-in-alt me-2"></i>Login</a>'
            }
        };

        const state = states[type];
        if (!state && !customContent) return;

        const content = customContent || `
            <div class="text-center py-5">
                <i class="${state.icon} fa-3x text-muted mb-3"></i>
                <h4>${state.title}</h4>
                <p class="text-muted">${state.message}</p>
                ${state.button}
            </div>
        `;

        container.innerHTML = content;
    }
}

// Create global instances
window.recipeManager = new RecipeManager();
window.UIUtils = UIUtils; 