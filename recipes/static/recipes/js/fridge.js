document.addEventListener('DOMContentLoaded', function() {
    // Initialize recipe manager
    if (typeof recipeManager !== 'undefined') {
        recipeManager.init(isUserAuthenticated);
    }

    const addBtn = document.getElementById('addIngredientBtn');
    const addRow = document.getElementById('addIngredientRow');
    const cancelBtn = document.getElementById('cancelAddBtn');
    const nameInput = document.getElementById('nameInput');
    const emptyRow = document.getElementById('emptyRow');
    const form = document.getElementById('addIngredientForm');

    // Set today's date as default for start_date
    const today = new Date().toISOString().split('T')[0];
    const startDateInput = document.querySelector('input[name="start_date"]');
    if (startDateInput) {
        startDateInput.value = today;
    }

    // Add ingredient functionality
    if (addBtn) {
        addBtn.addEventListener('click', function() {
            // Hide empty message if it exists
            if (emptyRow) {
                emptyRow.style.display = 'none';
            }
            
            // Show the add row
            addRow.style.display = 'table-row';
            
            // Focus on the name input
            nameInput.focus();
            
            // Hide the add button temporarily
            addBtn.style.display = 'none';
            
            // Scroll to the form
            addRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        });
    }


    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            cancelAddForm();
        });
    }

    function cancelAddForm() {
        // Hide the add row
        addRow.style.display = 'none';
        
        // Show the add button again
        addBtn.style.display = 'inline-block';
        
        // Show empty message if no ingredients
        if (emptyRow && document.querySelectorAll('tbody tr:not(#addIngredientRow):not(#emptyRow)').length === 0) {
            emptyRow.style.display = 'table-row';
        }
        
        // Reset form
        form.reset();
        
        // Reset today's date for start_date
        if (startDateInput) {
            startDateInput.value = today;
        }
    }

    // Handle form submission with AJAX to avoid page reload
    if (form) {
        form.addEventListener('submit', function(e) {
            e.preventDefault();
            
            const formData = new FormData(form);
            
            fetch(window.location.pathname, {
                method: 'POST',
                body: formData,
                headers: {
                    'X-CSRFToken': document.querySelector('[name=csrfmiddlewaretoken]').value
                }
            })
            .then(response => {
                if (response.ok) {
                    // Reload the page to show the new ingredient
                    window.location.reload();
                } else {
                    alert('Error adding ingredient. Please try again.');
                }
            })
            .catch(error => {
                console.error('Error:', error);
                alert('Error adding ingredient. Please try again.');
            });
        });
    }

    // Handle Enter key navigation between fields
    if (addRow) {
        const inputs = addRow.querySelectorAll('input');
        const nameField = inputs[0]; // name field
        const quantityField = inputs[1]; // quantity field
        
        inputs.forEach((input, index) => {
            input.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    
                    // If we're on name or quantity and both are filled, submit
                    if ((index === 0 || index === 1) && nameField.value.trim() && quantityField.value.trim()) {
                        form.dispatchEvent(new Event('submit'));
                    } else if (index < inputs.length - 1) {
                        // Otherwise move to next field
                        inputs[index + 1].focus();
                    } else {
                        // If on last field, submit
                        form.dispatchEvent(new Event('submit'));
                    }
                }
                if (e.key === 'Escape') {
                    cancelAddForm();
                }
            });
        });

        // Also submit when quantity field loses focus if both name and quantity are filled
        if (quantityField) {
            quantityField.addEventListener('blur', function() {
                if (nameField.value.trim() && quantityField.value.trim()) {
                    // Small delay to allow user to continue typing if they want
                    setTimeout(() => {
                        if (document.activeElement !== nameField && 
                            document.activeElement !== quantityField &&
                            !document.activeElement.closest('#addIngredientRow')) {
                            form.dispatchEvent(new Event('submit'));
                        }
                    }, 100);
                }
            });
        }
    }

    // Inline editing functionality
    function makeRowEditable(row, ingredientId) {
        const cells = row.querySelectorAll('td');
        const originalData = {};
        
        // Store original data
        originalData.name = cells[0].querySelector('strong').textContent;
        originalData.quantity = cells[1].textContent;
        originalData.start_date = cells[2].textContent.trim();
        originalData.expiry_date = cells[3].textContent.trim();
        originalData.notes = cells[5].textContent.trim();

        // Convert cells to editable inputs with the same styling as add form
        cells[0].innerHTML = `<input type="text" class="form-control form-control-sm edit-input" value="${originalData.name}" data-field="name" placeholder="e.g., Tomatoes, Milk" required>`;
        cells[1].innerHTML = `<input type="text" class="form-control form-control-sm edit-input" value="${originalData.quantity}" data-field="quantity" placeholder="e.g., 2 lbs, 1 gallon" required>`;
        
        // Handle dates
        const startDateValue = formatDateForInput(originalData.start_date);
        const expiryDateValue = formatDateForInput(originalData.expiry_date);
        
        cells[2].innerHTML = `<input type="date" class="form-control form-control-sm edit-input" value="${startDateValue}" data-field="start_date">`;
        cells[3].innerHTML = `<input type="date" class="form-control form-control-sm edit-input" value="${expiryDateValue}" data-field="expiry_date">`;
        
        // Freshness cell shows "Editing..." during edit
        cells[4].innerHTML = '<span class="badge bg-primary"><i class="fas fa-edit me-1"></i>Editing...</span>';
        
        // Notes field
        cells[5].innerHTML = `<input type="text" class="form-control form-control-sm edit-input" value="${originalData.notes}" data-field="notes" placeholder="Optional notes">`;
        
        // Replace action buttons with save/cancel
        cells[6].innerHTML = `
            <div class="btn-group" role="group">
                <button class="btn btn-sm btn-dark save-btn" title="Save" data-ingredient-id="${ingredientId}">
                    <i class="fas fa-check"></i>
                </button>
                <button class="btn btn-sm btn-secondary cancel-edit-btn" title="Cancel">
                    <i class="fas fa-times"></i>
                </button>
            </div>
        `;

        // Add event listeners for save and cancel
        const saveBtn = cells[6].querySelector('.save-btn');
        const cancelEditBtn = cells[6].querySelector('.cancel-edit-btn');

        saveBtn.addEventListener('click', function() {
            saveInlineEdit(row, ingredientId, originalData);
        });

        cancelEditBtn.addEventListener('click', function() {
            cancelInlineEdit(row, originalData);
        });

        // Focus on name field
        cells[0].querySelector('input').focus();

        // Handle Enter key to save
        row.querySelectorAll('input').forEach(input => {
            input.addEventListener('keydown', function(e) {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    saveInlineEdit(row, ingredientId, originalData);
                }
                if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelInlineEdit(row, originalData);
                }
            });
        });
    }

    function formatDateForInput(dateStr) {
        if (!dateStr || dateStr === '') return '';
        try {
            // Parse date like "Jul 27, 2025" to "2025-07-27"
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return '';
            return date.toISOString().split('T')[0];
        } catch (e) {
            return '';
        }
    }

    function formatDateForDisplay(dateStr) {
        if (!dateStr || dateStr === '') return '';
        try {
            const date = new Date(dateStr);
            if (isNaN(date.getTime())) return '';
            return date.toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short', 
                day: 'numeric' 
            });
        } catch (e) {
            return '';
        }
    }

    function saveInlineEdit(row, ingredientId, originalData) {
        const inputs = row.querySelectorAll('input');
        const formData = new FormData();
        
        formData.append('csrfmiddlewaretoken', document.querySelector('[name=csrfmiddlewaretoken]').value);
        
        inputs.forEach(input => {
            formData.append(input.dataset.field, input.value);
        });

        fetch(`/fridge/edit/${ingredientId}/`, {
            method: 'POST',
            body: formData
        })
        .then(response => {
            if (response.ok) {
                // Update the row with new data
                const cells = row.querySelectorAll('td');
                const name = inputs[0].value;
                const quantity = inputs[1].value;
                const start_date = inputs[2].value;
                const expiry_date = inputs[3].value;
                const notes = inputs[4].value;

                cells[0].innerHTML = `<strong>${name}</strong>`;
                cells[1].textContent = quantity;
                cells[2].textContent = formatDateForDisplay(start_date);
                cells[3].textContent = formatDateForDisplay(expiry_date);
                
                // Update freshness badge based on expiry date
                cells[4].innerHTML = calculateFreshnessBadge(expiry_date);
                
                cells[5].textContent = notes;
                
                // Restore action buttons
                cells[6].innerHTML = `
                    <div class="btn-group" role="group">
                        <button class="btn btn-sm btn-outline-dark edit-btn" title="Edit" data-ingredient-id="${ingredientId}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <form method="post" action="/fridge/delete/${ingredientId}/" style="display: inline;">
                            <input type="hidden" name="csrfmiddlewaretoken" value="${document.querySelector('[name=csrfmiddlewaretoken]').value}">
                            <button type="submit" class="btn btn-sm btn-outline-danger" title="Delete" onclick="return confirm('Are you sure you want to delete ${name}?')">
                                <i class="fas fa-trash"></i>
                            </button>
                        </form>
                    </div>
                `;

                // Re-attach edit event listener
                attachEditListener(cells[6].querySelector('.edit-btn'), row, ingredientId);
            } else {
                alert('Error updating ingredient. Please try again.');
                cancelInlineEdit(row, originalData);
            }
        })
        .catch(error => {
            console.error('Error:', error);
            alert('Error updating ingredient. Please try again.');
            cancelInlineEdit(row, originalData);
        });
    }

    function cancelInlineEdit(row, originalData) {
        const cells = row.querySelectorAll('td');
        
        // Restore original content
        cells[0].innerHTML = `<strong>${originalData.name}</strong>`;
        cells[1].textContent = originalData.quantity;
        cells[2].textContent = originalData.start_date;
        cells[3].textContent = originalData.expiry_date;
        
        // Calculate freshness badge
        const expiryDateForCalc = formatDateForInput(originalData.expiry_date);
        cells[4].innerHTML = calculateFreshnessBadge(expiryDateForCalc);
        
        cells[5].textContent = originalData.notes;
        
        // Restore action buttons
        const ingredientId = row.querySelector('.save-btn')?.dataset.ingredientId;
        cells[6].innerHTML = `
            <div class="btn-group" role="group">
                <button class="btn btn-sm btn-outline-dark edit-btn" title="Edit" data-ingredient-id="${ingredientId}">
                    <i class="fas fa-edit"></i>
                </button>
                <form method="post" action="/fridge/delete/${ingredientId}/" style="display: inline;">
                    <input type="hidden" name="csrfmiddlewaretoken" value="${document.querySelector('[name=csrfmiddlewaretoken]').value}">
                    <button type="submit" class="btn btn-sm btn-outline-danger" title="Delete" onclick="return confirm('Are you sure you want to delete ${originalData.name}?')">
                        <i class="fas fa-trash"></i>
                    </button>
                </form>
            </div>
        `;

        // Re-attach edit event listener
        attachEditListener(cells[6].querySelector('.edit-btn'), row, ingredientId);
    }

    function calculateFreshnessBadge(expiryDate) {
        if (!expiryDate || expiryDate === '') {
            return '<span class="badge bg-success"><i class="fas fa-check me-1"></i>Fresh</span>';
        }

        const today = new Date();
        const expiry = new Date(expiryDate);
        const diffTime = expiry - today;
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        if (diffDays < 0) {
            return '<span class="badge bg-danger"><i class="fas fa-exclamation-triangle me-1"></i>Expired</span>';
        } else if (diffDays <= 3) {
            return '<span class="badge bg-warning text-dark"><i class="fas fa-clock me-1"></i>Expiring Soon</span>';
        } else {
            return '<span class="badge bg-success"><i class="fas fa-check me-1"></i>Fresh</span>';
        }
    }

    function attachEditListener(editBtn, row, ingredientId) {
        if (editBtn) {
            editBtn.addEventListener('click', function(e) {
                e.preventDefault();
                makeRowEditable(row, ingredientId);
            });
        }
    }

    // Attach edit listeners to all existing edit buttons
    document.querySelectorAll('.edit-btn').forEach(btn => {
        const row = btn.closest('tr');
        const ingredientId = btn.dataset.ingredientId;
        attachEditListener(btn, row, ingredientId);
    });

    // Recipe search functionality
    const searchRecipesBtn = document.getElementById('searchRecipesBtn');
    const recipeResultsSection = document.getElementById('recipeResultsSection');
    const hideResultsBtn = document.getElementById('hideResultsBtn');
    const recipeResultsContainer = document.getElementById('recipeResultsContainer');

    if (searchRecipesBtn) {
        searchRecipesBtn.addEventListener('click', function() {
            searchForRecipes();
        });
    }

    if (hideResultsBtn) {
        hideResultsBtn.addEventListener('click', function() {
            recipeResultsSection.style.display = 'none';
        });
    }

    function searchForRecipes() {
        // Show loading state
        recipeResultsSection.style.display = 'block';
        recipeResultsContainer.innerHTML = `
            <div class="loading-spinner">
                <i class="fas fa-spinner fa-spin fa-2x mb-3"></i>
                <p>Searching for recipes you can make...</p>
            </div>
        `;

        // Get user's ingredients
        const userIngredients = [];
        document.querySelectorAll('tbody tr:not(#addIngredientRow):not(#emptyRow)').forEach(row => {
            const nameCell = row.querySelector('td:first-child strong');
            if (nameCell && nameCell.textContent.trim()) {
                userIngredients.push(nameCell.textContent.trim());
            }
        });

        console.log('User ingredients:', userIngredients);

        if (userIngredients.length === 0) {
            recipeResultsContainer.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-exclamation-circle fa-3x text-muted mb-3"></i>
                    <h5 class="text-muted">No ingredients found</h5>
                    <p class="text-muted">Add some ingredients to your fridge first!</p>
                </div>
            `;
            return;
        }

        // Search for recipes
        fetch('/fridge/search-recipes/', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRFToken': document.querySelector('[name=csrfmiddlewaretoken]').value
            },
            body: JSON.stringify({
                ingredients: userIngredients
            })
        })
        .then(response => response.json())
        .then(data => {
            if (data.success) {
                displayRecipeResults(data.recipes);
            } else {
                recipeResultsContainer.innerHTML = `
                    <div class="text-center py-5">
                        <i class="fas fa-exclamation-triangle fa-3x text-warning mb-3"></i>
                        <h5 class="text-warning">Search Error</h5>
                        <p class="text-muted">${data.error || 'Unable to search for recipes at this time.'}</p>
                    </div>
                `;
            }
        })
        .catch(error => {
            console.error('Error:', error);
            recipeResultsContainer.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-exclamation-triangle fa-3x text-danger mb-3"></i>
                    <h5 class="text-danger">Connection Error</h5>
                    <p class="text-muted">Unable to search for recipes. Please try again later.</p>
                </div>
            `;
        });
    }

    function displayRecipeResults(recipes) {
        if (recipes.length === 0) {
            recipeResultsContainer.innerHTML = `
                <div class="text-center py-5">
                    <i class="fas fa-search fa-3x text-muted mb-3"></i>
                    <h5 class="text-muted">No recipes found</h5>
                    <p class="text-muted">We couldn't find any recipes that match 50% or more of your ingredients.</p>
                </div>
            `;
            return;
        }

        const resultsHtml = recipes.map(recipe => {
            // Format ingredients list for display
            let ingredientsList = '';
            if (recipe.ingredients && Array.isArray(recipe.ingredients)) {
                // Handle different ingredient formats
                const formattedIngredients = recipe.ingredients.map(ing => {
                    if (typeof ing === 'string') {
                        return ing.trim();
                    } else if (typeof ing === 'object' && ing.name) {
                        // Handle {measure: "2 cups", name: "Milk"} format
                        return ing.measure ? `${ing.measure} ${ing.name}` : ing.name;
                    }
                    return '';
                }).filter(ing => ing);
                
                if (formattedIngredients.length > 0) {
                    // Show first 6 ingredients in a cleaner format
                    const displayIngredients = formattedIngredients.slice(0, 6);
                    ingredientsList = displayIngredients.map(ing => `<span class="ingredient-item">${ing}</span>`).join('');
                    
                    if (formattedIngredients.length > 6) {
                        ingredientsList += `<span class="ingredient-item more-ingredients">+${formattedIngredients.length - 6} more</span>`;
                    }
                }
            }

            return `
                <div class="recipe-card p-4" data-recipe-id="${recipe.id}" style="cursor: pointer;">
                    <div class="row align-items-start">
                        <div class="col-md-3">
                            ${recipe.image_url ? `
                                <img src="${recipe.image_url}" alt="${recipe.title}" class="recipe-image img-fluid rounded shadow-sm">
                            ` : `
                                <div class="recipe-image-placeholder d-flex align-items-center justify-content-center bg-light rounded">
                                    <i class="fas fa-utensils fa-2x text-muted"></i>
                                </div>
                            `}
                        </div>
                        <div class="col-md-9">
                            <div class="d-flex justify-content-between align-items-start mb-3">
                                <h6 class="mb-0">
                                    <strong>${recipe.title}</strong>
                                    ${recipe.source === 'user' ? `
                                        <span class="badge bg-primary recipe-source-badge ms-2">
                                            My Recipe
                                        </span>
                                    ` : recipe.source === 'liked' ? `
                                        <span class="badge bg-warning recipe-source-badge ms-2">
                                            <i class="fas fa-star me-1"></i>Saved
                                        </span>
                                    ` : ''}
                                </h6>
                                <div class="d-flex align-items-center gap-2">
                                    <span class="badge bg-success ms-2">${recipe.match_percentage}% Match</span>
                                </div>
                            </div>
                            ${ingredientsList ? `
                                <div class="ingredients-list">
                                    <div class="mb-2">
                                        <strong class="text-muted">
                                            <i class="fas fa-shopping-list me-1"></i>Ingredients needed:
                                        </strong>
                                    </div>
                                    <div class="ingredients-grid">
                                        ${ingredientsList}
                                    </div>
                                </div>
                            ` : ''}
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        recipeResultsContainer.innerHTML = resultsHtml;
        
        // Set up event listeners for recipe cards using the recipe manager
        if (typeof recipeManager !== 'undefined') {
            recipeManager.updateCurrentRecipes(recipes);
            recipeManager.setupEventListeners(recipeResultsContainer);
        }
    }
});
