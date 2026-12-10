"""
================================================================================
 game/forms.py : forms of the lobby and the waiting room
--------------------------------------------------------------------------------
 RoomForm (ModelForm on Room)
   Fields:  rounds (when the game ends), bots (0..3 bot players).
   Used to create a room (Lobby) and by the host to change it (waiting room).
   clean_bots(): bots must fit next to the humans already seated (max 4).
                 The view passes humans= (seated people, 1 for a new room).

 JoinRoomForm (plain Form)
   Fields:  code, 5 characters; spaces dropped and made upper case, so
            "ab 12c" works.
================================================================================
"""

from django import forms

from .models import CODE_LEN, MAX_SEATS, Room


class RoomForm(forms.ModelForm):
    bots = forms.TypedChoiceField(coerce=int, choices=[(i, str(i)) for i in range(MAX_SEATS)],
                                  label='Bot players', initial=0)

    class Meta:
        model = Room
        fields = ('rounds', 'bots')
        labels = {'rounds': 'Game ends'}

    def __init__(self, *args, humans=1, **kwargs):
        super().__init__(*args, **kwargs)
        self.humans = humans

    def clean_bots(self):
        bots = self.cleaned_data['bots']
        if self.humans + bots > MAX_SEATS:
            raise forms.ValidationError(f'Only {MAX_SEATS} players fit: {self.humans} already seated.')
        return bots


class JoinRoomForm(forms.Form):
    code = forms.CharField(label='Room code', max_length=CODE_LEN + 4,
                           widget=forms.TextInput(attrs={'placeholder': 'AB2CD', 'autocomplete': 'off'}))

    def clean_code(self):
        code = ''.join(self.cleaned_data['code'].split()).upper()
        if len(code) != CODE_LEN:
            raise forms.ValidationError(f'A room code has {CODE_LEN} characters.')
        return code
