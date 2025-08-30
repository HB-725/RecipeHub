document.addEventListener('DOMContentLoaded', function() {
    // Set dynamic meal header based on current time
    function setMealHeader() {
        const mealHeaders = {
            breakfast: "What's for breakfast?", // 5-10
            lunch: "What's for lunch?",         // 11-15
            dinner: "What's for dinner?"        // 16-4
        };
        
        const hour = new Date().getHours();
        const mealType = hour >= 5 && hour < 11 ? 'breakfast' :
                        hour >= 11 && hour < 16 ? 'lunch' : 'dinner';
        
        document.getElementById('mealHeader').textContent = mealHeaders[mealType];
    }
    
    setMealHeader();

    // Get DOM elements
    const elements = {
        searchInput: document.getElementById('searchInput'),
        searchBtn: document.getElementById('searchBtn'),
        loadMoreBtn: document.getElementById('loadMoreBtn'),
        loadMoreSection: document.getElementById('loadMoreSection'),
        recipesContainer: document.getElementById('recipesContainer'),
        returnToHomeSection: document.getElementById('returnToHomeSection'),
        returnToHomeBtn: document.getElementById('returnToHomeBtn')
    };
    
    // State management
    let originalRecipes = elements.recipesContainer.innerHTML;
    let isSearchMode = false;

    // Initialize recipe manager and setup event listeners
    recipeManager.init(isUserAuthenticated);
    recipeManager.setupEventListeners(elements.recipesContainer);

    // Search functionality
    async function performSearch() {
        const query = elements.searchInput.value.trim();
        if (!query) return;

        UIUtils.setButtonLoading(elements.searchBtn, true, 'Searching...', '<i class="fas fa-search"></i> Search');
        elements.loadMoreSection.style.display = 'none';
        
        try {
            const data = await UIUtils.fetchData(`/search/?q=${encodeURIComponent(query)}`, 'Search failed');
            recipeManager.displayRecipes(data.recipes, elements.recipesContainer);
            toggleSearchMode(true);
        } catch (error) {
            elements.recipesContainer.innerHTML = recipeManager.getEmptyMessage('Error occurred while searching. Please try again.');
            toggleSearchMode(true);
        } finally {
            UIUtils.setButtonLoading(elements.searchBtn, false, '', '<i class="fas fa-search"></i> Search');
        }
    }

    // Toggle between search and browse modes
    function toggleSearchMode(isSearch) {
        isSearchMode = isSearch;
        elements.returnToHomeSection.style.display = isSearch ? 'block' : 'none';
        elements.loadMoreSection.style.display = isSearch ? 'none' : 'block';
    }
    
    // Return to home functionality
    function returnToHome() {
        elements.searchInput.value = '';
        elements.recipesContainer.innerHTML = originalRecipes;
        recipeManager.updateCurrentRecipes(initialRecipes);
        toggleSearchMode(false);
    }

    // Load more recipes functionality
    async function loadMoreRecipes() {
        UIUtils.setButtonLoading(elements.loadMoreBtn, true, 'Loading...', '<i class="fas fa-utensils me-2"></i>Something else?');

        try {
            const data = await UIUtils.fetchData('/fetch-more-recipes/', 'Failed to load more recipes');
            if (data.recipes?.length > 0) {
                recipeManager.displayRecipes(data.recipes, elements.recipesContainer);
                originalRecipes = elements.recipesContainer.innerHTML;
            } else {
                alert('No more recipes available at the moment. Please try again later.');
            }
        } catch (error) {
            alert('Error loading more recipes. Please try again.');
        } finally {
            UIUtils.setButtonLoading(elements.loadMoreBtn, false, '', '<i class="fas fa-utensils me-2"></i>Something else?');
        }
    }

    // Render initial recipes with proper heart states
    function renderInitialRecipes() {
        if (typeof initialRecipes !== 'undefined' && initialRecipes.length > 0) {
            recipeManager.displayRecipes(initialRecipes, elements.recipesContainer);
            originalRecipes = elements.recipesContainer.innerHTML;
        }
    }

    // Event listeners
    elements.searchBtn.addEventListener('click', performSearch);
    elements.searchInput.addEventListener('keypress', e => e.key === 'Enter' && performSearch());
    elements.returnToHomeBtn.addEventListener('click', returnToHome);
    elements.loadMoreBtn.addEventListener('click', loadMoreRecipes);

    // Initialize with liked recipes if authenticated
    if (isUserAuthenticated) {
        recipeManager.loadUserLikedRecipes()
            .then(() => renderInitialRecipes())
            .catch(error => {
                console.error('Error loading liked recipes:', error);
                renderInitialRecipes(); // Still render recipes
            });
    } else {
        renderInitialRecipes();
    }
}); 