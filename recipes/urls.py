from django.urls import path
from . import views
from django.contrib import admin

urlpatterns = [
    path('', views.index, name='index'),
    path('admin/', admin.site.urls),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),
    path('recipes/', views.recipes_view, name='recipes'),
    path('fridge/', views.fridge_view, name='fridge'),
    path('fridge/edit/<int:ingredient_id>/', views.edit_ingredient, name='edit_ingredient'),
    path('fridge/delete/<int:ingredient_id>/', views.delete_ingredient, name='delete_ingredient'),
    path('fridge/search-recipes/', views.search_recipes_by_ingredients, name='search_recipes_by_ingredients'),
    path('search/', views.search_recipes_view, name='search_recipes'),
    path('recipe/<str:recipe_id>/', views.recipe_details_view, name='recipe_details'),
    path('fetch-more-recipes/', views.fetch_more_recipes_view, name='fetch_more_recipes'),
    path('toggle-like/', views.toggle_recipe_like, name='toggle_recipe_like'),
    path('liked-recipes/', views.get_user_liked_recipes, name='get_user_liked_recipes'),

] 