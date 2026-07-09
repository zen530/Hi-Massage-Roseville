"""URL patterns for user management."""
from django.urls import path
from . import views

app_name = 'users'

urlpatterns = [
    path('login/', views.admin_login, name='admin_login'),
    path('login/test/', views.login_test, name='login_test'),  # Test endpoint
    path('register/', views.register_user, name='register'),
    path('me/', views.current_user, name='current_user'),
    path('list/', views.UserListView.as_view(), name='user_list'),
    path('staff/', views.manage_staff, name='manage_staff'),
    path('staff/<int:user_id>/', views.manage_staff_detail, name='manage_staff_detail'),
    path('customers/', views.get_customers, name='customers'),
    path('customers/create/', views.create_customer, name='create_customer'),
    path('customers/<str:customer_id>/', views.update_customer, name='update_customer'),
    path('customers/<str:customer_id>/delete/', views.delete_customer, name='delete_customer'),
]

