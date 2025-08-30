from django.db import models
from django.contrib.auth.models import AbstractUser

# Create your models here.

class User(AbstractUser):
    pass
    
    def __str__(self):
        return self.username


class Recipe(models.Model):
    # Recipe ID from TheMealDB API
    api_id = models.CharField(max_length=20, unique=True)
    name = models.CharField(max_length=200)
    image_url = models.URLField()
    category = models.CharField(max_length=100)
    area = models.CharField(max_length=100)
    instructions = models.TextField()
    ingredients = models.JSONField()  # Store ingredients as JSON
    created_at = models.DateTimeField(auto_now_add=True)
    
    def __str__(self):
        return self.name
    
    class Meta:
        ordering = ['name']


class UserRecipeLike(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='liked_recipes')
    recipe = models.ForeignKey(Recipe, on_delete=models.CASCADE, related_name='liked_by_users')
    liked_at = models.DateTimeField(auto_now_add=True)
    
    class Meta:
        unique_together = ('user', 'recipe')  # Prevent duplicate likes
        ordering = ['-liked_at']
    
    def __str__(self):
        return f"{self.user.username} likes {self.recipe.name}"


class Ingredient(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='ingredients')
    name = models.CharField(max_length=200)
    quantity = models.CharField(max_length=100)
    start_date = models.DateField(blank=True, null=True)
    expiry_date = models.DateField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    
    class Meta:
        ordering = ['expiry_date', 'name']
    
    def __str__(self):
        return f"{self.name} - {self.quantity}"
    
    @property
    def is_expired(self):
        if not self.expiry_date:
            return False
        from django.utils import timezone
        return self.expiry_date < timezone.now().date()
    
    @property
    def days_until_expiry(self):
        if not self.expiry_date:
            return None
        from django.utils import timezone
        delta = self.expiry_date - timezone.now().date()
        return delta.days
