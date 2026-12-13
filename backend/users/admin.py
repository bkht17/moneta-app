from django.contrib import admin

from .models import User


@admin.register(User)
class UserAdmin(admin.ModelAdmin):
    list_display = ("email", "full_name", "signup_source", "date_joined", "is_staff")
    list_filter = ("signup_source",)
    search_fields = ("email", "full_name")
