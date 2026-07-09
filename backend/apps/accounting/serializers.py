"""Serializers for accounting API."""
from rest_framework import serializers
from .models import JournalEntry, Asset, Liability, EXPENSE_CATEGORY_CHOICES, PAYMENT_METHOD_CHOICES


class JournalEntrySerializer(serializers.ModelSerializer):
    signed_amount = serializers.SerializerMethodField()
    type_label = serializers.SerializerMethodField()
    category_label = serializers.SerializerMethodField()
    receipt_url = serializers.SerializerMethodField()
    booking_reference = serializers.SerializerMethodField()

    class Meta:
        model = JournalEntry
        fields = [
            'id', 'date', 'description', 'entry_type', 'type_label',
            'amount', 'signed_amount', 'category', 'category_label',
            'payment_method', 'receipt_url', 'booking_reference',
            'asset', 'liability', 'created_at',
        ]
        read_only_fields = fields

    def get_signed_amount(self, obj):
        return float(obj.signed_amount)

    def get_type_label(self, obj):
        return obj.type_label

    def get_category_label(self, obj):
        return dict(EXPENSE_CATEGORY_CHOICES).get(obj.category, '') if obj.category else ''

    def get_receipt_url(self, obj):
        if not obj.receipt:
            return None
        request = self.context.get('request')
        if request:
            try:
                return request.build_absolute_uri(obj.receipt.url)
            except Exception:
                pass
        return obj.receipt.url

    def get_booking_reference(self, obj):
        return obj.booking.reference if obj.booking else None


class ExpenseCreateSerializer(serializers.Serializer):
    date = serializers.DateField()
    category = serializers.ChoiceField(choices=EXPENSE_CATEGORY_CHOICES)
    description = serializers.CharField(required=False, allow_blank=True, max_length=255)
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0.01)
    payment_method = serializers.ChoiceField(choices=PAYMENT_METHOD_CHOICES)
    receipt = serializers.FileField(required=False, allow_null=True)


class OwnerDrawSerializer(serializers.Serializer):
    date = serializers.DateField()
    amount = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0.01)
    payment_method = serializers.ChoiceField(choices=PAYMENT_METHOD_CHOICES, required=False, allow_blank=True)
    description = serializers.CharField(required=False, allow_blank=True, max_length=255, default='Owner Draw')


class AssetSerializer(serializers.ModelSerializer):
    class Meta:
        model = Asset
        fields = [
            'id', 'name', 'description', 'purchase_date', 'cost',
            'payment_method', 'is_active', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class AssetCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    description = serializers.CharField(required=False, allow_blank=True)
    purchase_date = serializers.DateField()
    cost = serializers.DecimalField(max_digits=10, decimal_places=2, min_value=0.01)
    payment_method = serializers.ChoiceField(choices=PAYMENT_METHOD_CHOICES, required=False, allow_blank=True)


class LiabilitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Liability
        fields = [
            'id', 'name', 'lender', 'description', 'amount', 'balance',
            'date_incurred', 'is_active', 'created_at',
        ]
        read_only_fields = ['id', 'created_at']


class LiabilityCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    lender = serializers.CharField(required=False, allow_blank=True, max_length=200)
    description = serializers.CharField(required=False, allow_blank=True)
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=0.01)
    date_incurred = serializers.DateField()
