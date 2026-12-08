from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import filters, viewsets

from config.permissions import IsAdminOrReadOnly

from .models import Exam, Option, Question
from .serializers import ExamSerializer, OptionSerializer, QuestionSerializer


class ExamViewSet(viewsets.ModelViewSet):
    """Legacy quiz API: public reads, staff-only writes."""

    queryset = Exam.objects.all().order_by('-created_at')
    serializer_class = ExamSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [filters.SearchFilter]
    search_fields = ['title', 'description']


class QuestionViewSet(viewsets.ModelViewSet):
    """Legacy quiz API: public reads, staff-only writes."""

    queryset = Question.objects.all().order_by('id')
    serializer_class = QuestionSerializer
    permission_classes = [IsAdminOrReadOnly]
    filter_backends = [DjangoFilterBackend, filters.SearchFilter]
    filterset_fields = ['exam']
    search_fields = ['text']


class OptionViewSet(viewsets.ModelViewSet):
    """Legacy quiz API: public reads, staff-only writes."""

    queryset = Option.objects.all().order_by('id')
    serializer_class = OptionSerializer
    permission_classes = [IsAdminOrReadOnly]
