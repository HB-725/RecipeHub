from django.shortcuts import render, redirect, get_object_or_404
from django.contrib.auth import login, authenticate, logout
from django.contrib import messages
from django.http import JsonResponse
from django.contrib.auth.decorators import login_required
from django.views.decorators.http import require_POST
from django.views.decorators.csrf import csrf_exempt
from .forms import RegisterForm, LoginForm, IngredientForm
from .models import Recipe, UserRecipeLike, Ingredient
import requests
import random
import json
import re


# Login and Register views
def register_view(request):
    if request.method == 'POST':
        form = RegisterForm(request.POST)
        if form.is_valid():
            user = form.save()
            username = form.cleaned_data.get('username')
            messages.success(request, f'Account created for {username}! You can now log in.')
            return redirect('login')
    else:
        form = RegisterForm()
    return render(request, 'recipes/register.html', {'form': form})

def login_view(request):
    if request.method == 'POST':
        form = LoginForm(request, data=request.POST)
        if form.is_valid():
            username = form.cleaned_data.get('username')
            password = form.cleaned_data.get('password')
            user = authenticate(username=username, password=password)
            if user is not None:
                login(request, user)
                return redirect('index')
    else:
        form = LoginForm()
    return render(request, 'recipes/login.html', {'form': form})

def logout_view(request):
    logout(request)
    return redirect('index')



# Function for index page
def index(request):
    recipes = fetch_random_recipe_names(5)
    return render(request, 'recipes/index.html', {'recipes': recipes})


# Fetch random recipes from TheMealDB API
def fetch_random_recipe_names(count=5):
    recipes = []
    max_attempts = count * 2  # Prevent infinite loops
    attempts = 0
    
    while len(recipes) < count and attempts < max_attempts:
        try:
            response = requests.get('https://www.themealdb.com/api/json/v1/1/random.php')
            if response.status_code == 200:
                data = response.json()
                if data.get('meals') and data['meals'][0]:
                    meal = data['meals'][0]
                    recipe = {
                        'id': meal.get('idMeal'),
                        'name': meal.get('strMeal'),
                        'image': meal.get('strMealThumb'),
                        'category': meal.get('strCategory'),
                        'area': meal.get('strArea'),
                        'instructions': meal.get('strInstructions', ''),
                        'ingredients': [
                            {
                                'name': meal.get(f'strIngredient{i}'),
                                'measure': meal.get(f'strMeasure{i}')
                            }
                            for i in range(1, 21)
                            if meal.get(f'strIngredient{i}') and meal.get(f'strIngredient{i}').strip()
                        ]
                    }
                    # Avoid duplicates
                    if not any(r['id'] == recipe['id'] for r in recipes):
                        recipes.append(recipe)
        except requests.RequestException:
            pass  
        attempts += 1
    
    random.shuffle(recipes)
    return recipes


# Fetch full recipe details by ID when user clicks on it
def fetch_recipe_details(recipe_id):
    try:
        response = requests.get(f'https://www.themealdb.com/api/json/v1/1/lookup.php?i={recipe_id}')
        if response.status_code == 200:
            data = response.json()
            if data.get('meals') and data['meals'][0]:
                meal = data['meals'][0]
                return {
                    'id': meal.get('idMeal'),
                    'name': meal.get('strMeal'),
                    'image': meal.get('strMealThumb'),
                    'category': meal.get('strCategory'),
                    'area': meal.get('strArea'),
                    'instructions': meal.get('strInstructions'),
                    'ingredients': [
                        {
                            'name': meal.get(f'strIngredient{i}'),
                            'measure': meal.get(f'strMeasure{i}')
                        }
                        for i in range(1, 21)
                        if meal.get(f'strIngredient{i}') and meal.get(f'strIngredient{i}').strip()
                    ]
                }
    except requests.RequestException:
        pass
    return None


# Function to search recipes by query
def search_recipes(query):
    try:
        response = requests.get(f'https://www.themealdb.com/api/json/v1/1/search.php?s={query}')
        if response.status_code == 200:
            data = response.json()
            if data.get('meals'):
                recipes = []
                for meal in data['meals']:
                    recipe = {
                        'id': meal.get('idMeal'),
                        'name': meal.get('strMeal'),
                        'image': meal.get('strMealThumb'),
                        'category': meal.get('strCategory'),
                        'area': meal.get('strArea'),
                        'instructions': meal.get('strInstructions', ''),
                        'ingredients': [
                            {
                                'name': meal.get(f'strIngredient{i}'),
                                'measure': meal.get(f'strMeasure{i}')
                            }
                            for i in range(1, 21)
                            if meal.get(f'strIngredient{i}') and meal.get(f'strIngredient{i}').strip()
                        ]
                    }
                    recipes.append(recipe)
                return recipes
    except requests.RequestException:
        pass
    return []


