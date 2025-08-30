from django.contrib import admin
from .models import User, Recipe, UserRecipeLike

# Register your models here.

admin.site.register(User)


@admin.register(Recipe)
class RecipeAdmin(admin.ModelAdmin):
    list_display = ['name', 'category', 'area', 'created_at']
    list_filter = ['category', 'area', 'created_at']
    search_fields = ['name', 'category', 'area']
    readonly_fields = ['api_id', 'created_at']

@admin.register(UserRecipeLike)
class UserRecipeLikeAdmin(admin.ModelAdmin):
    list_display = ['user', 'recipe', 'liked_at']
    list_filter = ['liked_at', 'recipe__category']
    search_fields = ['user__username', 'recipe__name']
