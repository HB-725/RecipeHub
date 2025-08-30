# HB-725 Recipe Management System

A web application built with Django that combines recipe management with intelligent ingredient tracking and recipe suggestions.

## Distinctiveness and Complexity

**Distinctiveness:**
- **Smart Fridge Management**: Users can track ingredients with expiry dates, quantities, and freshness indicators
- **Intelligent Recipe Matching**: The system matches available ingredients with recipes using a sophisticated algorithm
- **Hybrid Data Sources**: Combines user recipes, liked recipes, and TheMealDB API data
- **Real-time Ingredient Analysis**: Processes ingredient names to handle variations like "olive oil" vs "oil"

**Complexity:**
- **Advanced Matching Algorithm**: Uses tokenization and similarity detection with 50%+ matching threshold
- **Multi-source Recipe Search**: Searches user recipes first, then liked recipes, then API recipes
- **Dynamic UI Components**: Features inline editing, resizable containers, and AJAX-powered search
- **Complex Data Relationships**: Manages users, recipes, ingredients, likes, and external API data
- **Unified Modal System**: Handles different recipe sources with consistent user experience

## File Structure

### Backend (Django)
- **`recipes/models.py`**: Database models for User, Recipe, Ingredient, and UserRecipeLike
- **`recipes/views.py`**: Core business logic including ingredient matching and recipe search
- **`recipes/urls.py`**: URL routing for all endpoints
- **`recipes/forms.py`**: Django forms for recipe and ingredient creation

### Frontend Templates
- **`recipes/templates/recipes/layout.html`**: Base template with navigation
- **`recipes/templates/recipes/index.html`**: Homepage with featured recipes
- **`recipes/templates/recipes/fridge.html`**: Fridge interface with ingredient management
- **`recipes/templates/recipes/my_recipes.html`**: Personal recipe collection
- **`recipes/templates/recipes/create_recipe.html`**: Recipe creation form

### JavaScript Components
- **`recipes/static/recipes/js/shared.js`**: Recipe modal system and like operations
- **`recipes/static/recipes/js/fridge.js`**: Fridge functionality and recipe matching
- **`recipes/static/recipes/js/index.js`**: Homepage search and filtering

### Styling
- **`recipes/static/recipes/css/fridge.css`**: Fridge-specific styling
- **`recipes/static/recipes/css/index.css`**: General application styling
- **`recipes/static/recipes/css/layout.css`**: Navigation and layout styling

### Configuration
- **`final_project/settings.py`**: Django configuration
- **`final_project/urls.py`**: Main URL configuration

## How to Run

1. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

2. **Setup Database**:
   ```bash
   python manage.py makemigrations
   python manage.py migrate
   ```

3. **Create Superuser** (optional):
   ```bash
   python manage.py createsuperuser
   ```

4. **Run Server**:
   ```bash
   python manage.py runserver
   ```

5. **Access Application**:
   - Go to `http://localhost:8000`
   - Register an account or login
   - Add ingredients to your fridge
   - Create recipes or search for suggestions

## Key Features

### Smart Fridge Management
- Add ingredients with quantities and dates
- Visual freshness indicators (Fresh/Expiring Soon/Expired)
- Inline editing for quick updates
- Resizable interface

### Intelligent Recipe Suggestions
- 50%+ ingredient matching algorithm
- Handles ingredient name variations
- Searches personal recipes, liked recipes, then API recipes
- Shows ingredient breakdown

### Recipe Management
- Create and edit personal recipes
- Like and unlike recipes
- Unified viewing experience
- Category and cuisine classification

## Technical Highlights

- **Ingredient Tokenization**: Removes measurements to focus on core ingredients
- **Similarity Matching**: Handles variations like "cayenne pepper" matching "pepper"
- **AJAX Integration**: No page reloads for better user experience
- **Responsive Design**: Works on desktop and mobile
- **External API Integration**: Uses TheMealDB API for more recipes

## Additional Information

The application uses Django's built-in authentication. It includes error handling for API failures. The ingredient matching algorithm uses multiple strategies for accurate matching. The interface provides visual feedback for all user actions with a consistent dark theme.