"""
================================================================================
 accounts/forms.py : the Join and Login forms
--------------------------------------------------------------------------------
 Used by accounts/views.py; drawn in the templates with {% bootstrap_form %}.

 JoinForm (ModelForm on Django's built-in User)
   Fields:  username, email (optional), password.
   clean_password()
     Takes:   nothing (reads self.cleaned_data['password']).
     Returns: the password if it passes Django's password rules
              (AUTH_PASSWORD_VALIDATORS in settings.py: 8+ characters, not too
              common, not all numbers, not too close to the username/email).
     Effect:  adds an error under the password box when it fails.
   The view saves the user with set_password(), so only a hash is stored.

 LoginForm (plain Form)
   Fields:  username, password. Checking them is the view's job (authenticate()).
================================================================================
"""

from django import forms
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password


class JoinForm(forms.ModelForm):
    password = forms.CharField(widget=forms.PasswordInput(attrs={'autocomplete': 'new-password'}))

    class Meta:
        model = User
        fields = ('username', 'email', 'password')
        help_texts = {'username': None}

    def clean_password(self):
        password = self.cleaned_data['password']
        user = User(username=self.cleaned_data.get('username', ''), email=self.cleaned_data.get('email', ''))
        validate_password(password, user)
        return password


class LoginForm(forms.Form):
    username = forms.CharField(widget=forms.TextInput(attrs={'autocomplete': 'username'}))
    password = forms.CharField(widget=forms.PasswordInput(attrs={'autocomplete': 'current-password'}))
