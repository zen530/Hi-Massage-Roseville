"""Accounting API views."""
from decimal import Decimal

from rest_framework import status
from rest_framework.decorators import api_view, permission_classes, parser_classes
from rest_framework.parsers import MultiPartParser, FormParser, JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.users.permissions import can_view_financials

from .models import JournalEntry, Asset, Liability, EXPENSE_CATEGORY_CHOICES, PAYMENT_METHOD_CHOICES, ENTRY_TYPE_CHOICES
from .serializers import (
    JournalEntrySerializer,
    ExpenseCreateSerializer,
    OwnerDrawSerializer,
    AssetSerializer,
    AssetCreateSerializer,
    LiabilitySerializer,
    LiabilityCreateSerializer,
)
from .services import (
    create_expense,
    create_owner_draw,
    create_asset,
    create_liability,
    backfill_booking_income,
    journal_summary,
)


def _require_financials(user):
    if not can_view_financials(user):
        return Response({'error': 'Admin access required'}, status=status.HTTP_403_FORBIDDEN)
    return None


def _decimal_total(values):
    """Sum DecimalField values safely as float."""
    return float(sum((v for v in values), Decimal('0')))


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def journal_list(request):
    """Daily journal entries with optional month/year filter."""
    denied = _require_financials(request.user)
    if denied:
        return denied

    year = request.query_params.get('year')
    month = request.query_params.get('month')

    # Backfill historical booking income on first load
    backfill_booking_income(user=request.user)

    qs = JournalEntry.objects.all()
    if year:
        try:
            y = int(year)
            qs = qs.filter(date__year=y)
            if month:
                qs = qs.filter(date__month=int(month))
        except (ValueError, TypeError):
            pass

    entries = qs.select_related('booking', 'asset', 'liability')
    summary = journal_summary(entries)

    return Response({
        'entries': JournalEntrySerializer(entries, many=True, context={'request': request}).data,
        'summary': summary,
        'categories': [{'value': c[0], 'label': c[1]} for c in EXPENSE_CATEGORY_CHOICES],
        'payment_methods': [{'value': c[0], 'label': c[1]} for c in PAYMENT_METHOD_CHOICES],
        'entry_types': [{'value': c[0], 'label': c[1]} for c in ENTRY_TYPE_CHOICES],
    })


@api_view(['POST'])
@permission_classes([IsAuthenticated])
@parser_classes([MultiPartParser, FormParser])
def journal_create_expense(request):
    """Add a manual expense to the journal."""
    denied = _require_financials(request.user)
    if denied:
        return denied

    serializer = ExpenseCreateSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    data = serializer.validated_data
    receipt = data.get('receipt')
    if receipt:
        from .receipt_utils import compress_receipt_file
        receipt = compress_receipt_file(receipt)
    entry = create_expense(
        date=data['date'],
        category=data['category'],
        description=data.get('description', ''),
        amount=data['amount'],
        payment_method=data['payment_method'],
        receipt=receipt,
        user=request.user,
    )
    return Response(
        JournalEntrySerializer(entry, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def journal_create_owner_draw(request):
    """Record an owner equity withdrawal."""
    denied = _require_financials(request.user)
    if denied:
        return denied

    serializer = OwnerDrawSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    data = serializer.validated_data
    entry = create_owner_draw(
        date=data['date'],
        amount=data['amount'],
        payment_method=data.get('payment_method', ''),
        description=data.get('description', 'Owner Draw'),
        user=request.user,
    )
    return Response(
        JournalEntrySerializer(entry, context={'request': request}).data,
        status=status.HTTP_201_CREATED,
    )


@api_view(['DELETE'])
@permission_classes([IsAuthenticated])
def journal_delete_entry(request, entry_id):
    """Delete a manual journal entry (not auto income from bookings)."""
    denied = _require_financials(request.user)
    if denied:
        return denied

    try:
        entry = JournalEntry.objects.get(id=entry_id)
    except JournalEntry.DoesNotExist:
        return Response({'error': 'Entry not found'}, status=status.HTTP_404_NOT_FOUND)

    if entry.booking_id:
        return Response(
            {'error': 'Cannot delete auto-generated income from completed bookings'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # If linked to asset/liability, deactivate those records
    if entry.asset:
        entry.asset.is_active = False
        entry.asset.save()
    if entry.liability:
        entry.liability.is_active = False
        entry.liability.save()

    entry.delete()
    return Response(status=status.HTTP_204_NO_CONTENT)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def assets_list_create(request):
    """List or create business assets."""
    denied = _require_financials(request.user)
    if denied:
        return denied

    if request.method == 'GET':
        assets = Asset.objects.filter(is_active=True)
        total = _decimal_total(a.cost for a in assets)
        return Response({
            'assets': AssetSerializer(assets, many=True).data,
            'total_value': total,
        })

    serializer = AssetCreateSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    data = serializer.validated_data
    asset, entry = create_asset(
        name=data['name'],
        description=data.get('description', ''),
        purchase_date=data['purchase_date'],
        cost=data['cost'],
        payment_method=data.get('payment_method', ''),
        user=request.user,
    )
    return Response({
        'asset': AssetSerializer(asset).data,
        'journal_entry': JournalEntrySerializer(entry, context={'request': request}).data,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def liabilities_list_create(request):
    """List or create business liabilities."""
    denied = _require_financials(request.user)
    if denied:
        return denied

    if request.method == 'GET':
        liabilities = Liability.objects.filter(is_active=True)
        total = _decimal_total(l.balance for l in liabilities)
        return Response({
            'liabilities': LiabilitySerializer(liabilities, many=True).data,
            'total_balance': total,
        })

    serializer = LiabilityCreateSerializer(data=request.data)
    if not serializer.is_valid():
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    data = serializer.validated_data
    liability, entry = create_liability(
        name=data['name'],
        lender=data.get('lender', ''),
        description=data.get('description', ''),
        amount=data['amount'],
        date_incurred=data['date_incurred'],
        user=request.user,
    )
    return Response({
        'liability': LiabilitySerializer(liability).data,
        'journal_entry': JournalEntrySerializer(entry, context={'request': request}).data,
    }, status=status.HTTP_201_CREATED)


@api_view(['GET'])
@permission_classes([IsAuthenticated])
def balance_sheet(request):
    """Simple balance overview: assets, liabilities, equity."""
    denied = _require_financials(request.user)
    if denied:
        return denied

    backfill_booking_income(user=request.user)

    assets = Asset.objects.filter(is_active=True)
    liabilities = Liability.objects.filter(is_active=True)
    entries = JournalEntry.objects.all()

    total_assets = _decimal_total(a.cost for a in assets)
    total_liabilities = _decimal_total(l.balance for l in liabilities)
    summary = journal_summary(entries)

    # Retained earnings approximation: all-time net cash flow
    retained = summary['net_cash_flow']
    equity = retained - total_liabilities + total_assets

    return Response({
        'total_assets': total_assets,
        'total_liabilities': total_liabilities,
        'retained_earnings': retained,
        'owner_equity_estimate': equity,
        'journal_summary': summary,
    })