# Function to handle search recipes view
def search_recipes_view(request):
    query = request.GET.get('q', '')
    if query:
        recipes = search_recipes(query)
        return JsonResponse({'recipes': recipes})
    return JsonResponse({'recipes': []})


# Function to handle my recipes view
@login_required
def recipes_view(request):
    return render(request, 'recipes/recipes.html')


# Function to handle fridge view
@login_required
def fridge_view(request):
    if request.method == 'POST':
        form = IngredientForm(request.POST)
        if form.is_valid():
            ingredient = form.save(commit=False)
            ingredient.user = request.user
            ingredient.save()
            return redirect('fridge')
    else:
        form = IngredientForm()
    
    # Get user's ingredients ordered by expiry date
    ingredients = Ingredient.objects.filter(user=request.user)
    
    return render(request, 'recipes/fridge.html', {
        'form': form,
        'ingredients': ingredients
    })


# Function to edit an ingredient
@login_required
def edit_ingredient(request, ingredient_id):
    ingredient = get_object_or_404(Ingredient, id=ingredient_id, user=request.user)
    
    if request.method == 'POST':
        form = IngredientForm(request.POST, instance=ingredient)
        if form.is_valid():
            form.save()
            # Check if it's an AJAX request
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return JsonResponse({'success': True})
            return redirect('fridge')
        else:
            # If form is invalid and it's AJAX, return error
            if request.headers.get('X-Requested-With') == 'XMLHttpRequest':
                return JsonResponse({'success': False, 'errors': form.errors}, status=400)
    else:
        form = IngredientForm(instance=ingredient)
    
    return render(request, 'recipes/edit_ingredient.html', {
        'form': form,
        'ingredient': ingredient
    })

@login_required
@require_POST
def delete_ingredient(request, ingredient_id):
    ingredient = get_object_or_404(Ingredient, id=ingredient_id, user=request.user)
    ingredient.delete()
    return redirect('fridge')

def recipe_details_view(request, recipe_id):
    recipe = fetch_recipe_details(recipe_id)
    if recipe:
        return JsonResponse({'recipe': recipe})
    return JsonResponse({'error': 'Recipe not found'}, status=404)

def fetch_more_recipes_view(request):
    recipes = fetch_random_recipe_names(5)
    return JsonResponse({'recipes': recipes})

@login_required
@require_POST
@csrf_exempt
def toggle_recipe_like(request):
    try:
        data = json.loads(request.body)
        recipe_data = data.get('recipe')
        
        if not recipe_data:
            return JsonResponse({'error': 'Recipe data required'}, status=400)
        
        # Get or create the recipe in our database
        recipe, created = Recipe.objects.get_or_create(
            api_id=recipe_data['id'],
            defaults={
                'name': recipe_data['name'],
                'image_url': recipe_data['image'],
                'category': recipe_data['category'],
                'area': recipe_data['area'],
                'instructions': recipe_data['instructions'],
                'ingredients': recipe_data['ingredients']
            }
        )
        
        # Check if user already liked this recipe
        user_like, like_created = UserRecipeLike.objects.get_or_create(
            user=request.user,
            recipe=recipe
        )
        
        if like_created:
            # Recipe was just liked
            liked = True
            message = f"Added {recipe.name} to your favorites!"
        else:
            # Recipe was already liked, so unlike it
            user_like.delete()
            liked = False
            message = f"Removed {recipe.name} from your favorites."
        
        return JsonResponse({
            'success': True,
            'liked': liked,
            'message': message,
            'recipe_id': recipe_data['id']
        })
        
    except Exception as e:
        return JsonResponse({'error': str(e)}, status=500)

