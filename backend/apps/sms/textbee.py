"""Thin TextBee gateway client (stdlib only — no extra dependencies).

API reference: https://textbee.dev/docs
    POST {base_url}/gateway/devices/{device_id}/send-sms
    headers: x-api-key
    body: {"recipients": ["+15551234567"], "message": "..."}

The client is a plain object constructed from explicit values so it can
be injected/mocked in tests; use TextBeeClient.from_settings() for the
DB-configured instance.
"""
import json
import logging
import urllib.error
import urllib.request

logger = logging.getLogger(__name__)


class TextBeeError(Exception):
    pass


class TextBeeClient:
    def __init__(self, api_key, device_id, base_url='https://api.textbee.dev/api/v1', timeout=30):
        self.api_key = api_key
        self.device_id = device_id
        self.base_url = base_url.rstrip('/')
        self.timeout = timeout

    @classmethod
    def from_settings(cls, sms_settings):
        if not sms_settings or not sms_settings.is_configured:
            raise TextBeeError('SMS gateway is not configured')
        return cls(
            api_key=sms_settings.api_key,
            device_id=sms_settings.device_id,
            base_url=sms_settings.base_url or 'https://api.textbee.dev/api/v1',
        )

    def _request(self, method, path, payload=None):
        url = f"{self.base_url}{path}"
        data = json.dumps(payload).encode() if payload is not None else None
        req = urllib.request.Request(url, data=data, method=method, headers={
            'Content-Type': 'application/json',
            'x-api-key': self.api_key,
            # TextBee sits behind Cloudflare, which rejects the default
            # Python-urllib user agent (error 1010)
            'User-Agent': 'MassageStudioPlatform/1.0 (booking system)',
            'Accept': 'application/json',
        })
        try:
            with urllib.request.urlopen(req, timeout=self.timeout) as resp:
                body = resp.read().decode('utf-8', 'replace')
                return json.loads(body) if body else {}
        except urllib.error.HTTPError as e:
            detail = e.read().decode('utf-8', 'replace')[:300]
            raise TextBeeError(f"HTTP {e.code}: {detail}") from e
        except urllib.error.URLError as e:
            raise TextBeeError(f"Network error: {e.reason}") from e
        except json.JSONDecodeError as e:
            raise TextBeeError(f"Invalid JSON response: {e}") from e

    def send_sms(self, recipients, message):
        """Send one message to a list of E.164 recipients."""
        return self._request(
            'POST',
            f"/gateway/devices/{self.device_id}/send-sms",
            {'recipients': list(recipients), 'message': message},
        )

    def get_device(self):
        """Fetch this device's info — used by the settings UI to verify the account.

        TextBee only exposes a list endpoint, so fetch all devices for the
        API key and pick ours.
        """
        result = self._request('GET', "/gateway/devices")
        devices = result.get('data', result) or []
        for device in devices:
            if device.get('_id') == self.device_id:
                return {'data': device}
        raise TextBeeError(f"Device {self.device_id} not found on this TextBee account")
