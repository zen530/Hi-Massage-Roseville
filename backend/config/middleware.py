"""Custom middleware for the Hi Massage application."""
import sys
from django.utils.deprecation import MiddlewareMixin
from django.middleware.csrf import CsrfViewMiddleware


class DisableCSRFForAPI(CsrfViewMiddleware):
    """Custom CSRF middleware that skips API endpoints."""
    
    def process_request(self, request):
        """Skip CSRF for API endpoints."""
        if request.path.startswith('/api/'):
            print(f"[CSRF_MIDDLEWARE] Skipping CSRF for {request.path}", file=sys.stdout, flush=True)
            # Mark as processed so Django's CSRF middleware doesn't run
            setattr(request, 'csrf_processing_done', True)
            return None
        # For non-API paths, use parent class behavior
        return super().process_request(request)
    
    def process_view(self, request, callback, callback_args, callback_kwargs):
        """Skip CSRF check for API endpoints."""
        if request.path.startswith('/api/'):
            print(f"[CSRF_MIDDLEWARE] process_view: Skipping CSRF for {request.path}", file=sys.stdout, flush=True)
            return None
        # For non-API paths, use parent class behavior
        return super().process_view(request, callback, callback_args, callback_kwargs)

