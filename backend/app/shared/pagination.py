from flask import request, current_app


def paginate(query, schema):
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get(
        "per_page",
        current_app.config.get("DEFAULT_PAGE_SIZE", 20),
        type=int,
    )
    max_per_page = current_app.config.get("MAX_PAGE_SIZE", 100)
    per_page = min(per_page, max_per_page)

    pagination = query.paginate(page=page, per_page=per_page, error_out=False)

    return {
        "items": schema.dump(pagination.items),
        "pagination": {
            "page": pagination.page,
            "per_page": pagination.per_page,
            "total": pagination.total,
            "pages": pagination.pages,
            "has_next": pagination.has_next,
            "has_prev": pagination.has_prev,
        },
    }
