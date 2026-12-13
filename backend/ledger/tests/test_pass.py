"""A13 TH-03/LA-02: reserving the Semester Pass, with no payment."""

import pytest
from rest_framework.test import APIClient

from ledger.models import AnalyticsEvent, PassReservation

URL = "/api/pass/"


def names(user):
    return list(AnalyticsEvent.objects.filter(user=user).values_list("name", flat=True))


def test_a_new_student_has_no_reservation(client):
    body = client.get(URL).json()
    assert body == {"reserved": False, "reserved_at": None, "price_kzt": 2990}


def test_reserve_records_pass_reserved_once(client, user):
    first = client.post(URL)
    assert first.status_code == 201
    assert first.json()["reserved"] is True
    assert first.json()["reserved_at"]

    again = client.post(URL)
    assert again.status_code == 200
    assert PassReservation.objects.filter(user=user).count() == 1
    assert names(user) == ["pass_reserved"]


def test_cancel_removes_the_reservation_and_is_recorded(client, user):
    client.post(URL)
    response = client.delete(URL)
    assert response.status_code == 200
    assert response.json()["reserved"] is False
    assert not PassReservation.objects.filter(user=user).exists()
    assert names(user) == ["pass_reserved", "pass_reservation_cancelled"]

    client.delete(URL)
    assert names(user) == ["pass_reserved", "pass_reservation_cancelled"]


def test_delete_my_data_removes_the_reservation(client, user):
    client.post(URL)
    assert client.delete("/api/auth/me/").status_code == 204
    assert not PassReservation.objects.exists()


@pytest.mark.django_db
def test_reserving_needs_a_login():
    assert APIClient().post(URL).status_code == 401