@login_required
def get_user_liked_recipes(request):
    """Get list of complete recipe data that the user has liked"""
    user_likes = UserRecipeLike.objects.filter(user=request.user).select_related('recipe')
    
    recipes = []
    for user_like in user_likes:
        recipe = user_like.recipe
        recipe_data = {
            'id': recipe.api_id,
            'name': recipe.name,
            'image': recipe.image_url,
            'category': recipe.category,
            'area': recipe.area,
            'instructions': recipe.instructions,
            'ingredients': recipe.ingredients
        }
        recipes.append(recipe_data)
    
    return JsonResponse({
        'recipes': recipes
    })


@login_required
@require_POST
def search_recipes_by_ingredients(request):
    """Search for recipes based on user's fridge ingredients"""
    try:
        data = json.loads(request.body)
        raw_ingredients = data.get('ingredients', [])
        
        # Ensure all ingredients are strings and clean them
        user_ingredients = []
        for ingredient in raw_ingredients:
            if isinstance(ingredient, str):
                cleaned = ingredient.lower().strip()
                if cleaned:
                    user_ingredients.append(cleaned)
        
        if not user_ingredients:
            return JsonResponse({'success': False, 'error': 'No valid ingredients provided'})
        
        matching_recipes = []
        
        # 1. Search user's own recipes
        user_recipes = Recipe.objects.filter(
            api_id__startswith='user_' + str(request.user.id)
        )
        
        
        for recipe in user_recipes:
            match_result = calculate_ingredient_match(recipe, user_ingredients)
            
            if match_result['match_percentage'] >= 50:
                matching_recipes.append({
                    'id': recipe.api_id,
                    'title': recipe.name,
                    'name': recipe.name,
                    'source': 'user',
                    'match_percentage': match_result['match_percentage'],
                    'matched_ingredients': match_result['matched'],
                    'missing_ingredients': match_result['missing'],
                    'image_url': recipe.image_url if hasattr(recipe, 'image_url') and recipe.image_url else None,
                    'image': recipe.image_url if hasattr(recipe, 'image_url') and recipe.image_url else None,
                    'ingredients': recipe.ingredients if hasattr(recipe, 'ingredients') else [],
                    'instructions': recipe.instructions if hasattr(recipe, 'instructions') else 'Click to view full recipe details',
                    'category': recipe.category if hasattr(recipe, 'category') else 'User Recipe',
                    'area': recipe.area if hasattr(recipe, 'area') else 'Unknown',
                    'url': f'/recipes/?recipe_id={recipe.api_id}'
                })        # 2. Search user's liked recipes
        liked_recipes = Recipe.objects.filter(
            liked_by_users__user=request.user
        ).distinct()
        
        
        for recipe in liked_recipes:
            # Skip if already included from user recipes
            if recipe.api_id.startswith('user_' + str(request.user.id)):
                continue
                
            match_result = calculate_ingredient_match(recipe, user_ingredients)
            
            if match_result['match_percentage'] >= 50:
                matching_recipes.append({
                    'id': recipe.api_id,
                    'title': recipe.name,
                    'name': recipe.name,
                    'source': 'liked',
                    'match_percentage': match_result['match_percentage'],
                    'matched_ingredients': match_result['matched'],
                    'missing_ingredients': match_result['missing'],
                    'image_url': recipe.image_url if hasattr(recipe, 'image_url') and recipe.image_url else None,
                    'image': recipe.image_url if hasattr(recipe, 'image_url') and recipe.image_url else None,
                    'ingredients': recipe.ingredients if hasattr(recipe, 'ingredients') else [],
                    'instructions': recipe.instructions if hasattr(recipe, 'instructions') else 'Click to view full recipe details',
                    'category': recipe.category if hasattr(recipe, 'category') else 'Liked Recipe',
                    'area': recipe.area if hasattr(recipe, 'area') else 'Unknown',
                    'url': f'/recipes/?recipe_id={recipe.api_id}'
                })        # 3. Search API recipes (sample search - you may want to implement more sophisticated API search)
        api_recipes = search_api_recipes_by_ingredients(user_ingredients)
        
        for recipe_data in api_recipes:
            match_result = calculate_ingredient_match_from_data(recipe_data, user_ingredients)
            
            if match_result['match_percentage'] >= 50:
                matching_recipes.append({
                    'id': recipe_data['api_id'],
                    'title': recipe_data['name'],
                    'name': recipe_data['name'],
                    'source': 'api',
                    'match_percentage': match_result['match_percentage'],
                    'matched_ingredients': match_result['matched'],
                    'missing_ingredients': match_result['missing'],
                    'image_url': recipe_data.get('image_url', None),
                    'image': recipe_data.get('image_url', None),
                    'ingredients': recipe_data.get('ingredients', []),
                    'instructions': recipe_data.get('instructions', 'Click to view full recipe details'),
                    'category': recipe_data.get('category', 'API Recipe'),
                    'area': recipe_data.get('area', 'Unknown'),
                    'url': f'https://www.themealdb.com/meal/{recipe_data["api_id"]}'
                })
    
        
        # Sort by match percentage (highest first)
        matching_recipes.sort(key=lambda x: x['match_percentage'], reverse=True)
        
        # Limit to top 20 results
        matching_recipes = matching_recipes[:20]
        
        return JsonResponse({
            'success': True,
            'recipes': matching_recipes
        })
        
    except Exception as e:
        import traceback
        return JsonResponse({'success': False, 'error': str(e)})


