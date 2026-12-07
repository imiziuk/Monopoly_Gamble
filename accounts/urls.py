"""
================================================================================
 accounts/urls.py : addresses of the accounts app (included at the site root)
--------------------------------------------------------------------------------
   join/     name 'join'     accounts.views.join
   login/    name 'login'    accounts.views.user_login   (settings.LOGIN_URL)
   logout/   name 'logout'   accounts.views.user_logout  (POST only)
================================================================================
"""

from django.urls import path

from . import views

urlpatterns = [
    path('join/', views.join, name='join'),
    path('login/', views.user_login, name='login'),
    path('logout/', views.user_logout, name='logout'),
]
