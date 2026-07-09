"""Text translation service for staff pages (English <-> Chinese).

Design: a small provider interface with a default Google-web provider so
another provider (DeepL, an offline model, ...) can be injected later
without touching callers. Results are cached in-process because client
records are read far more often than they change.
"""
import json
import logging
import threading
import urllib.parse
import urllib.request

logger = logging.getLogger(__name__)

_CACHE_MAX = 2000
_cache = {}
_cache_lock = threading.Lock()


class GoogleWebTranslator:
    """Free Google translate web endpoint (no API key).

    Good enough for short clinical notes; falls back to the original
    text on any failure so the UI never breaks.
    """

    URL = 'https://translate.googleapis.com/translate_a/single'
    TIMEOUT = 6

    def translate(self, text, target):
        source = 'auto'
        params = urllib.parse.urlencode({
            'client': 'gtx', 'sl': source, 'tl': target, 'dt': 't', 'q': text,
        })
        req = urllib.request.Request(
            f'{self.URL}?{params}',
            headers={'User-Agent': 'Mozilla/5.0 (HiMassage staff portal)'},
        )
        with urllib.request.urlopen(req, timeout=self.TIMEOUT) as resp:
            payload = json.loads(resp.read().decode('utf-8'))
        # payload[0] is a list of [translated, original, ...] segments
        return ''.join(seg[0] for seg in payload[0] if seg and seg[0])


_default_provider = GoogleWebTranslator()


def translate_texts(texts, target='zh-CN', provider=None):
    """Translate a list of strings. Returns a parallel list.

    Untranslatable or failed items come back unchanged, so callers can
    use the result directly without error handling.
    """
    provider = provider or _default_provider
    results = []
    for text in texts:
        text = (text or '').strip()
        if not text:
            results.append(text)
            continue
        key = (target, text)
        with _cache_lock:
            if key in _cache:
                results.append(_cache[key])
                continue
        try:
            translated = provider.translate(text, target)
        except Exception as exc:  # network/provider failure: keep original
            logger.warning("Translation failed (%s): %s", target, exc)
            translated = text
        with _cache_lock:
            if len(_cache) >= _CACHE_MAX:
                _cache.clear()
            _cache[key] = translated
        results.append(translated)
    return results
