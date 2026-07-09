"""Core views for business information."""
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from django.conf import settings

from apps.users.permissions import is_employee
from .translation import translate_texts


@api_view(['GET'])
@permission_classes([AllowAny])
def business_info(request):
    """Get business information."""
    config = settings.BUSINESS_CONFIG
    return Response({
        'name': config['name'],
        'address': config['address'],
        'phone': config['phone'],
        'email': config['email'],
        'opening_hours': config['opening_hours'],
        'google_maps_embed': config['google_maps_embed'],
    })


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check(request):
    """Health check endpoint."""
    return Response({'status': 'healthy'})


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def translate(request):
    """Translate short texts for staff pages (employee only).

    Body: {"texts": ["...", ...], "target": "zh-CN"}
    Response: {"translations": ["...", ...]} (same order; originals kept
    on failure).
    """
    if not is_employee(request.user):
        return Response({'error': 'Staff access required'}, status=status.HTTP_403_FORBIDDEN)

    texts = request.data.get('texts')
    if not isinstance(texts, list) or len(texts) > 100:
        return Response({'error': 'texts must be a list of at most 100 strings'},
                        status=status.HTTP_400_BAD_REQUEST)
    texts = [str(t)[:2000] for t in texts]
    target = str(request.data.get('target') or 'zh-CN')[:10]

    return Response({'translations': translate_texts(texts, target)})