def extract_ingredient_name(ingredient_text):
    """Extract just the ingredient name from a recipe ingredient string like '2 cups Coconut Milk'"""
    if not ingredient_text or not isinstance(ingredient_text, str):
        return ""
    
    # Remove common measurement units and quantities
    measurement_patterns = [
        r'\d+\s*(cups?|cup)\s*',
        r'\d+\s*(tsp|teaspoons?)\s*',
        r'\d+\s*(tbs|tbsp|tablespoons?)\s*',
        r'\d+\s*(oz|ounces?)\s*',
        r'\d+\s*(lbs?|pounds?)\s*',
        r'\d+\s*(ml|milliliters?)\s*',
        r'\d+\s*(l|liters?)\s*',
        r'\d+\s*(g|grams?)\s*',
        r'\d+\s*(kg|kilograms?)\s*',
        r'\d+\s*(pints?)\s*',
        r'\d+\s*(quarts?)\s*',
        r'\d+\s*(gallons?)\s*',
        r'\d+\s*',  # Just numbers
        r'\d+/\d+\s*',  # Fractions like 1/2
        r'\d+\.\d+\s*',  # Decimals like 1.5
        r'a\s+pinch\s+of\s*',
        r'a\s+dash\s+of\s*',
        r'to\s+taste\s*',
        r'cloves?\s*',
        r'pieces?\s*',
        r'slices?\s*',
        r'small\s*',
        r'medium\s*',
        r'large\s*',
        r'fresh\s*',
        r'dried\s*',
        r'ground\s*',
        r'chopped\s*',
        r'diced\s*',
        r'minced\s*',
        r'crushed\s*',
        r'whole\s*',
    ]
    
    import re
    cleaned = ingredient_text.lower().strip()
    
    # Remove measurement patterns
    for pattern in measurement_patterns:
        cleaned = re.sub(pattern, '', cleaned, flags=re.IGNORECASE)
    
    # Clean up extra spaces and common words
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    cleaned = re.sub(r'^(of\s+|the\s+)', '', cleaned)
    
    return cleaned


def normalize_ingredient_for_matching(ingredient):
    """Normalize ingredient names for better matching"""
    if not ingredient:
        return ""
    
    # Extract just the ingredient name
    name = extract_ingredient_name(ingredient)
    
    # Additional normalization
    substitutions = {
        'coconut milk': 'coconut milk',
        'ginger paste': 'ginger',
        'bay leaf': 'bay leaves',
        'bay leaves': 'bay leaves',
        'anchovy fillet': 'anchovies',
        'anchovy fillets': 'anchovies',
        'vegetable oil': 'oil',
        'cooking oil': 'oil',
        'olive oil': 'oil',
        'chilli powder': 'chili powder',
        'chili powder': 'chili powder',
        'tamarind paste': 'tamarind',
        'spring onion': 'green onions',
        'green onion': 'green onions',
        'scallion': 'green onions',
        'scallions': 'green onions',
        'sesame seed oil': 'sesame oil',
        'udon noodles': 'udon',
        'soy sauce': 'soy sauce',
    }
    
    # Apply substitutions
    for key, value in substitutions.items():
        if key in name:
            name = name.replace(key, value)
    
    return name.strip()


