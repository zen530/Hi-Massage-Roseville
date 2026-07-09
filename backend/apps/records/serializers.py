"""Serializers for client records."""
from rest_framework import serializers
from .models import IntakeForm, SoapNote


class IntakeFormSerializer(serializers.ModelSerializer):
    therapist_name = serializers.SerializerMethodField()
    pdf_url = serializers.SerializerMethodField()

    class Meta:
        model = IntakeForm
        fields = [
            'id', 'client', 'booking', 'therapist', 'therapist_name',
            'data', 'consent_agreed', 'signed_name', 'signed_at',
            'pdf_url', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'client', 'created_at', 'updated_at']

    def get_therapist_name(self, obj):
        return obj.therapist.name if obj.therapist else None

    def get_pdf_url(self, obj):
        # Served through an authenticated endpoint, never a public media URL:
        # intake PDFs contain full contact info and the client's signature.
        return f'/api/records/intake/{obj.id}/pdf/' if obj.pdf_file else None


class SoapNoteSerializer(serializers.ModelSerializer):
    therapist_name = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()

    class Meta:
        model = SoapNote
        fields = [
            'id', 'client', 'booking', 'therapist', 'therapist_name',
            'subjective', 'objective', 'assessment', 'plan', 'data',
            'created_by', 'created_by_name', 'created_at', 'updated_at'
        ]
        read_only_fields = ['id', 'client', 'created_by', 'created_at', 'updated_at']

    def get_therapist_name(self, obj):
        return obj.therapist.name if obj.therapist else None

    def get_created_by_name(self, obj):
        return obj.created_by.get_full_name() if obj.created_by else None
