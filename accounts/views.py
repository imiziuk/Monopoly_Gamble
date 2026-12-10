"""
================================================================================
 accounts/views.py : Join, Login, Logout
--------------------------------------------------------------------------------
 Uses Django's built-in User model and login session (django.contrib.auth).
 Pages: templates/accounts/join.html, templates/accounts/login.html.

 join(request)          GET  /join/
                        POST /join/
   Takes:   the request; on POST the JoinForm fields.
   Returns: the Join page (with errors if the form is wrong), or a redirect
            to Home after a successful join.
   Effect:  creates the User with a hashed password (set_password) and logs
            them in right away. Logged-in visitors are sent to Home.

 user_login(request)    GET  /login/   (optional ?next=/some/page/)
                        POST /login/
   Takes:   the request; on POST username, password and the hidden "next".
   Returns: the Login page (with "Wrong username or password." if they don't
            match), or a redirect to "next" (only if it points to this site)
            or to settings.LOGIN_REDIRECT_URL.
   Effect:  starts the login session.

 user_logout(request)   POST /logout/  (the navbar's Logout button; GET is refused
                        so another site cannot log people out with a link)
   Returns: a redirect to settings.LOGOUT_REDIRECT_URL.
   Effect:  ends the login session.

 next_url(request)      private helper
   Returns: the "next" address from the form or the URL if it is safe (same
            site), else None.
================================================================================
"""

from django.conf import settings
from django.contrib import messages
from django.contrib.auth import authenticate, login, logout
from django.shortcuts import redirect, render
from django.utils.http import url_has_allowed_host_and_scheme
from django.views.decorators.http import require_POST

from .forms import JoinForm, LoginForm
from .models import Profile


def next_url(request):
    nxt = request.POST.get('next') or request.GET.get('next')
    if nxt and url_has_allowed_host_and_scheme(nxt, allowed_hosts={request.get_host()}, require_https=request.is_secure()):
        return nxt
    return None


def join(request):
    if request.user.is_authenticated:
        return redirect('home')
    if request.method == 'POST':
        join_form = JoinForm(request.POST)
        if join_form.is_valid():
            user = join_form.save(commit=False)
            user.set_password(join_form.cleaned_data['password'])
            user.save()
            Profile.for_user(user)
            login(request, user)
            messages.success(request, f'Welcome to the street, {user.username}!')
            return redirect('home')
    else:
        join_form = JoinForm()
    return render(request, 'accounts/join.html', {'join_form': join_form})


def user_login(request):
    if request.user.is_authenticated:
        return redirect('home')
    if request.method == 'POST':
        login_form = LoginForm(request.POST)
        if login_form.is_valid():
            user = authenticate(request,
                                username=login_form.cleaned_data['username'],
                                password=login_form.cleaned_data['password'])
            if user is not None:
                login(request, user)
                return redirect(next_url(request) or settings.LOGIN_REDIRECT_URL)
            login_form.add_error(None, 'Wrong username or password.')
    else:
        login_form = LoginForm()
    return render(request, 'accounts/login.html', {'login_form': login_form, 'next': next_url(request) or ''})


@require_POST
def user_logout(request):
    logout(request)
    messages.info(request, 'You are logged out.')
    return redirect(settings.LOGOUT_REDIRECT_URL)