def calculate_ingredient_match(recipe, user_ingredients):
    """Calculate how well user's ingredients match a recipe"""
    recipe_ingredients = []
    
    # Extract ingredients from recipe JSON
    try:
        if isinstance(recipe.ingredients, list):
            # Handle list of ingredients
            for ing in recipe.ingredients:
                if isinstance(ing, str) and ing.strip():
                    normalized = normalize_ingredient_for_matching(ing)
                    if normalized:
                        recipe_ingredients.append(normalized)
                elif isinstance(ing, dict):
                    # Handle dict items in the list
                    for key, value in ing.items():
                        if isinstance(value, str) and value.strip():
                            normalized = normalize_ingredient_for_matching(value)
                            if normalized:
                                recipe_ingredients.append(normalized)
        elif isinstance(recipe.ingredients, dict):
            # Handle dictionary of ingredients
            for key, value in recipe.ingredients.items():
                if isinstance(value, str) and value.strip():
                    normalized = normalize_ingredient_for_matching(value)
                    if normalized:
                        recipe_ingredients.append(normalized)
                elif isinstance(value, dict):
                    # Handle nested dictionaries
                    for nested_key, nested_value in value.items():
                        if isinstance(nested_value, str) and nested_value.strip():
                            normalized = normalize_ingredient_for_matching(nested_value)
                            if normalized:
                                recipe_ingredients.append(normalized)
    except Exception as e:
        return {'match_percentage': 0, 'matched': [], 'missing': []}
    
    # Normalize user ingredients too
    normalized_user_ingredients = [normalize_ingredient_for_matching(ing) for ing in user_ingredients]
    normalized_user_ingredients = [ing for ing in normalized_user_ingredients if ing]
    
    return match_ingredients(recipe_ingredients, normalized_user_ingredients)


def calculate_ingredient_match_from_data(recipe_data, user_ingredients):
    """Calculate ingredient match from recipe data dict"""
    recipe_ingredients = []
    
    # Extract ingredients from recipe data
    try:
        if 'ingredients' in recipe_data:
            ingredients = recipe_data['ingredients']
            if isinstance(ingredients, list):
                # Handle list of ingredients
                for ing in ingredients:
                    if isinstance(ing, str) and ing.strip():
                        normalized = normalize_ingredient_for_matching(ing)
                        if normalized:
                            recipe_ingredients.append(normalized)
                    elif isinstance(ing, dict):
                        # Handle dict items in the list
                        for key, value in ing.items():
                            if isinstance(value, str) and value.strip():
                                normalized = normalize_ingredient_for_matching(value)
                                if normalized:
                                    recipe_ingredients.append(normalized)
            elif isinstance(ingredients, dict):
                # Handle dictionary of ingredients
                for key, value in ingredients.items():
                    if isinstance(value, str) and value.strip():
                        normalized = normalize_ingredient_for_matching(value)
                        if normalized:
                            recipe_ingredients.append(normalized)
                    elif isinstance(value, dict):
                        # Handle nested dictionaries
                        for nested_key, nested_value in value.items():
                            if isinstance(nested_value, str) and nested_value.strip():
                                normalized = normalize_ingredient_for_matching(nested_value)
                                if normalized:
                                    recipe_ingredients.append(normalized)
    except Exception as e:
        return {'match_percentage': 0, 'matched': [], 'missing': []}
    
    # Normalize user ingredients too
    normalized_user_ingredients = [normalize_ingredient_for_matching(ing) for ing in user_ingredients]
    normalized_user_ingredients = [ing for ing in normalized_user_ingredients if ing]
    
    return match_ingredients(recipe_ingredients, normalized_user_ingredients)


def match_ingredients(recipe_ingredients, user_ingredients):
    """Match recipe ingredients against user ingredients with intelligent tokenization"""
    if not recipe_ingredients:
        return {'match_percentage': 0, 'matched': [], 'missing': []}
    
    matched = []
    missing = []
    
    for recipe_ing in recipe_ingredients:
        if is_ingredient_available(recipe_ing, user_ingredients):
            matched.append(recipe_ing)
        else:
            missing.append(recipe_ing)
    
    match_percentage = round((len(matched) / len(recipe_ingredients)) * 100)
    
    return {
        'match_percentage': match_percentage,
        'matched': matched,
        'missing': missing
    }


