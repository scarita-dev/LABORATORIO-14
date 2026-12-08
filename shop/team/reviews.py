"""Team reviews (task 4): user content is escaped by the Django template engine."""
from django.template import Context, Template

_TEMPLATE = Template(
    "<ul>{% for r in reviews %}"
    "<li><b>{{ r.user.username }}</b>: {{ r.comment }}</li>"
    "{% endfor %}</ul>"
)


def render_reviews(reviews):
    """Render reviews as HTML using autoescaping (no ``safe``/``mark_safe``)."""
    return _TEMPLATE.render(Context({"reviews": reviews}))
