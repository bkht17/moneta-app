import pytest


@pytest.fixture(autouse=True)
def no_picture_searches(settings):
    """Most news tests count downloads of one feed; the extra Bing searches that give the
    list its previews are switched on only in test_news_pictures.py."""
    settings.NEWS_PICTURE_QUERIES = ""
    settings.NEWS_PICTURE_QUERIES_EN = ""
    settings.NEWS_PICTURE_QUERIES_KK = ""