def is_ingredient_available(recipe_ingredient, user_ingredients):
    """Check if a recipe ingredient is available in user's fridge with intelligent matching"""
    recipe_ing_clean = clean_ingredient_name(recipe_ingredient)
    
    
    for user_ing in user_ingredients:
        user_ing_clean = clean_ingredient_name(user_ing)
    
        
        # Direct match
        if recipe_ing_clean == user_ing_clean:
            return True
        
        # Partial match - check if one contains the other
        if recipe_ing_clean in user_ing_clean or user_ing_clean in recipe_ing_clean:
            return True
        
        # Check for common ingredient variations
        if are_ingredients_similar(recipe_ing_clean, user_ing_clean):
            return True
    
    return False


def clean_ingredient_name(ingredient):
    """Clean and normalize ingredient names"""
    # Convert to lowercase and remove extra whitespace
    ingredient = ingredient.lower().strip()
    
    # Remove common measurements and quantities
    measurements = ['cup', 'cups', 'tbsp', 'tblsp', 'tbs', 'tsp', 'oz', 'lb', 'lbs', 'gram', 'grams', 'kg', 
                   'ml', 'liter', 'liters', 'pint', 'quart', 'gallon', 'slice', 'slices',
                   'piece', 'pieces', 'whole', 'half', 'quarter', 'large', 'small', 'medium',
                   'sliced', 'diced', 'chopped', 'minced', 'fresh', 'dried']
    
    # Remove numbers and measurements
    words = ingredient.split()
    cleaned_words = []
    
    for word in words:
        # Skip numbers (including decimals like 0.25)
        if word.replace('.', '').replace(',', '').isdigit():
            continue
        # Skip measurements
        if word in measurements:
            continue
        # Remove punctuation
        word = re.sub(r'[^\w\s]', '', word)
        if word:
            cleaned_words.append(word)
    
    cleaned = ' '.join(cleaned_words).strip()
    
    # Handle plurals - remove 's' from the end if it makes sense
    if cleaned.endswith('s') and len(cleaned) > 3:
        singular = cleaned[:-1]
        # Only remove 's' if it's likely a plural (not words like 'onions' -> 'onion' is obvious)
        if not singular.endswith(('s', 'sh', 'ch', 'x', 'z')):
            return singular
    
    return cleaned


def are_ingredients_similar(ing1, ing2):
    """Check if two ingredients are similar variations of the same thing"""
    # Enhanced ingredient variations for better matching with recipe format like "2 cups Coconut Milk"
    variations = {
        'oil': ['vegetable oil', 'cooking oil', 'olive oil', 'sesame oil', 'canola oil', 'sesame seed oil'],
        'onion': ['onions', 'yellow onion', 'white onion', 'sweet onion', 'red onion'],
        'garlic': ['garlic cloves', 'fresh garlic', 'minced garlic', 'garlic powder'],
        'ginger': ['fresh ginger', 'ginger root', 'ginger paste'],
        'coconut milk': ['canned coconut milk', 'coconut cream'],
        'rice': ['jasmine rice', 'white rice', 'long grain rice', 'basmati rice'],
        'eggs': ['egg', 'chicken eggs', 'large eggs'],
        'anchovies': ['anchovy', 'anchovy fillets', 'anchovy fillet'],
        'chili powder': ['chilli powder', 'red chili powder', 'cayenne pepper'],
        'bay leaves': ['bay leaf', 'dried bay leaves'],
        'green onions': ['spring onion', 'scallions', 'green onion', 'scallion'],
        'tamarind': ['tamarind paste', 'tamarind pulp'],
        'peanuts': ['peanut', 'roasted peanuts', 'unsalted peanuts'],
        'cucumber': ['cucumbers', 'english cucumber'],
        'shallots': ['shallot', 'asian shallots'],
        'sugar': ['white sugar', 'granulated sugar', 'brown sugar', 'caster sugar'],
        'water': ['filtered water', 'cold water'],
        'milk': ['whole milk', 'dairy milk', '2% milk', 'skim milk', 'almond milk'],
        'chicken': ['chicken breast', 'chicken thigh', 'chicken meat'],
        'mushrooms': ['mushroom', 'button mushrooms', 'fresh mushrooms', 'shiitake mushroom', 'white mushroom'],
        'cabbage': ['green cabbage', 'napa cabbage', 'chinese cabbage'],
        'soy sauce': ['light soy sauce', 'dark soy sauce', 'tamari'],
        'udon': ['udon noodles', 'thick udon noodles'],
        'pepper': ['black pepper', 'white pepper', 'cayenne pepper', 'bell pepper'],
        'tomato': ['tomatoes', 'cherry tomatoes', 'roma tomatoes'],
        'cheese': ['cheddar cheese', 'mozzarella cheese', 'parmesan cheese'],
        'flour': ['all purpose flour', 'wheat flour', 'plain flour'],
        'salt': ['table salt', 'sea salt', 'kosher salt'],
        'noodle': ['udon noodle', 'ramen noodle', 'pasta', 'spaghetti'],
        'sauce': ['worcestershire sauce', 'hot sauce']
    }
    
    # Check if either ingredient is in the variations of the other
    for base_ingredient, ingredient_variations in variations.items():
        if (base_ingredient in ing1 and any(variant in ing2 for variant in ingredient_variations)) or \
           (base_ingredient in ing2 and any(variant in ing1 for variant in ingredient_variations)) or \
           (any(variant in ing1 for variant in ingredient_variations) and any(variant in ing2 for variant in ingredient_variations)):
            return True
    
    # Check for plural/singular forms
    if (ing1.endswith('s') and ing1[:-1] == ing2) or \
       (ing2.endswith('s') and ing2[:-1] == ing1):
        return True
    
    # Check word overlap (at least 1 significant word in common for compound ingredients)
    words1 = set(ing1.split())
    words2 = set(ing2.split())
    common_words = words1.intersection(words2)
    
    # If ingredients have multiple words and share significant overlap
    if len(words1) >= 2 and len(words2) >= 2 and len(common_words) >= 1:
        # Filter out common words that don't indicate similarity
        meaningful_words = common_words - {'paste', 'powder', 'fresh', 'dried', 'ground', 'whole', 'chopped'}
        if meaningful_words:
            return True
    
    # If one ingredient is a single word and it's contained in a multi-word ingredient
    if (len(words1) == 1 and ing1 in ing2) or \
       (len(words2) == 1 and ing2 in ing1):
        return True
    
    return False


