document.addEventListener('DOMContentLoaded', function() {
    const recipesContainer = document.getElementById('recipesContainer');
    const loadingMessage = document.getElementById('loadingMessage');
    
    // Filter elements
    const filterSearch = document.getElementById('filterSearch');
    const filterCategory = document.getElementById('filterCategory');
    const filterCuisine = document.getElementById('filterCuisine');
    const clearSearchBtn = document.getElementById('clearSearch');
    const activeFiltersDiv = document.getElementById('activeFilters');
    const filterTagsDiv = document.getElementById('filterTags');
    const clearAllFiltersBtn = document.getElementById('clearAllFiltersBtn');

    let allRecipes = []; // Store all recipes for filtering
    let filteredRecipes = []; // Store currently filtered recipes

    // Initialize recipe manager with custom callback for heart clicks
    recipeManager.init(isUserAuthenticated);
    
    // Custom callback for heart clicks on recipes page - removes cards when unliked
    const customHeartCallback = (isLiked, recipeId) => {
        if (!isLiked) {
            // Remove from all recipes arrays
            allRecipes = allRecipes.filter(r => r.id !== recipeId);
            filteredRecipes = filteredRecipes.filter(r => r.id !== recipeId);
            
            // Remove the card
            const recipeCard = document.querySelector(`[data-recipe-id="${recipeId}"]`);
            recipeCard?.remove();
            
            recipeManager.updateCurrentRecipes(filteredRecipes);
            
            // Show empty state if no recipes left
            if (allRecipes.length === 0) {
                UIUtils.showPageState(recipesContainer, 'empty');
                hideFilters();
            } else if (filteredRecipes.length === 0) {
                showNoFilterResults();
            }
        }
    };
    
    recipeManager.setupEventListeners(recipesContainer, customHeartCallback);

    // Filter functionality
    function applyFilters() {
        const searchTerm = filterSearch.value.trim().toLowerCase();
        const selectedCategory = filterCategory.value;
        const selectedCuisine = filterCuisine.value;

        filteredRecipes = allRecipes.filter(recipe => {
            const matchesSearch = !searchTerm || 
                recipe.name.toLowerCase().includes(searchTerm) ||
                recipe.instructions.toLowerCase().includes(searchTerm);
            
            const matchesCategory = !selectedCategory || recipe.category === selectedCategory;
            const matchesCuisine = !selectedCuisine || recipe.area === selectedCuisine;

            return matchesSearch && matchesCategory && matchesCuisine;
        });

        displayFilteredRecipes();
        updateActiveFilters();
    }

    function displayFilteredRecipes() {
        if (filteredRecipes.length === 0) {
            showNoFilterResults();
        } else {
            recipeManager.displayRecipes(filteredRecipes, recipesContainer);
        }
    }

    function showNoFilterResults() {
        const hasActiveFilters = filterSearch.value.trim() || filterCategory.value || filterCuisine.value;
        const message = hasActiveFilters ? 
            'No recipes match your current filters. Try adjusting your search criteria.' :
            'No recipes found.';
        
        const actionButton = hasActiveFilters ? 
            '<button class="btn btn-outline-primary" onclick="clearAllFilters()"><i class="fas fa-filter me-2"></i>Clear All Filters</button>' : 
            '';

        recipesContainer.innerHTML = recipeManager.getEmptyMessage(message, 'fas fa-search', actionButton);
    }

    function updateActiveFilters() {
        const activeFilters = [];
        
        if (filterSearch.value.trim()) {
            activeFilters.push({
                type: 'search',
                label: `Search: "${filterSearch.value.trim()}"`,
                clear: () => { filterSearch.value = ''; applyFilters(); }
            });
        }
        
        if (filterCategory.value) {
            activeFilters.push({
                type: 'category',
                label: `Category: ${filterCategory.value}`,
                clear: () => { filterCategory.value = ''; applyFilters(); }
            });
        }
        
        if (filterCuisine.value) {
            activeFilters.push({
                type: 'cuisine',
                label: `Cuisine: ${filterCuisine.value}`,
                clear: () => { filterCuisine.value = ''; applyFilters(); }
            });
        }

        if (activeFilters.length > 0) {
            const filterTags = activeFilters.map(filter => 
                `<span class="badge bg-light text-dark border">
                    ${filter.label}
                    <button type="button" class="btn-close ms-2" style="font-size: 0.7em;" onclick="this.parentElement.remove(); clearFilter('${filter.type}')"></button>
                </span>`
            ).join('');
            
            filterTagsDiv.innerHTML = filterTags;
            activeFiltersDiv.classList.add('d-flex');
            activeFiltersDiv.style.display = 'flex';
            clearAllFiltersBtn.style.display = 'inline-block';
        } else {
            activeFiltersDiv.classList.remove('d-flex');
            activeFiltersDiv.style.display = 'none';
            clearAllFiltersBtn.style.display = 'none';
        }
    }

    function populateFilterOptions() {
        // Get unique categories and cuisines
        const categories = [...new Set(allRecipes.map(recipe => recipe.category))].sort();
        const cuisines = [...new Set(allRecipes.map(recipe => recipe.area))].sort();

        // Populate category filter
        filterCategory.innerHTML = '<option value="">All Categories</option>';
        categories.forEach(category => {
            const option = document.createElement('option');
            option.value = category;
            option.textContent = category;
            filterCategory.appendChild(option);
        });

        // Populate cuisine filter
        filterCuisine.innerHTML = '<option value="">All Cuisines</option>';
        cuisines.forEach(cuisine => {
            const option = document.createElement('option');
            option.value = cuisine;
            option.textContent = cuisine;
            filterCuisine.appendChild(option);
        });
    }

    function hideFilters() {
        document.querySelector('.row.my-4').style.display = 'none';
    }

    function showFilters() {
        document.querySelector('.row.my-4').style.display = 'block';
    }

    // Global functions for filter clearing
    window.clearFilter = function(type) {
        switch(type) {
            case 'search': filterSearch.value = ''; break;
            case 'category': filterCategory.value = ''; break;
            case 'cuisine': filterCuisine.value = ''; break;
        }
        applyFilters();
    };

    window.clearAllFilters = function() {
        filterSearch.value = '';
        filterCategory.value = '';
        filterCuisine.value = '';
        applyFilters();
    };

    // Event listeners for filters
    filterSearch.addEventListener('input', debounce(applyFilters, 300));
    filterCategory.addEventListener('change', applyFilters);
    filterCuisine.addEventListener('change', applyFilters);
    clearSearchBtn.addEventListener('click', () => {
        filterSearch.value = '';
        applyFilters();
        filterSearch.focus();
    });
    
    clearAllFiltersBtn.addEventListener('click', () => {
        clearAllFilters();
    });

    // Debounce function for search input
    function debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    }

    // Load and display user's liked recipes
    async function loadLikedRecipes() {
        if (!isUserAuthenticated) {
            UIUtils.showPageState(recipesContainer, 'login');
            loadingMessage.style.display = 'none';
            hideFilters();
            return;
        }

        try {
            const data = await recipeManager.loadUserLikedRecipes();
            loadingMessage.style.display = 'none';
            
            if (data.recipes?.length > 0) {
                allRecipes = [...data.recipes];
                filteredRecipes = [...allRecipes];
                populateFilterOptions();
                recipeManager.displayRecipes(filteredRecipes, recipesContainer);
                showFilters();
                updateActiveFilters(); // Hide active filters section on initial load
            } else {
                UIUtils.showPageState(recipesContainer, 'empty');
                hideFilters();
            }
        } catch (error) {
            console.error('Error loading liked recipes:', error);
            loadingMessage.style.display = 'none';
            UIUtils.showPageState(recipesContainer, 'error');
            hideFilters();
        }
    }

    // Load liked recipes on page load
    loadLikedRecipes();
}); 