def search_api_recipes_by_ingredients(user_ingredients):
    """Search TheMealDB API for recipes containing user's ingredients"""
    api_recipes = []
    
    try:
        # Search for a few random ingredients to get diverse results
        search_ingredients = user_ingredients[:3]  # Limit to avoid too many API calls
        
        for ingredient in search_ingredients:
            url = f"https://www.themealdb.com/api/json/v1/1/filter.php?i={ingredient}"
            response = requests.get(url, timeout=5)
            
            if response.status_code == 200:
                data = response.json()
                if data.get('meals'):
                    for meal in data['meals'][:5]:  # Limit to 5 recipes per ingredient
                        # Get detailed recipe info
                        detail_url = f"https://www.themealdb.com/api/json/v1/1/lookup.php?i={meal['idMeal']}"
                        detail_response = requests.get(detail_url, timeout=5)
                        
                        if detail_response.status_code == 200:
                            detail_data = detail_response.json()
                            if detail_data.get('meals'):
                                meal_detail = detail_data['meals'][0]
                                
                                # Extract ingredients with measures
                                ingredients = []
                                for i in range(1, 21):  # TheMealDB has up to 20 ingredients
                                    ingredient = meal_detail.get(f'strIngredient{i}')
                                    measure = meal_detail.get(f'strMeasure{i}')
                                    if ingredient and ingredient.strip():
                                        # Format as {measure, name} for modal compatibility
                                        ingredients.append({
                                            'measure': measure.strip() if measure else '',
                                            'name': ingredient.strip()
                                        })
                                
                                api_recipes.append({
                                    'api_id': meal['idMeal'],
                                    'name': meal['strMeal'],
                                    'image_url': meal_detail.get('strMealThumb', ''),
                                    'ingredients': ingredients,
                                    'instructions': meal_detail.get('strInstructions', 'No instructions available'),
                                    'category': meal_detail.get('strCategory', 'Unknown'),
                                    'area': meal_detail.get('strArea', 'Unknown')
                                })
        
        # Remove duplicates
        seen_ids = set()
        unique_recipes = []
        for recipe in api_recipes:
            if recipe['api_id'] not in seen_ids:
                seen_ids.add(recipe['api_id'])
                unique_recipes.append(recipe)
        
        return unique_recipes[:10]  # Limit to 10 API recipes
        
    except Exception as e:
        return []
